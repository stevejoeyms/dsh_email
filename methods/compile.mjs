import { readFileSync, writeFileSync, renameSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const ids = Object.entries({ C: 7, W: 7, X: 5, R: 4, S: 4, E: 2 }).flatMap(([prefix, n]) =>
  Array.from({ length: n }, (_, i) => prefix + '0' + (i + 1)),
)
const allowed = new Set(
  '理解 写 事实与待答事项 立场与责任 结构与表达 完整性 准确性 逻辑 清晰 得体 商业风险 裁决 选区 改稿 重写 风格提取 风格调整 风格学习 试写 program_only'.split(
    ' ',
  ),
)
export function extract(source) {
  const [header, body, extra] = source.replaceAll('\r\n', '\n').split('\n## 完整版\n')
  const match = /^# (\w+)　[^\n]+\n+<!-- method (.+) -->\n+## 精简版\n+([\s\S]+?)\n+## 节点细则\n+([\s\S]+)$/.exec(
    header,
  )
  if (!match || !body?.trim() || extra !== undefined) throw Error('方法章节不完整 ' + header.slice(0, 20))
  const [, id, meta, brief, detail] = match
  const { roles, version, summary_of } = JSON.parse(meta)
  const summary = brief.trim(),
    full = detail.trim()
  if (
    !ids.includes(id) ||
    !Array.isArray(roles) ||
    !roles.length ||
    roles.some((r) => !allowed.has(r)) ||
    new Set(roles).size !== roles.length ||
    (id === 'E02' ? roles.join() !== 'program_only' : roles.includes('program_only')) ||
    !version ||
    !summary ||
    !full ||
    /https?:|参考来源|典型案例|评分答案|^#/m.test(summary + '\n' + full)
  )
    throw Error('方法配置错误 ' + id)
  const hash = createHash('sha256').update(body.trim()).digest('hex')
  return { id, roles, version, summary, full, summary_of: hash, stale: summary_of !== hash }
}
export function compile(mode = 'build') {
  const dir = 'docs/methodology/'
  const rows = readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith('.md'))
    .map((file) => extract(readFileSync(dir + file, 'utf8')))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  if (rows.map((r) => r.id).join() !== ids.join()) throw Error('方法库缺篇或重复编号，需完整 29 篇')
  const stale = rows.filter((e) => e.stale).map((r) => r.id)
  if (mode === 'refresh')
    return console.log(
      JSON.stringify(
        rows.filter((r) => r.stale),
        null,
        2,
      ),
    )
  const content =
    'export default ' +
    JSON.stringify(
      rows.filter((r) => r.id !== 'E02').map(({ stale, ...r }) => r),
      null,
      2,
    ) +
    '\n'
  const dest = 'package/methods.generated.js'
  if (mode === 'publish') {
    if (stale.length) throw Error('摘要待更新 ' + stale)
    writeFileSync(dest + '.tmp', content)
    renameSync(dest + '.tmp', dest)
  } else if (stale.length || readFileSync(dest, 'utf8') !== content) {
    console.warn('方法待核对，沿用上次发布。摘要失效项', stale)
    if (mode === 'check') process.exitCode = 1
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) compile(process.argv[2])
