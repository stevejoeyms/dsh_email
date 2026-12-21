import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { storage } from '../package/index.js'
import { invoke, routeFor } from '../package/host.js'
import { parse, prompt } from '../package/prompts.js'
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
