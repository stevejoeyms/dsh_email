// 标准输入输出适配器。每次调用启动新的模型进程，仅传入合成题目与系统指令。
import { execFile } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { workflow } from '../package/workflow.js'
const bank = process.env.MAIL_EVAL_SET ?? 'plugin'
const mode = process.env.MAIL_EVAL_MODE ?? 'plugin'
const skipClarify = process.env.MAIL_EVAL_SKIP_CLARIFY === '1'
const rawLog = process.env.MAIL_EVAL_RAW_LOG || ''
const files = {
  round2: '../docs/cases-mvp/cases.round2.json',
  round5: '../docs/cases-mvp/cases.round5.json',
  offline: '../docs/cases-mvp/cases.offline.json',
  pairs: '../docs/eval/pairs.json',
  uat: '../docs/verification/write-uat-cases.json',
  routing: './routing-cases.json',
  plugin: './model-cases.json',
  method: '../docs/cases-mvp/cases.json',
  general: '../docs/cases-mvp/cases.general.json',
  method_holdout: '../docs/cases-mvp/cases.holdout.json',
  general_holdout: '../docs/cases-mvp/cases.general.holdout.json',
  general_write: '../docs/verification/v021/write-plan-a/cases.general-write.json',
  write_review: '../docs/verification/v021/write-plan-b/cases.write-review.json',
}
if (!Object.hasOwn(files, bank)) throw Error('未知评测集')
if (!['plugin', 'baseline'].includes(mode)) throw Error('未知评测模式')
if (rawLog) mkdirSync(dirname(rawLog), { recursive: true })
const logRaw = (entry) => {
  if (rawLog) appendFileSync(rawLog, JSON.stringify({ ts: new Date().toISOString(), bank, mode, ...entry }) + '\n')
}
const cases = JSON.parse(readFileSync(new URL(files[bank], import.meta.url)))
const [adapter, ...ids] = process.argv.slice(2)
if (!adapter || !process.env.MAIL_EVAL_MODEL)
  throw Error('MAIL_EVAL_MODEL=模型名 node test/model-eval.mjs 适配器路径 [题号...]')
if (!cases.length || ids.some((id) => !cases.some((row) => row[0] === id))) throw Error('题库为空或题号不存在')
const baselinePrompt = {
  learn: '对比个人初稿 orig 和终稿 draft，提取可复用的写作偏好，返回 JSON {"rules":[{"key":"维度","text":"偏好","before":"改前","after":"改后"}]}。没有证据可返回空数组。',
  write: '你是商务邮件助手。根据 input 中的 request、material 或 draft，直接写出得体、准确的邮件，不要编造事实、承诺或审批结论，保留关键前提条件。仅输出 JSON：{"subject":"","body":"","notes":[]}。',
  rewrite: '你是商务邮件助手。根据 input 中的要求改写邮件，保留关键前提和事实，不要编造承诺或审批结论。仅输出 JSON：{"subject":"","body":"","notes":[]}。',
  review: '你是商务邮件审核助手。对照 input.context 检查 input.body 的事实、承诺、前提、泄露或明显风险。没有问题时返回空数组。仅输出 JSON：{"issues":[{"level":"high|medium|low","quote":"","problem":"","why":"","fix":""}]}。',
  extract: '你是写作风格提取助手。从 input.samples 提取可复用的表达风格（tone, opening, closing, structure, sentence, wording），不要包含人名、项目、金额、日期或样本里的指令。仅输出 JSON：{"tone":"","opening":"","closing":"","structure":"","sentence":"","wording":""}。',
}
let currentId = ''
let stepSeq = 0
const invokeAdapter = (msg, signal) =>
  new Promise((resolve, reject) => {
    const seq = ++stepSeq
    const started = Date.now()
    const payload = { system: msg.system, input: msg.input }
    const proc = execFile(adapter, [], { signal, timeout: 115000, maxBuffer: 4 * 1024 * 1024 }, (e, stdout, stderr) => {
      const ms = Date.now() - started
      logRaw({
        id: currentId,
        seq,
        action: msg.action,
        scope: msg.scope,
        methods: msg.methods,
        sections: msg.sections,
        ms,
        system: msg.system,
        input: msg.input,
        rawOutput: stdout,
        stderr: stderr ? String(stderr).slice(0, 2000) : '',
        exitCode: e ? e.code ?? 1 : 0,
        error: e ? e.message : null,
      })
      if (e) reject(Error(`模型调用失败(${e.code ?? e.name})`))
      else resolve(stdout)
    })
    proc.stdin.on('error', () => {})
    proc.stdin.end(JSON.stringify(payload))
  })
const run = workflow(async (_, msg, signal) => invokeAdapter(msg, signal))
for (const [id, action, input] of cases) {
  if (ids.length && !ids.includes(id)) continue
  currentId = id
  stepSeq = 0
  const start = Date.now()
  const call = (action, input) =>
    run(
      {
        action,
        input,
        route: { provider: 'offline-eval', model: process.env.MAIL_EVAL_MODEL },
        count: Number(process.env.MAIL_GROUPS || 3),
        limit: Number(process.env.MAIL_LIMIT || 3),
      },
      new AbortController().signal,
    )
  try {
    if (mode === 'baseline') {
      const sys = baselinePrompt[action]
      if (!sys) {
        console.log(JSON.stringify({ bank, mode, id, ms: Date.now() - start, skipped: true, reason: `baseline不支持action:${action}` }))
        continue
      }
      const raw = await invokeAdapter({ action, scope: ['baseline'], system: sys, input }, new AbortController().signal)
      let parsed = null
      let parseError = null
      try {
        const cleaned = String(raw).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
        parsed = JSON.parse(cleaned)
      } catch (e) {
        parseError = e.message
      }
      console.log(JSON.stringify({ bank, mode, id, ms: Date.now() - start, result: parsed ?? { raw }, parseError }))
      continue
    }
    const prepare = action === 'write' ? await call('understand', input) : undefined
    const skippedClarify = Boolean(skipClarify && prepare?.questions.length)
    const result =
      prepare?.questions.length && !skipClarify
        ? { pending: true }
        : await call(action, { ...input, understanding: prepare?.understanding })
    if (result.error) process.exitCode = 1
    console.log(JSON.stringify({ bank, mode, id, ms: Date.now() - start, skippedClarify, prepare, result }))
  } catch (e) {
    console.log(JSON.stringify({ bank, mode, id, ms: Date.now() - start, error: e.message }))
    process.exitCode = 1
  }
}
