import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { storage } from '../package/index.js'
import { invoke, routeFor } from '../package/host.js'
import { parse, prompt } from '../package/prompts.js'
import { applyEdits, locate, mergeSelected } from '../package/edits.js'
import { dimensions, groups, select } from '../package/methods.js'
import { workflow, MailError } from '../package/workflow.js'
const input = { body: 'We will release on Friday.', subject: '', context: '测试通过才发布' }
const route = { provider: 'fixture', model: 'test' }
const request = { input, route, action: 'review' }
const signal = () => new AbortController().signal
const empty = '{"issues":[]}'
const risk = { level: 'high', quote: input.body, problem: '无条件承诺', fix: '保留前提', why: '仍需测试' }
const found = JSON.stringify({ issues: [risk] })
test('AC-01 理解与澄清必须具备可显示的字段', () => {
  const data = {
    purpose: '确认',
    people: [],
    facts: [],
    gaps: [],
    questions: [{ q: '是否批准？', options: ['否'] }],
  }
  assert.equal(parse('understand', JSON.stringify(data)).questions[0].q, '是否批准？')
  assert.throws(() => parse('understand', JSON.stringify({ ...data, facts: [{}] })))
  assert.equal(parse('write', '```json\n{"subject":"","body":"Hi"}\n```').body, 'Hi')
  assert.throws(() => parse('write', '{"subject":"","body":""}'))
})
test('AC-02/03 本地重启、锁定、写冲突、删除与配置隔离', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mail-test-'))
  try {
    const t = { body: ' A\n\nB ', subject: '周五', finalized: { active: true, versionId: 1 } }
    t.versions = [{ id: 1, subject: t.subject, body: t.body }]
    const data = { tasks: [t], settings: {}, styles: [] }
    let db = storage(dir)
    assert.equal(db.save({ rev: 0, data }), 1)
    db.close()
    db = storage(dir)
    assert.deepEqual(db.load(), { rev: 1, data })
    assert.throws(() => db.save({ rev: 0, data }), /其他窗口/)
    t.body += '!'
    assert.throws(() => db.save({ rev: 1, data }), /定稿/)
    const second = storage(join(dir, 'other'))
    assert.equal(second.load().data, null)
    second.close()
    db.save({ rev: 1, data: { ...data, tasks: [] } })
    assert.equal(db.load().data.tasks.length, 0)
    db.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('AC-04 引用必须存在，裁决不能编造定位，重复合并', () => {
  const parseList = (issues) => parse('review', JSON.stringify({ issues }), input)
  assert.throws(() => parseList([{ ...risk, quote: 'Monday' }]))
  assert.throws(() => parseList([{ ...risk, why: '' }]))
  assert.equal(parseList([risk, risk]).length, 1)
  assert.throws(() => parse('judge', found, { ...input, candidates: [] }))
})
test('AC-D01~D03 同轮去重：规范化合并取最高级与选项并集，同句独立风险不合并', () => {
  const body = '会议定于下周，预算待补充。'
  const inp = { body, subject: '' }
  const time = {
    level: 'confirm',
    quote: body,
    problem: '会议时间未定，无法确认安排',
    fix: '注明时间待定',
    why: '材料未给日期',
    choices: ['时间待定', ' 时间待定 ', '时间待定。'],
  }
  const budget = {
    level: 'confirm',
    quote: body,
    problem: '预算数额未定，无法核对范围',
    fix: '注明预算待定',
    why: '材料未给金额',
    choices: ['预算待定'],
  }
  const list = parse('review', JSON.stringify({ issues: [time, budget] }), inp)
  assert.equal(list.length, 2)
  assert.deepEqual(list[0].options.map((o) => o.label), ['时间待定'])
  const judge = prompt('judge', { ...inp, candidates: [] }).system
  assert.match(judge, /按事实、用户要做的决定和修改目的/)
  assert.match(judge, /同一引文内的独立风险不得合并/)
  assert.match(judge, /choices 按含义去重/)
  assert.doesNotMatch(judge, /仅合并同一位置/)
  const hi = { ...time, level: 'high', problem: '会议时间未定无法确认安排', choices: ['时间待定', '另行通知'] }
  const merged = parse('judge', JSON.stringify({ issues: [time, hi] }), {
    ...inp,
    candidates: [{ quote: body, problem: time.problem, options: [{ label: '时间待定' }] }],
  })
  assert.equal(merged.length, 1)
  assert.equal(merged[0].level, 'high')
  assert.deepEqual(merged[0].options.map((o) => o.label), ['时间待定', '另行通知'])
})
for (const [count, limit] of [
  [3, 3],
  [6, 3],
  [6, 6],
])
  test('AC-05/06 全覆盖、并发与空结果 ' + count + '/' + limit, async () => {
    let active = 0,
      max = 0,
      calls = 0
    const run = workflow(async () => {
      calls++
      max = Math.max(max, ++active)
      await pause(8)
      active--
      return empty
    })
    assert.deepEqual(groups(count).flat(), dimensions)
    assert.deepEqual((await run({ ...request, count, limit }, signal())).issues, [])
    assert.equal(calls, count)
    assert.equal(max, limit)
  })
test('AC-06 失败组重试两次后手动恢复，输入变化不复用', async () => {
  let fail = true,
    calls = 0
  const run = workflow(
    async (_, msg) => {
      calls++
      return fail && msg.system.split('\n').includes('商业风险') ? 'bad' : empty
    },
    { delay: 1 },
  )
  const first = await run(request, signal())
  assert.match(first.error, /2\/3/)
  assert.equal(calls, 5)
  assert.equal(first.issues, undefined)
  fail = false
  const retry = { ...request, limit: 1, checkpoint: first.checkpoint }
  assert.deepEqual((await run(retry, signal())).issues, [])
  assert.equal(calls, 6)
  await run({ ...retry, input: { ...input, subject: '变更' } }, signal())
  assert.equal(calls, 9)
  await run({ ...retry, route: { ...route, model: 'other' } }, signal())
  assert.equal(calls, 12)
})
test('AC-06 汇总拒绝不自动重发，重试只运行汇总', async () => {
  let calls = 0,
    fail = true
  const run = workflow(async (_, msg) => {
    calls++
    if (msg.action === 'judge' && fail) throw new MailError('拒绝')
    return found
  })
  const result = await run(request, signal())
  assert.match(result.error, /汇总/)
  assert.equal(calls, 4)
  fail = false
  const ok = await run({ ...request, checkpoint: result.checkpoint }, signal())
  assert.equal(ok.issues.length, 1)
  assert.equal(calls, 5)
})
test('AC-06 中断超时、迟到与取消', async () => {
  let attempts = 0
  const run = workflow(
    async () => {
      attempts++
      await pause(25)
      return empty
    },
    { delay: 1, timeout: 4 },
  )
  assert.match((await run(request, signal())).error, /超时/)
  assert.equal(attempts, 9)
  const c = new AbortController()
  const promise = run(request, c.signal)
  c.abort()
  await assert.rejects(promise)
})
test('AC-07 样本风格卡字段白名单及非法响应', () => {
  const rules = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异'].map((key) => ({
    key,
    text: '简练',
    sample: '不保存',
  }))
  assert.ok(!JSON.stringify(parse('extract', JSON.stringify({ rules }))).includes('不保存'))
  assert.throws(() => parse('tune', '{"rules":[]}'))
})
test('AC-08 按场景选用共用方法，地区不自动触发邀请', () => {
  const ids = (role, text) => select([role], text).map((m) => m.id)
  for (const r of ['写', '得体']) {
    assert.ok(ids(r, '正式邀请').includes('X03'))
    assert.ok(!ids(r, '新加坡·感谢').includes('X03'))
  }
  assert.ok(prompt('review', input, ['商业风险']).methods.includes('C03'))
  assert.ok(prompt('write', input).methods.includes('C03'))
  assert.deepEqual(routeFor({ get: () => ({ currentSelection: () => route }) }, '跟随系统'), route)
  assert.deepEqual(routeFor({}, '["fixture","test"]'), route)
  assert.throws(() => routeFor({ get: () => null }, '跟随系统'))
})
test('AC-06/08 DSH 增量和全量不重复、截断与工具调用拒绝', async () => {
  const call = (chunks) =>
    invoke(
      {
        get: () => ({
          async *stream() {
            yield* chunks
          },
        }),
      },
      route,
      { system: 's', input },
      signal(),
    )
  const text = [
    { type: 'text-delta', text: 'H' },
    { type: 'block-end', block: { type: 'text', text: 'Hi' } },
  ]
  assert.equal(await call([...text, { type: 'finish', reason: { kind: 'stop' } }]), 'Hi')
  await assert.rejects(call(text), /不完整/)
  await assert.rejects(call([{ type: 'tool-call-delta' }]), /工具/)
  await assert.rejects(call([{ type: 'finish', reason: { kind: 'length' } }]), /截断/)
})
test('AC-07/08 试写并发上限跨请求生效', async () => {
  let active = 0,
    max = 0
  const run = workflow(async () => {
    max = Math.max(max, ++active)
    await pause(8)
    active--
    return '{"subject":"","body":"Hi"}'
  })
  const trial = () => run({ action: 'trial', input: { scene: '同步' }, limit: 1, route }, signal())
  await Promise.all([trial(), trial()])
  assert.equal(max, 1)
})
test('AC-06 缺失组不能被空数组伪装成已审，重启后只复用有效快照', async () => {
  const options = { delay: 1, checkpointKey: Buffer.alloc(32, 5) }
  const failed = await workflow(
    async (_, msg) => (msg.system.split('\n').includes('商业风险') ? 'bad' : empty),
    options,
  )(request, signal())
  let calls = 0
  const run = workflow(async () => {
    calls++
    return empty
  }, options)
  await run({ ...request, checkpoint: structuredClone(failed.checkpoint) }, signal())
  assert.equal(calls, 1)
  failed.checkpoint.done[2] = []
  await run({ ...request, checkpoint: failed.checkpoint }, signal())
  assert.equal(calls, 4)
})
test('AC-08 邮件内容触发规则，元数据和预设样例不触发', () => {
  const zh = prompt('write', { request: '谢谢你', taskId: '1234', style: [{ text: 'English invitation' }] })
  for (const key of ['X02', 'X04', 'X03']) assert.ok(!zh.methods.includes(key))
  const en = prompt('write', { request: 'Meeting invitation at 3 PM' })
  for (const key of ['X02', 'X04', 'X03']) assert.ok(en.methods.includes(key))
})

