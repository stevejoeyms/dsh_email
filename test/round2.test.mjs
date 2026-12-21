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
    for (const s of ['截断', 'WHY', 'high', '无关支线', '语义等价', '含税', '截止时间'])
      assert.ok(system.includes(s), s)
    assert.match(system, /主题[和与]正文/)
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
