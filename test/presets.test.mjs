import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const out = await build({
  entryPoints: ['src/mail/data.ts'],
  bundle: true,
  format: 'esm',
  write: false,
  platform: 'neutral',
})
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))
const { PRESETS, mergePresetStyles } = mod

const SOURCES = [
  '美国联邦简明语言指南（原则提炼）',
  '美国联邦简明语言指南（主动语态·原则提炼）',
  '美国联邦简明语言指南（直呼读者·原则提炼）',
  'BLUF 结论先行（美军 AR 25-50·原则提炼）',
  '欧盟委员会 How to write clearly（原则提炼）',
  'Tongue and Quill 函件结构（美军·原则提炼）',
  'GOV.UK 风格指南（克制客套·原则提炼）',
]

test('AC-P01 预设卡公共规范参考示例：来源、槽位、长度与事实拦截', () => {
  assert.equal(PRESETS.length, 4)
  const ids = new Set()
  for (const preset of PRESETS) {
    assert.ok(Array.isArray(preset.examples) && preset.examples.length >= 2 && preset.examples.length <= 3, preset.id)
    assert.ok(preset.examples.some((e) => e.lang === '中文'), preset.id)
    assert.ok(preset.examples.some((e) => e.lang === 'English'), preset.id)
    assert.equal(preset.rules.length, 6)
    for (const ex of preset.examples) {
      assert.ok(!ids.has(ex.id), `duplicate id ${ex.id}`)
      ids.add(ex.id)
      assert.equal(ex.builtin, true)
      assert.ok(SOURCES.includes(ex.source), `${preset.id}:${ex.id} source`)
      assert.match(ex.source, /原则提炼/)
      assert.ok(['中文', 'English'].includes(ex.lang))
      assert.equal(ex.enabled, true)
      assert.ok(typeof ex.text === 'string' && ex.text.trim() && ex.text.length <= 200)
      assert.match(ex.text, /\[[^\[\]\n]{1,24}\]/, `${ex.id} 槽位`)
      assert.doesNotMatch(ex.text, /\p{Nd}/u, `${ex.id} 不得含数字`)
      assert.doesNotMatch(ex.text, /[$¥€£￥]/, `${ex.id} 不得含货币`)
      assert.doesNotMatch(ex.text, /https?:\/\/|www\.|@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, `${ex.id} 不得含链接或邮箱`)
      assert.doesNotMatch(ex.text, /\b(?:Tom|Anna|Mark|Eric|Lisa|Sarah|John|Mary)\b/, `${ex.id} 不得含具体人名`)
    }
  }
})

test('AC-P02 旧工作区预设合并：新定义为准、保留停用、清除自建内置标记、幂等', () => {
  const old = [
    { id: 'standard', name: '标准', kind: 'preset', desc: '旧描述', rules: [{ key: '语气', text: '旧规则' }] },
    {
      id: 'mine',
      name: '我的风格',
      kind: 'mine',
      desc: '',
      rules: [],
      examples: [{ id: 'x', text: '本人示例', lang: '中文', scene: '', enabled: true, builtin: true, source: '伪造' }],
    },
    { id: 'custom-1', name: '自定义', kind: 'custom', desc: '', rules: [] },
  ]
  const merged = mergePresetStyles(old)
  assert.deepEqual(
    merged.filter((s) => s.kind === 'preset').map((s) => s.id),
    PRESETS.map((p) => p.id),
  )
  const std = merged.find((s) => s.id === 'standard')
  assert.deepEqual(std.rules, PRESETS[0].rules)
  assert.equal(std.examples.length, PRESETS[0].examples.length)
  assert.ok(std.examples.every((e) => e.enabled === true && e.builtin === true))
  const mine = merged.find((s) => s.id === 'mine')
  assert.equal(mine.examples[0].builtin, undefined)
  assert.equal(mine.examples[0].source, undefined)
  assert.equal(mine.examples[0].text, '本人示例')
  assert.ok(merged.some((s) => s.id === 'custom-1'))
  const disabled = old.map((s) =>
    s.id === 'standard' ? { ...s, examples: [{ id: PRESETS[0].examples[0].id, enabled: false }] } : s,
  )
  const again = mergePresetStyles(disabled)
  const std2 = again.find((s) => s.id === 'standard')
  assert.equal(std2.examples[0].enabled, false)
  assert.equal(std2.examples[1].enabled, true)
  assert.deepEqual(mergePresetStyles(again), again)
  assert.deepEqual(
    mergePresetStyles(undefined).map((s) => s.id),
    PRESETS.map((p) => p.id),
  )
})