test('审核和汇总修复时只在原节点保留被拒结果，不能放宽候选引文', async () => {
  const calls = []
  const run = workflow(
    async (_, msg) => {
      calls.push(msg)
      if (msg.input.rejected) return found
      return JSON.stringify({ issues: [{ ...risk, quote: msg.action === 'review' ? 'not in draft' : 'Friday' }] })
    },
    { delay: 1 },
  )
  const result = await run(request, signal())
  assert.equal(result.issues[0].quote, input.body)
  assert.equal(calls.length, 8)
  for (const msg of calls.filter((m) => m.input.rejected)) {
    assert.equal(
      JSON.parse(msg.input.rejected).issues[0].quote,
      msg.action === 'review' ? 'not in draft' : 'Friday',
    )
    assert.doesNotMatch(msg.system, /not in draft/)
  }
  assert.equal(input.rejected, undefined)
})

test('金额校验按分计算，只向准确性分组提供可核实线索', async () => {
  const { amountChecks } = await import('../package/amounts.js')
  const body = 'Total: USD 600.00, hardware USD 100.21, service USD 499.80.'
  assert.equal(amountChecks(body)[0].sum, 'USD600.01')
  for (const line of [
    '合计 ¥900，甲 ¥100，乙 $500',
    '总价 €300，甲 €200，折扣 €20',
    '合计 ¥600，甲 ¥300万，乙 ¥300万',
  ])
    assert.deepEqual(amountChecks(line), [])
  const seen = []
  const run = workflow(async (_, msg) => {
    if (msg.input.amountChecks) seen.push(msg.scope)
    return empty
  })
  const result = await run({ ...request, input: { body } }, signal())
  assert.deepEqual(result.issues, [])
  assert.deepEqual(seen, [['完整性', '准确性', '逻辑']])
})

