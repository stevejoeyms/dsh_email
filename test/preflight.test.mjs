import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../package/prompts.js'
import { applyEdits } from '../package/edits.js'
const input = { subject: '纪要', body: '各位好：\n正文', selected: [{ id: 'a', quote: '各位好：' }] }
test('AC-23 发送设置不进入审核修改，真实风险保留', () => {
  const item = {
    level: 'suggest',
    quote: '各位好：',
    problem: '正文未体现抄送安排',
    fix: '发送时抄送主管甲',
    why: '用户要求',
  }
  const result = parse(
    'review',
    JSON.stringify({ issues: [item, { ...item, problem: '抄送可能泄露敏感信息' }] }),
    input,
  )
  assert.deepEqual(
    result.map((i) => i.problem),
    ['抄送可能泄露敏感信息'],
  )
  assert.throws(() =>
    applyEdits({ ...input, selected: [{ id: 'a', ...item }] }, { edits: [{ id: 'a', replacement: 'Hi' }] }),
  )
})
test('AC-23 各种成稿路径均不可新增邮件头', () => {
  for (const header of ['抄送：主管甲', 'Cc: ContactA', 'Bcc: A', 'To: ContactD']) {
    const replacement = '各位好：\n正文\n正文\n正文\n' + header
    assert.throws(() => applyEdits(input, { edits: [{ id: 'a', replacement }] }))
    assert.throws(() => parse('local', JSON.stringify({ replacement }), { selected: '正文' }))
    for (const action of ['write', 'rewrite'])
      assert.throws(() => parse(action, JSON.stringify({ subject: '纪要', body: replacement }), input))
  }
})
import { deliveryNote } from '../package/preflight.js'
test('AC-23 抄送保留否定及条件', () => {
  assert.equal(deliveryNote(['请勿抄送主管甲。通知大家', '请勿抄送主管甲']), '请勿抄送主管甲')
  assert.equal(deliveryNote(['如已获批准则密送法务']), '如已获批准则密送法务')
})
test('AC-23 按建议改稿不得移除已有抄送行', () => {
  const body = 'Cc: ContactA\nHi ContactD'
  assert.throws(
    () =>
      applyEdits(
        { ...input, body, selected: [{ id: 'a', quote: 'Cc: ContactA\n' }] },
        { edits: [{ id: 'a', replacement: '' }] },
      ),
    /邮件头/,
  )
})
