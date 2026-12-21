// 仅统计业务输入触发的实际提示。动态规划和裁决以运行 trace 为准。
import { prompt } from '../package/prompts.js'
import { groups } from '../package/methods.js'
import released from '../package/methods.generated.js'
import { readdirSync, readFileSync } from 'node:fs'

const links = new Map()
for (const file of readdirSync('docs/methodology', { recursive: true }).filter((f) => f.endsWith('.md'))) {
  const title = readFileSync('docs/methodology/' + file, 'utf8')
    .split('\n')[0]
    .slice(2)
    .split('｜')[0]
  links.set(title.slice(0, 3), '[' + title + '](methodology/' + file + ')')
}
const signal = { request: 'Singapore meeting invitation Friday 3 PM 请确认改期' }
const samples = [
  ['write', { request: '收到谢谢' }],
  ...['understand', 'write', 'rewrite', 'local', 'revise', 'judge', 'extract', 'tune', 'learn', 'trial'].map(
    (a) => [a, signal],
  ),
  ...['事实与待答事项', '立场与责任', '结构与表达'].map((role) => ['plan', signal, [role]]),
  ...groups(3).map((scope) => ['review', signal, scope]),
]
console.log(
  '# 运行方法核对表\n\n首行使用“收到谢谢”。其余使用新加坡会议邀请、改期和时间的中英混合输入。字数包含系统指令，不含用户输入。\n',
)
console.log('|动作|分工|选用|系统提示字符|注入篇目|\n|---|---|---|---:|---|')
for (const [a, input, scope] of samples) {
  const m = prompt(a, input, scope)
  console.log(
    '|' +
      [
        a,
        m.scope.join('、'),
        [...new Set(Object.values(m.sections))].map((s) => (s === 'detail' ? '节点细则' : '精简版')).join('与'),
        m.system.length,
        m.methods.join(' '),
      ].join('|') +
      '|',
  )
}
console.log(
  '\n## 调优集覆盖\n\n按静态入口统计，写作包含理解和执笔，审核包含三个分组。动态澄清、规划和裁决以运行 trace 为准。未命中仅表示此处未触发。E02 只供程序验收。\n',
)
const cases = ['cases.json', 'cases.general.json'].flatMap((file) =>
  JSON.parse(readFileSync('docs/cases-mvp/' + file)),
)
const hits = new Map(released.map((r) => [r.id, []]))
for (const [id, a, input] of cases) {
  const calls =
    a === 'review'
      ? groups(3).map((g) => prompt(a, input, g))
      : a === 'write'
        ? [prompt('understand', input), prompt(a, input)]
        : [prompt(a, input)]
  for (const key of new Set(calls.flatMap((m) => m.methods))) hits.get(key).push(id)
}
console.log('|编号|职责|命中题数 / ' + cases.length + '|题号示例|\n|---|---|---:|---|')
for (const row of released)
  console.log(
    '|' +
      [
        links.get(row.id),
        row.roles.join('、'),
        hits.get(row.id).length,
        hits.get(row.id).slice(0, 4).join(' '),
      ].join('|') +
      '|',
  )

console.log('|' + links.get('E02') + '|程序验收|不注入|—|')
console.log(
  '\nW03 至 W05 在复杂规划中使用。R03 在审核组有候选、进入裁决时使用。R04 只用于勾选审核建议后的改稿，手动选区由 C02、W06、W07 约束。可用 [三道补充题](../test/routing-cases.json) 分别检查。',
)