test('费率按初值算相对变化，不把百分点差直接当相对百分比', async () => {
  const { rateChecks } = await import('../package/amounts.js')
  assert.deepEqual(
    rateChecks('由 2.5% 下调至 2% 和 from 8% to 10%').map(({ points, relativePercent }) => [
      points,
      relativePercent,
    ]),
    [
      [-0.5, -20],
      [2, 25],
    ],
  )
  assert.deepEqual(rateChecks('从 0% 到 1%，from 10 to 20，折扣 2%'), [])
})

test('逾期催告的新时限提交裁决，不把原条款、询问或明确保留误当展期', async () => {
  const { collectionRisk } = await import('../package/amounts.js')
  const before = '根据协议，买方应在收货后15天内付款。现已逾期。'
  const ask = '请于下周一前付清'
  assert.equal(collectionRisk(before + ask).quote, ask)
  for (const s of ['请告知预计付款日。', '原到期日不变。' + ask, '双方已同意延期。' + ask, ''])
    assert.equal(collectionRisk(before + s), undefined)
  const run = workflow(async (_, m) => {
    if (m.action !== 'judge') return empty
    assert.equal(m.input.candidates[0].quote, ask)
    return JSON.stringify({ issues: m.input.candidates })
  })
  const result = await run({ ...request, input: { body: before + ask } }, signal())
  assert.equal(result.issues[0].quote, ask)
})

