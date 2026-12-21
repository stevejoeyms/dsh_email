// 自检：题库能否被现有运行脚本读取，每题现版会注入哪些方法摘要。
// 用法：node docs/cases-mvp/check.mjs <仓库 package 目录> <cases.json> [cases2.json ...]
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [pkg, ...files] = process.argv.slice(2)
if (!pkg || !files.length) throw Error("用法：node check.mjs <package 目录> <cases.json>...")
const { prompt } = await import(pathToFileURL(join(pkg, 'prompts.js')).href)
const { groups } = await import(pathToFileURL(join(pkg, 'methods.js')).href)

const known = new Set(['understand', 'write', 'rewrite', 'local', 'revise', 'review', 'judge', 'extract', 'tune', 'learn', 'trial'])
let problems = 0
const seen = new Set()
const rows = []
for (const file of files) {
  const set = file.includes('holdout') ? '留出' : '调优'
  let cases
  try {
    cases = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    problems++
    console.log(`JSON 解析失败 ${file}: ${e.message}`)
    continue
  }
  if (!Array.isArray(cases)) {
    problems++
    console.log(`不是数组 ${file}`)
    continue
  }
  for (const entry of cases) {
    if (!Array.isArray(entry) || entry.length !== 3) {
      problems++
      console.log(`条目不是 [id, action, input]：${JSON.stringify(entry).slice(0, 60)}`)
      continue
    }
    const [id, action, input] = entry
    if (typeof id !== 'string' || seen.has(id)) {
      problems++
      console.log(`题号重复或无效：${id}`)
    }
    seen.add(id)
    if (!known.has(action)) {
      problems++
      console.log(`未知动作 ${id}: ${action}`)
      continue
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      problems++
      console.log(`输入不是对象 ${id}`)
      continue
    }
    try {
      let injected
      if (action === 'review') {
        injected = groups(3)
          .map((scope) => prompt('review', input, scope).methods.join('+'))
          .join(' ｜ ')
      } else {
        const steps = action === 'write' ? ['understand', 'write'] : [action]
        injected = steps
          .map((a) => {
            return `${a}:[${prompt(a, input).methods.join(',') || '无'}]`
          })
          .join(' → ')
      }
      // 语言看的是模型要写或要审的那段文字：审核、改稿看当前稿，撰写看指定语言，其余看整题
      const own =
        action === 'local'
          ? input.selected
          : ['review', 'rewrite', 'revise'].includes(action)
            ? input.body
            : input.lang ?? JSON.stringify(input)
      const lang = /[\u4e00-\u9fff]/.test(String(own)) ? 'zh' : 'en'
      rows.push({ set, id, action, lang, injected })
    } catch (e) {
      problems++
      console.log(`构造提示失败 ${id}: ${e.message}`)
    }
  }
}
console.log(`| 集合 | 题号 | 动作 | 语言 | 现版注入的摘要 |`)
console.log(`|---|---|---|---|---|`)
for (const r of rows) console.log(`| ${r.set} | ${r.id} | ${r.action} | ${r.lang} | ${r.injected} |`)
console.log(`共 ${rows.length} 题，问题 ${problems} 个`)
process.exitCode = problems ? 1 : 0
