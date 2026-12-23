import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, routeFor } from '../package/host.js'
import { workflow } from '../package/workflow.js'
import { parse } from '../package/prompts.js'
import { extract } from '../methods/compile.mjs'
const selected = [{ id: 'f', quote: '财务周五确认' }]
const input = { subject: '会议', body: '各位参会同事：\r\n财务周五确认。\r\n产品同事甲跟进 AI 待办。\n', selected }
const patch = (data, edits) => parse('revise', JSON.stringify({ edits }), data)
const edit = { id: 'f', replacement: '待财务确认' }
const route = { provider: 'test', model: 'm' }
test('AC-09 TC-01 只改财务，不动称呼、AI、主题与换行', () => {
  assert.deepEqual(patch(input, [edit]), {
    subject: input.subject,
    body: input.body.replace(selected[0].quote, edit.replacement),
  })
  assert.deepEqual(
    patch({ ...input, selected: [...selected, { id: 's', quote: '会议' }] }, [
      { id: 's', replacement: '会议纪要' },
      edit,
    ]),
    { subject: '会议纪要', body: input.body.replace(selected[0].quote, edit.replacement) },
  )
})
test('AC-09 TC-02 旧稿、重复、重叠和越权均拒绝', () => {
  for (const body of ['已修改', input.body + input.body]) assert.throws(() => patch({ ...input, body }, [edit]))
  for (const edits of [[], [edit, edit], [{ ...edit, id: 'other' }]]) assert.throws(() => patch(input, edits))
  assert.throws(() =>
    patch({ ...input, selected: [...selected, { id: 'x', quote: '周五' }] }, [
      edit,
      { id: 'x', replacement: '周一' },
    ]),
  )
  assert.throws(() => parse('revise', JSON.stringify({ subject: '越权', body: '重写' }), input))
})
test('AC-12 TC-08 自动与手动路径、单点重试、统一执笔', async () => {
  for (const [mode, rec, path] of [
    ['自动', '复杂', '复杂'],
    ['简单', '复杂', '简单'],
    ['复杂', '简单', '复杂'],
    ['自动', '简单', '简单'],
  ]) {
    const calls = []
    const run = workflow(
      async (_, msg) => {
        calls.push(msg)
        assert.match(msg.system, /保留证据的适用范围，区分观察结果、推论、保证与正式授权/)
        if (msg.action === 'plan') return calls.length === 1 ? 'invalid' : '{"points":["保留范围"]}'
        assert.equal(msg.input.plans?.length, path === '复杂' ? 3 : undefined)
        return '{"subject":"","body":"本轮 UAT 未发现阻断项"}'
      },
      { delay: 1 },
    )
    const out = await run(
      { action: 'write', input: { complexity: mode, understanding: { complexity: rec } }, limit: 2, route },
      new AbortController().signal,
    )
    assert.equal(out.trace.path, path)
    assert.equal(calls.length, path === '复杂' ? 5 : 1)
    assert.equal(calls.at(-1).action, 'write')
    if (path === '复杂') assert.equal(new Set(calls.slice(0, -1).map((m) => m.system)).size, 4)
  }
})
test('AC-12 分析失败禁止不完整执笔', async () => {
  const run = workflow(
    async (_, msg) => {
      assert.equal(msg.action, 'plan')
      return '{}'
    },
    { delay: 1 },
  )
  await assert.rejects(
    run({ action: 'write', input: { complexity: '复杂' }, route }, new AbortController().signal),
    /格式/,
  )
})
test('AC-14 TC-10 目录晚注册、同名、失败、超时及路由', async () => {
  const failed = await catalog({
    get: (key) =>
      key === 'llm'
        ? {
            listProviders: () => {
              throw Error('hidden')
            },
          }
        : { currentSelection: () => route },
  })
  assert.match(failed.status, /失败/)
  assert.equal(failed.models.length, 1)
  const providers = []
  const ctx = {
    get: (key) =>
      key === 'llm'
        ? {
            listProviders: () => providers,
            listModels: (id) => {
              if (id === 'bad') throw Error('secret')
              if (id === 'slow') return new Promise(() => {})
              return [{ id: 'same' }]
            },
          }
        : { currentSelection: () => route },
  }
  assert.match((await catalog(ctx)).status, /尚未/)
  providers.push({ id: 'bad' }, { id: 'slow' })
  assert.match((await catalog(ctx, 5)).status, /失败/)
  providers.push({ id: 'a' }, { id: 'b' })
  const list = await catalog(ctx, 5)
  assert.match(list.status, /部分/)
  assert.doesNotMatch(JSON.stringify(list), /secret/)
  assert.equal(list.models.length, 3)
  assert.deepEqual(
    list.models.slice(0, 2).map((m) => routeFor(ctx, m.value).provider),
    ['a', 'b'],
  )
  assert.deepEqual(routeFor(ctx, '跟随系统'), route)
})
test('AC-15 提取跳过来源、正文变化标记失效、排除 E02', () => {
  const src =
    '# C03　事实\n\n<!-- method {"roles":["写"],"version":"a","summary_of":"hash"} -->\n\n## 精简版\n限定\n\n## 节点细则\n保留边界\n\n## 完整版\n原文\n---\n来源'
  const e = extract(src)
  assert.equal(e.full, '保留边界')
  const approved = src.replace('hash', e.summary_of)
  assert.ok(!extract(approved).stale)
  assert.ok(extract(approved.replace('原文', '更正')).stale)
  assert.throws(() => extract(src.replace('C03', 'E02')))
  assert.throws(() => extract(src.replace('写', '未知角色')))
  assert.throws(() => extract(src.replace('限定', '参考来源')))
})
test('AC-10 无引文遗漏只能确认，不能授权修改', () => {
  const missing = {
    missing: true,
    quote: '',
    level: 'confirm',
    problem: '付款主体未提供',
    why: '合同涉及两家公司',
    fix: '请确认主体',
  }
  const data = JSON.stringify({ issues: [missing] })
  const candidates = parse('review', data, input)
  assert.equal(parse('judge', data, { ...input, candidates }).length, 1)
  assert.throws(() => patch({ ...input, selected: candidates }, [{ id: 'i0', replacement: '代填主体' }]))
  assert.throws(() => parse('review', JSON.stringify({ issues: [{ ...missing, level: 'high' }] }), input))
})
test('AC-12 自动模式缺少推荐不能悄悄采用简单路径', () => {
  const value = { purpose: '同步', people: [], facts: [], gaps: [], questions: [] }
  assert.throws(() => parse('understand', JSON.stringify(value), { complexity: '自动' }))
})
test('CF11m 同一预算问题两处联动须分别授权', () => {
  const original = {
    subject: '预算已批，本周启动采购',
    body: '各位：\n\n预算已经批准，本周启动采购。\n\n另外，请尽快把上月的报销交到财务。\n\n谢谢。',
  }
  const selected = [{ id: 'body', quote: '预算已经批准，本周启动采购' }]
  const edits = [{ id: 'body', replacement: '预算仍在审批，批准后再启动采购' }]
  const one = patch({ ...original, selected }, edits)
  assert.equal(one.subject, original.subject)
  assert.equal(one.body, original.body.replace(selected[0].quote, edits[0].replacement))
  edits.push({ id: 'subject', replacement: '预算待批，暂不启动采购' })
  assert.throws(() => patch({ ...original, selected }, edits))
  selected.push({ id: 'subject', quote: original.subject })
  assert.deepEqual(patch({ ...original, selected }, edits), { ...one, subject: edits[1].replacement })
})