test('AC-A align 解析：就绪须带 Brief，问题上限与默认唯一', () => {
  const base = {
    saying: '客户可能不清楚只需知悉还是需要确认。',
    ready: false,
    questions: [
      {
        q: '希望客户怎么回应？',
        options: [
          { label: '仅同步，不要求回复', isDefault: true },
          { label: '请反馈影响' },
        ],
      },
    ],
    brief: null,
  }
  const out = parse('align', JSON.stringify(base), {})
  assert.equal(out.ready, false)
  assert.equal(out.questions[0].options[0].isDefault, true)
  assert.throws(() => parse('align', JSON.stringify({ ...base, ready: true }), {}))
  assert.throws(() =>
    parse(
      'align',
      JSON.stringify({
        ...base,
        questions: [0, 1, 2, 3].map((i) => ({ q: '问题' + i, options: [{ label: 'A' }, { label: 'B' }] })),
      }),
      {},
    ),
  )
  assert.throws(() =>
    parse(
      'align',
      JSON.stringify({
        ...base,
        questions: [
          {
            q: '问题',
            options: [
              { label: 'A', isDefault: true },
              { label: 'B', isDefault: true },
            ],
          },
        ],
      }),
      {},
    ),
  )
  const ready = parse(
    'align',
    JSON.stringify({
      saying: '信息足够了。',
      ready: true,
      questions: [],
      brief: { purpose: '同步延期', audienceAction: '仅知悉', approach: '先致歉', facts: ['新日期评估中'], undecided: ['新日期'] },
    }),
    {},
  )
  assert.equal(ready.brief.purpose, '同步延期')
})

test('AC-SE/AC-X01 extract 示例逐条过滤：伪造摘录丢弃，rules 正常返回', () => {
  assert.match(prompt('extract', { samples: ['a'] }).system, /key 仅限语气、用词、句式节奏、结构排版、开场结尾、中英差异/)
  const keys = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异'].map((key) => ({ key, text: '简练' }))
  const samples = ['各位好，事项如下：第一，确认时间。第二，回收资料。祝好，李明']
  const ok = parse(
    'extract',
    JSON.stringify({
      rules: keys,
      examples: [{ text: '各位好，事项如下：第一，确认时间。', lang: '中文', scene: '事项同步', key: '开场结尾' }],
    }),
    { samples },
  )
  assert.equal(ok.examples.length, 1)
  const mixed = parse(
    'extract',
    JSON.stringify({
      rules: keys,
      examples: [
        { text: '这是样本里没有的话', lang: '中文', scene: '同步' },
        { text: '各位好，事项如下：第一，确认时间。', lang: '中文', scene: '事项同步', key: '开场结尾' },
      ],
    }),
    { samples },
  )
  assert.deepEqual(
    mixed.examples.map((e) => e.text),
    ['各位好，事项如下：第一，确认时间。'],
  )
  assert.equal(mixed.rules.length, 6)
})

