import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, mkdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { prompt } from '../package/prompts.js'
import { groups } from '../package/methods.js'
import released from '../package/methods.generated.js'

test('AC-16 缺篇、重复、失效均不覆盖发布文件', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'mail-library-'))
  try {
    cpSync('docs/methodology', join(cwd, 'docs/methodology'), { recursive: true })
    mkdirSync(join(cwd, 'package'))
    const publish = () =>
      spawnSync(process.execPath, [new URL('../methods/compile.mjs', import.meta.url).pathname, 'publish'], {
        cwd,
        encoding: 'utf8',
      })
    const file = join(cwd, 'docs/methodology/shared/facts.md')
    const source = readFileSync(file, 'utf8')
    const attempt = publish()
    assert.equal(attempt.status, 0, attempt.stderr)
    const verify = () => {
      assert.equal(
        readFileSync(join(cwd, 'package/methods.generated.js'), 'utf8'),
        readFileSync('package/methods.generated.js', 'utf8'),
      )
    }
    verify()
    unlinkSync(file)
    assert.equal(publish().status, 1)
    verify()
    writeFileSync(file, source.replace('# C03', '# C02'))
    assert.equal(publish().status, 1)
    verify()
    writeFileSync(file, source + '\n变更')
    assert.equal(publish().status, 1)
    verify()
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('AC-17 对照实际系统提示核对 28 篇与任务选择', () => {
  const input = { request: 'Singapore meeting invitation Friday 3 PM 请确认改期' }
  const calls = [
    'understand',
    'write',
    'rewrite',
    'local',
    'revise',
    'judge',
    'extract',
    'tune',
    'learn',
    'trial',
  ].map((a) => prompt(a, input))
  for (const role of ['事实与待答事项', '立场与责任', '结构与表达']) calls.push(prompt('plan', input, [role]))
  for (const scope of [...groups(3), ...groups(6)]) calls.push(prompt('review', input, scope))
  const seen = new Set()
  for (const m of calls) {
    assert.ok(m.methods.length, m.action)
    assert.equal(new Set(m.methods).size, m.methods.length)
    assert.doesNotMatch(m.system, /https?:|参考来源|评分答案|E02/)
    for (const id of m.methods) {
      const row = released.find((r) => r.id === id)
      const brief =
        ['understand', 'write', 'rewrite'].includes(m.action) ||
        (m.action === 'judge' && !['R02', 'R03'].includes(id))
      assert.equal(m.sections[id], brief ? 'summary' : 'detail')
      const text = brief ? row.summary : row.full
      assert.ok(m.system.includes(text), id)
      seen.add(id)
    }
  }
  assert.equal(released.length, 28)
  assert.equal(
    seen.size,
    28,
    released
      .filter((r) => !seen.has(r.id))
      .map((r) => r.id)
      .join(),
  )
  assert.ok(!seen.has('E02'))
  assert.ok(prompt('revise', input).methods.includes('R04'))
  assert.ok(
    !prompt('write', { request: '新加坡，收到谢谢' }).methods.some((id) =>
      ['X05', 'W03', 'W04', 'W05', 'R04'].includes(id),
    ),
  )
})

test('AC-17 写审共用，补答与沟通背景触发，选区不接收审核选择规则', () => {
  const input = { purpose: '改期', comm: { region: '新加坡' }, answers: [{ answer: '月底' }] }
  for (const a of ['write', 'judge', 'understand'])
    for (const id of ['X03', 'X04', 'X05']) assert.ok(prompt(a, input).methods.includes(id), a + id)
  assert.ok(!prompt('local', input).methods.includes('R04'))
  assert.ok(!prompt('write', { request: 'DesignerA 已收到' }).methods.includes('X02'))
})
