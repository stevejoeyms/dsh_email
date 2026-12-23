import test from 'node:test'
import assert from 'node:assert/strict'
import { reasoning, resolveRoute } from '../package/host.js'
import { prompt, parse } from '../package/prompts.js'
import { workflow } from '../package/workflow.js'
test('AC-18 整封重写拒绝抄送头与旧语言主题，有限重试', async () => {
  const input = { subject: '官网改版评审会纪要', body: '各位好', lang: 'English', complexity: '简单' }
  const good = {
    subject: 'Website redesign review',
    body: 'Hi team,\n\nOption B was selected.\n\nRegards,\n[Your Name]',
  }
  const responses = [{ ...good, body: 'Cc: Zhang\n' + good.body }, { ...good, subject: input.subject }, good]
  const run = workflow(async () => JSON.stringify(responses.shift()), { delay: 1 })
  const res = await run({ action: 'rewrite', input }, new AbortController().signal)
  assert.equal(res.trace.steps[0].attempts, 3)
  assert.equal(res.body, good.body)
  assert.equal(res.subject, good.subject)
  assert.throws(() => parse('write', JSON.stringify({ ...good, body: '抄送：主管甲\n正文' }), input))
  assert.match(prompt('rewrite', input).system, /称呼、结束语和署名/)
})
test('AC-20 系统保留默认档，手动覆盖须为模型支持的档位', async () => {
  const system = { provider: 'test', model: 'demo', reasoningEffort: 'off' }
  const ctx = {
    get: (key) =>
      key === 'llm'
        ? { resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'high', name: '高' }, 'off'] } }) }
        : { currentSelection: () => system },
  }
  assert.deepEqual(await reasoning(ctx, system), [
    { value: 'high', label: '高' },
    { value: 'off', label: 'off' },
  ])
  assert.deepEqual(await resolveRoute(ctx, '跟随系统'), system)
  assert.equal((await resolveRoute(ctx, '跟随系统', 'high')).reasoningEffort, 'high')
  assert.equal((await resolveRoute(ctx, '["test","demo"]')).reasoningEffort, undefined)
  await assert.rejects(resolveRoute(ctx, '跟随系统', 'max'), /不可用/)
  await assert.rejects(resolveRoute({ get: () => null }, '["test","demo"]', 'high'), /不可用/)
})
test('AC-21 只接受已发生且方向一致的改动，允许无偏好', () => {
  const orig = 'Dear Sam,\nI hope you’re well.\nPlease reply.'
  const draft = 'Hi Sam,\nI hope you’re well.\nPlease reply.'
  const rule = { key: '开场结尾', text: '称呼用 Hi', before: 'Dear', after: 'Hi' }
  const learn = (r, final = draft) => parse('learn', JSON.stringify({ rules: [r] }), { orig, draft: final }).rules
  assert.deepEqual(learn(rule), [rule])
  for (const wrong of [
    { before: 'Hi', after: 'Dear' },
    { before: 'I hope you’re well.', after: '' },
    { text: '省略寒暄' },
    { before: '其他样本' },
  ])
    assert.deepEqual(learn({ ...rule, ...wrong }), [])
  assert.equal(
    learn({ ...rule, text: '省略寒暄', before: 'I hope you’re well.', after: '' }, 'Dear Sam,\nPlease reply.')
      .length,
    1,
  )
})
test('保留 v021 审核和裁决的严重度、降噪及关键风险约束', () => {
  for (const a of ['review', 'judge']) {
    const { system } = prompt(a, {})
    for (const s of ['截断', '直接质问指责', 'high', '无关支线', '语义等价', '含税', '截止时间'])
      assert.ok(system.includes(s), s)
    assert.match(system, /主题[和与]正文/)
    assert.match(system, /pendingGaps 仅是核查线索，不能作为证据/)
    assert.match(system, /纯填空占位符不重复报，仍须保留同处独立风险/)
    assert.doesNotMatch(system, /周四前约你|全大写 WHY/)
    if (a === 'judge') assert.match(system, /不新增问题/)
  }
})

test('第二轮题号、判据与验收场景逐项对应', async () => {
  const { readFileSync } = await import('node:fs')
  const read = (name) => readFileSync(new URL('../docs/cases-mvp/' + name, import.meta.url), 'utf8')
  const cases = JSON.parse(read('cases.round2.json'))
  const ids = cases.map(([id]) => id)
  const rubric = [...read('rubric.round2.md').matchAll(/^\| (TC\d+[a-z]) \|/gm)].map((m) => m[1])
  assert.equal(new Set(ids).size, 18)
  assert.deepEqual(ids.sort(), rubric.sort())
  const scenarios = [...read('round2.md').matchAll(/^####? TC-(\d+)/gm)].map((m) => Number(m[1]))
  assert.deepEqual(
    scenarios,
    Array.from({ length: 24 }, (_, i) => i + 1),
  )
  for (const [id, action, input] of cases) {
    assert.ok(scenarios.includes(Number(id.slice(2, 4))))
    assert.ok(prompt(action, input).system)
  }
})

test('澄清只阻塞无法安全完成的任务，复杂度单独判断', () => {
  const { system } = prompt('understand', {})
  assert.match(system, /能安全成稿时 questions 为空/)
  assert.match(system, /不可用占位符绕过核实/)
  assert.match(system, /已回答或跳过不重复问/)
  assert.match(system, /复杂度与是否提问独立/)
})

test('AC-03/04 方法服从节点边界，成稿要求不进入局部编辑或审核', () => {
  for (const action of ['write', 'rewrite', 'trial', 'review', 'judge', 'local', 'revise', 'learn']) {
    const { system } = prompt(action, {}, action === 'review' ? ['商业风险'] : [])
    assert.match(system, /## 角色与边界[\s\S]*## 当前任务与输出格式[\s\S]*## 方法参考/)
    assert.doesNotMatch(system, /保留 UAT 范围|保留寒暄不能推出/)
    assert.equal(system.includes('## 成稿取舍'), ['write', 'rewrite', 'trial'].includes(action))
  }
})

test('AC-05 核对分项、身份和限制条件，重写未决冲突不得代选', () => {
  for (const action of ['review', 'judge']) {
    const { system } = prompt(action, {})
    for (const term of ['分项合计', '百分点', '首次承诺', '来信地址', '展期', '称呼'])
      assert.ok(system.includes(term), term)
  }
  assert.match(prompt('rewrite', {}).system, /保留争议原句.*pendingGaps/)
})

test('后置前提在审核与裁决均检查位置，避免连带修改说明句', () => {
  for (const action of ['review', 'judge']) {
    const { system } = prompt(
      action,
      { body: 'Delivery is subject to approval.' },
      action === 'review' ? ['逻辑'] : [],
    )
    assert.match(system, /首次承诺句.*不要另报解释句/)
  }
})