test('AC-X01~X03 extract 示例边界：过滤、去重、上限与 rules 严格', () => {
  const keys = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异'].map((key) => ({ key, text: '简练' }))
  const veryLong = '很长的句子。'.repeat(50)
  const samples = ['甲方：请确认初版方案。Could you confirm by Friday? Also thanks for the quick turnaround. ' + veryLong]
  const out = parse(
    'extract',
    JSON.stringify({
      rules: keys,
      examples: [
        { text: '不存在的话', lang: '中文', scene: 'x' },
        { text: veryLong, lang: '中文', scene: '超长' },
        { text: '请确认初版方案。', lang: '日本語', scene: '非法语言' },
        { text: '请确认初版方案。', lang: '中文', scene: '非法键', key: '不存在' },
        { text: '', lang: '中文', scene: '空' },
        'not-an-object',
        { text: '请确认初版方案。', lang: '中文', scene: '确认' },
        { text: '请确认初版方案。', lang: '中文', scene: '重复' },
        { text: 'Could you confirm by Friday?', lang: 'English', scene: '请求' },
        { text: 'Also thanks for the quick turnaround.', lang: 'English', scene: '致谢' },
        { text: '甲方：请确认初版方案。', lang: '中文', scene: '第四个' },
      ],
    }),
    { samples },
  )
  assert.deepEqual(
    out.examples.map((e) => e.text),
    ['请确认初版方案。', 'Could you confirm by Friday?', 'Also thanks for the quick turnaround.'],
  )
  assert.equal(out.rules.length, 6)
  assert.deepEqual(parse('extract', JSON.stringify({ rules: keys }), { samples }).examples, [])
  assert.deepEqual(parse('extract', JSON.stringify({ rules: keys, examples: 'oops' }), { samples }).examples, [])
  assert.throws(() => parse('extract', JSON.stringify({ rules: keys.slice(1), examples: [] }), { samples }), /invalid/)
  assert.throws(
    () => parse('extract', JSON.stringify({ rules: [...keys.slice(0, 5), keys[0]], examples: [] }), { samples }),
    /invalid/,
  )
})

test('AC-X01~X03 extract 示例不跨样本拼接，200 字保留 201 字丢弃，非对象条目忽略', () => {
  const keys = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异'].map((key) => ({ key, text: '简练' }))
  const exact = 'ab'.repeat(100)
  const samples = ['第一封结尾在此', '第二封开头在此', exact + 'a']
  const out = parse(
    'extract',
    JSON.stringify({
      rules: keys,
      examples: [
        { text: '在此 第二封', lang: '中文', scene: '跨样本' },
        { text: exact, lang: 'English', scene: '恰好二百' },
        { text: exact + 'a', lang: 'English', scene: '超一字' },
        null,
        ['数组'],
        42,
      ],
    }),
    { samples },
  )
  assert.deepEqual(
    out.examples.map((e) => e.text),
    [exact],
  )
  assert.equal(out.rules.length, 6)
})

test('AC-B/H 基础能力与跨轮规则进入运行时提示词', () => {
  const write = prompt('write', input).system
  assert.match(write, /基础表达/)
  assert.match(write, /第一季度/)
  assert.match(write, /逐行列示或用项目符号/)
  assert.doesNotMatch(prompt('local', { selected: 'x' }).system, /基础表达/)
  const review = prompt('judge', { ...input, candidates: [] }).system
  assert.match(review, /基础校对/)
  assert.match(review, /保护产品名/)
  assert.match(review, /收件人视角/)
  assert.match(review, /纯告知邮件不强加行动/)
  assert.match(review, /history 是本邮件历次处理状态/)
  assert.match(review, /skipped 不等于永久豁免/)
})

test('AC-L trace 记录时刻，候选来源分组并在裁决后保留', async () => {
  let from
  const run = workflow(async (_, m) => {
    if (m.action !== 'judge') return found
    from = m.input.candidates[0].from
    return JSON.stringify({
      issues: m.input.candidates.map((i) => ({
        level: i.level,
        quote: i.quote,
        problem: i.problem,
        why: i.why,
        fix: i.fix,
        choices: [],
      })),
    })
  })
  const result = await run(request, signal())
  assert.ok(from)
  assert.equal(result.issues[0].from, from)
  assert.ok(result.trace.steps.every((s) => Number.isInteger(s.at)))
})

test('AC-X05 模型 JSON 字符串内未转义半角引号可容错解析，仍走原字段校验', () => {
  const keys = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异']
  const rules = keys.map((key, i) => ({ key, text: i ? '简练' : '偏好"直接"语气' }))
  const raw = JSON.stringify({ rules, examples: [] }).replace('\\"直接\\"', '"直接"')
  const out = parse('extract', raw, { samples: ['x'] })
  assert.equal(out.rules[0].text, '偏好"直接"语气')
  assert.throws(() => parse('extract', '{"rules":[', { samples: ['x'] }))
})

