import { createHash, createHmac, randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { locate } from './edits.js'
import released from './methods.generated.js'
import { groups } from './methods.js'
import { parse, prompt, version } from './prompts.js'

export class MailError extends Error {
  constructor(message, retry = false) {
    super(message)
    this.retry = retry
  }
}
export function scheduler() {
  let active = 0
  const queue = []
  function drain() {
    while (queue.length && active < queue[0].limit) {
      const job = queue.shift()
      job.signal.removeEventListener('abort', job.cancel)
      if (job.signal.aborted) {
        job.reject(job.signal.reason)
        continue
      }
      active++
      Promise.resolve()
        .then(job.execute)
        .then(job.resolve, job.reject)
        .finally(() => {
          active--
          drain()
        })
    }
  }
  return (limit, signal, execute) =>
    new Promise((resolve, reject) => {
      signal.throwIfAborted()
      const job = {
        limit,
        signal,
        execute,
        resolve,
        reject,
        cancel() {
          const index = queue.indexOf(job)
          if (index >= 0) {
            queue.splice(index, 1)
            reject(signal.reason)
            drain()
          }
        },
      }
      signal.addEventListener('abort', job.cancel, { once: true })
      queue.push(job)
      drain()
    })
}
async function bounded(operation, signal, ms) {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(new MailError('模型超时', true)), ms)
  const both = AbortSignal.any([signal, timeout.signal])
  let abort
  try {
    both.throwIfAborted()
    return await Promise.race([
      new Promise((_, reject) => {
        abort = () => reject(both.reason)
        both.addEventListener('abort', abort, { once: true })
      }),
      operation(both),
    ])
  } finally {
    clearTimeout(timer)
    both.removeEventListener('abort', abort)
  }
}
const digest = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
const methodRelease = digest(released)
export function workflow(invoke, { timeout = 120000, delay = 500, checkpointKey = randomBytes(32) } = {}) {
  const schedule = scheduler()
  const sign = (key, done) =>
    createHmac('sha256', checkpointKey)
      .update(JSON.stringify([key, done]))
      .digest('hex')
  return async function run({ action, input, route, count = 3, limit = 3, checkpoint }, signal) {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 6 ||
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input)
    )
      throw new MailError('参数有误')
    const trace = { version, methodRelease, route, count, limit, steps: [] }
    async function step(msg) {
      const start = Date.now()
      const record = {
        action: msg.action,
        scope: msg.scope,
        sections: msg.sections,
        methods: msg.methods,
        hash: digest(msg.system),
        attempts: 0,
      }
      trace.steps.push(record)
      let repair = false
      for (let attempt = 0; ; attempt++) {
        signal.throwIfAborted()
        record.attempts++
        try {
          const raw = await schedule(limit, signal, () =>
            bounded(
              (s) =>
                invoke(
                  route,
                  {
                    ...msg,
                    system:
                      msg.system +
                      (repair
                        ? ['write', 'rewrite'].includes(msg.action)
                          ? '\n重新生成完整 JSON，检查目标语言、主题、称呼、结尾和署名，不得出现收件或抄送头。'
                          : '\n上次结果格式或引文不符，严格遵循字段类型，逐字引用原稿，裁决沿用候选的 quote。'
                        : ''),
                  },
                  s,
                ),
              signal,
              timeout,
            ),
          )
          signal.throwIfAborted()
          try {
            const result = parse(msg.action, raw, msg.input)
            record.ms = Date.now() - start
            return result
          } catch {
            repair = true
            throw new MailError('模型返回格式或引文不符', true)
          }
        } catch (e) {
          signal.throwIfAborted()
          if (!e.retry || attempt >= 2) {
            record.ms = Date.now() - start
            record.failed = true
            throw e
          }
          await sleep(delay * (2 ** attempt + Math.random()), undefined, { signal })
        }
      }
    }
    if (action === 'revise') {
      try {
        locate(input)
      } catch (e) {
        throw new MailError(e.message)
      }
    }
    if (['write', 'rewrite'].includes(action)) {
      const path =
        input.complexity === '复杂' || (input.complexity !== '简单' && input.understanding?.complexity === '复杂')
          ? '复杂'
          : '简单'
      trace.path = path
      if (path === '复杂') {
        const plans = await Promise.allSettled(
          ['事实与待答事项', '立场与责任', '结构与表达'].map(async (role) => ({
            role,
            ...(await step(prompt('plan', input, [role]))),
          })),
        )
        const failed = plans.find((p) => p.status === 'rejected')
        if (failed) throw failed.reason
        input = { ...input, plans: plans.map((p) => p.value) }
      }
    }
    if (action !== 'review') return { ...(await step(prompt(action, input))), trace }
    const plan = groups(count).map((d) => prompt('review', input, d))
    const key = digest([version, methodRelease, route, plan, prompt('judge', input).system])
    const done =
      checkpoint?.key === key && checkpoint.signature === sign(key, checkpoint.done) ? { ...checkpoint.done } : {}
    const errors = []
    await Promise.all(
      plan.map(async (msg, i) => {
        if (Array.isArray(done[i])) return
        try {
          done[i] = await step(msg)
        } catch (e) {
          signal.throwIfAborted()
          errors.push(e)
        }
      }),
    )
    if (!errors.length) {
      const candidates = plan.flatMap((_, i) => done[i])
      try {
        const issues = candidates.length ? await step(prompt('judge', { ...input, candidates })) : []
        return { issues, trace }
      } catch (e) {
        signal.throwIfAborted()
        errors.push(e)
      }
    }
    const n = Object.keys(done).length
    return {
      error:
        (n === count ? '汇总未完成' : '已完成 ' + n + '/' + count + ' 组') +
        ' · ' +
        (errors[0] instanceof MailError ? errors[0].message : '模型请求失败'),
      checkpoint: { key, done, signature: sign(key, done) },
      trace,
    }
  }
}