test('AC-R01~R03 修订重叠引文合并为并集，单条与不相交保持原样', async () => {
  const body = "We will release on Friday. We'll make sure all the bugs you reported are fixed."
  const short = "We'll make sure all the bugs you reported are fixed"
  const long = short + '.'
  const selected = [
    { id: 'i1', level: 'confirm', quote: short, problem: '范围过宽', fix: '限定修复范围', why: '未界定', comment: '只改承诺' },
    { id: 'i2', level: 'suggest', quote: long, problem: '缺少前提', fix: '写明前提条件', why: '需测试', comment: '' },
  ]
  let seen
  const run = workflow(async (_, m) => {
    seen = m.input
    assert.equal(m.action, 'revise')
    return JSON.stringify({
      edits: [{ id: m.input.selected[0].id, replacement: 'We will fix the reported bugs after testing passes.' }],
    })
  })
  const out = await run({ action: 'revise', input: { subject: '', body, selected }, route }, signal())
  assert.equal(seen.selected.length, 1)
  assert.deepEqual(
    { id: seen.selected[0].id, level: seen.selected[0].level, quote: seen.selected[0].quote },
    { id: 'i1', level: 'confirm', quote: long },
  )
  assert.equal(seen.selected[0].problem, '(1) 范围过宽 (2) 缺少前提')
  assert.equal(seen.selected[0].fix, '(1) 限定修复范围 (2) 写明前提条件')
  assert.equal(seen.selected[0].why, '(1) 未界定 (2) 需测试')
  assert.equal(seen.selected[0].comment, '(1) 只改承诺')
  assert.equal(out.body, 'We will release on Friday. We will fix the reported bugs after testing passes.')

  const apart = [
    { id: 'a', level: 'suggest', quote: 'We will release on Friday.', problem: 'p1', fix: 'f1', why: 'w1' },
    selected[1],
  ]
  let seenApart
  const run2 = workflow(async (_, m) => {
    seenApart = m.input
    return JSON.stringify({
      edits: m.input.selected.map((s) => ({
        id: s.id,
        replacement: s.id === 'a' ? 'We plan to release on Friday.' : 'We will fix reported bugs.',
      })),
    })
  })
  const out2 = await run2({ action: 'revise', input: { subject: '', body, selected: apart }, route }, signal())
  assert.deepEqual(seenApart.selected.map((s) => s.id), ['a', 'i2'])
  assert.equal(seenApart.selected[0].quote, 'We will release on Friday.')
  assert.equal(out2.body, 'We plan to release on Friday. We will fix reported bugs.')
})

test('AC-R01/AC-R03 相同引文合并取最高级，routingOnly 与重叠防线保留', () => {
  const body = 'We will release on Friday.'
  const same = [
    { id: 'a', level: 'suggest', quote: body, problem: '时间未确认', fix: '保留条件', why: 'w' },
    { id: 'b', level: 'high', quote: body, problem: '承诺无条件', fix: '加前提', why: 'w' },
  ]
  const merged = mergeSelected({ subject: '', body, selected: same })
  assert.equal(merged.selected.length, 1)
  assert.deepEqual(
    { id: merged.selected[0].id, level: merged.selected[0].level, quote: merged.selected[0].quote },
    { id: 'a', level: 'high', quote: body },
  )
  assert.equal(merged.selected[0].problem, '(1) 时间未确认 (2) 承诺无条件')
  assert.throws(() => locate({ subject: '', body, selected: same }), /引文重叠，请分次选择/)
  assert.throws(
    () =>
      applyEdits(
        { subject: '', body, selected: same },
        { edits: [{ id: 'a', replacement: 'x' }, { id: 'b', replacement: 'y' }] },
      ),
    /引文重叠/,
  )
  const routed = { id: 'c', level: 'suggest', quote: body, problem: '未体现抄送安排', fix: '发送时抄送主管甲', why: 'w' }
  assert.throws(() => mergeSelected({ subject: '', body, selected: [...same, routed] }), /发送设置不参与正文修改/)
  assert.throws(
    () => mergeSelected({ subject: '', body: 'Good. Good.', selected: [{ id: 'd', quote: 'Good.', problem: 'p', fix: 'f' }] }),
    /引文重复/,
  )
  assert.throws(
    () => mergeSelected({ subject: '', body, selected: [{ id: 'e', quote: '不存在', problem: 'p', fix: 'f' }] }),
    /引文定位不唯一/,
  )
})

test('AC-C01/AC-C02 revise 提示词要求全文一致与合并项逐条解决', () => {
  const sys = prompt('revise', { selected: [] }).system
  assert.match(sys, /生成替换文本前通读当前稿全文其余部分/)
  assert.match(sys, /不得与全文其余内容重复或冲突/)
  assert.match(sys, /不得为消除重复改动 quote 范围外/)
  assert.match(sys, /\(1\)\(2\) 编号/)
  assert.match(sys, /逐条解决全部编号问题及对应 fix/)
  assert.match(sys, /原样返回该 quote/)
  assert.match(sys, /fix、comment 中给出的示例措辞仅供参考/)
})

test('AC-R03 合并 id 应用是原子的：原成员 id 与未知 id 整体拒绝', () => {
  const body = 'Alpha beta gamma delta.'
  const selected = [
    { id: 'm1', level: 'suggest', quote: 'Alpha beta', problem: 'p1', fix: 'f1', why: 'w1' },
    { id: 'm2', level: 'high', quote: 'beta gamma', problem: 'p2', fix: 'f2', why: 'w2' },
  ]
  const merged = mergeSelected({ subject: '', body, selected })
  assert.equal(merged.selected.length, 1)
  assert.equal(merged.selected[0].id, 'm1')
  assert.equal(merged.selected[0].quote, 'Alpha beta gamma')
  assert.equal(merged.selected[0].level, 'high')
  for (const bad of [
    [{ id: 'm2', replacement: 'x' }],
    [{ id: 'm1', replacement: 'x y' }, { id: 'm2', replacement: 'y' }],
    [],
  ])
    assert.throws(() => parse('revise', JSON.stringify({ edits: bad }), merged), /修改范围错误|替换无效/)
})

test('AC-R01 三区间传递重叠合并为连续并集，仅相接不合并', () => {
  const body = 'one two three four'
  const chain = [
    { id: 'x', level: 'suggest', quote: 'one two', problem: 'p1', fix: 'f1' },
    { id: 'y', level: 'optional', quote: 'two three', problem: 'p2', fix: 'f2' },
    { id: 'z', level: 'high', quote: 'three four', problem: 'p3', fix: 'f3' },
  ]
  const merged = mergeSelected({ subject: '', body, selected: chain })
  assert.equal(merged.selected.length, 1)
  assert.equal(merged.selected[0].id, 'x')
  assert.equal(merged.selected[0].quote, 'one two three four')
  assert.equal(merged.selected[0].level, 'high')
  const adjacent = [
    { id: 'x', level: 'suggest', quote: 'one two', problem: 'p1', fix: 'f1' },
    { id: 'y', level: 'suggest', quote: ' three', problem: 'p2', fix: 'f2' },
  ]
  const apart = mergeSelected({ subject: '', body, selected: adjacent })
  assert.equal(apart.selected.length, 2)
})

test('AC-P03 公共规范参考示例单独成段，不混入本人表达示例', () => {
  const both = prompt('write', {
    ...input,
    styleExamples: [
      { id: 'u', text: '本人示例句', lang: '中文', scene: '确认' },
      {
        id: 'b',
        text: 'Please approve [item] by [date].',
        lang: 'English',
        scene: 'request',
        source: 'BLUF 结论先行（美军 AR 25-50·原则提炼）',
        builtin: true,
      },
    ],
  }).system
  const ownAt = both.indexOf('## 表达示例（仅供节奏、段落、分点、开场和收尾参考，不是事实、承诺或当前材料）')
  const refAt = both.indexOf('## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）')
  assert.ok(ownAt >= 0 && refAt > ownAt)
  const ownSection = both.slice(ownAt, refAt)
  assert.match(ownSection, /- \[中文·确认\] 本人示例句/)
  assert.doesNotMatch(ownSection, /Please approve/)
  assert.match(
    both.slice(refAt),
    /- \[English·request·BLUF 结论先行（美军 AR 25-50·原则提炼）\] Please approve \[item\] by \[date\]\./,
  )
  const onlyRef = prompt('write', {
    ...input,
    styleExamples: [{ id: 'b', text: 'X [slot].', lang: 'English', scene: '', source: '来源', builtin: true }],
  }).system
  assert.match(onlyRef, /## 公共规范参考示例/)
  assert.doesNotMatch(onlyRef, /## 表达示例/)
  const onlyOwn = prompt('write', {
    ...input,
    styleExamples: [{ id: 'u', text: '本人示例句', lang: '中文', scene: '' }],
  }).system
  assert.match(onlyOwn, /## 表达示例/)
  assert.doesNotMatch(onlyOwn, /## 公共规范参考示例/)
})
