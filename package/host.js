import { MailError } from './workflow.js'
export function routeFor(ctx, key) {
  let route
  if (!key || key === '跟随系统') route = ctx.get('agentDefaultModel')?.currentSelection?.()
  else {
    try {
      const [provider, model] = JSON.parse(key)
      route = { provider, model }
    } catch {}
  }
  if (!route?.provider || !route?.model) throw new MailError('请先在 DSH 或邮件设置中选择可用模型')
  const { provider, model, reasoningEffort } = route
  return { provider, model, ...(reasoningEffort ? { reasoningEffort } : {}) }
}
export async function reasoning(ctx, route, signal) {
  const llm = ctx.get('llm')
  if (!llm?.resolveModelInfo) return []
  const timeout = AbortSignal.timeout(6000)
  const guard = signal ? AbortSignal.any([signal, timeout]) : timeout
  guard.throwIfAborted()
  try {
    const info = await Promise.race([
      llm.resolveModelInfo(route.provider, route.model, guard),
      new Promise((_, reject) => guard.addEventListener('abort', () => reject(guard.reason), { once: true })),
    ])
    return (info?.reasoning?.efforts ?? []).flatMap((e) => {
      const value = typeof e === 'string' ? e : e?.id
      return typeof value === 'string' && value.trim() ? [{ value, label: e.name || value }] : []
    })
  } catch {
    signal?.throwIfAborted()
    throw new MailError('无法读取思考模式，请刷新模型或使用默认档位')
  }
}
export async function resolveRoute(ctx, key, effort, signal) {
  const route = routeFor(ctx, key)
  if (!effort) return route
  const options = await reasoning(ctx, route, signal)
  if (!options.some((o) => o.value === effort)) throw new MailError('所选思考模式已不可用，请在设置中重新选择')
  return { ...route, reasoningEffort: effort }
}
export async function catalog(ctx, timeout = 6000) {
  const llm = ctx.get('llm')
  const models = new Map()
  const errors = []
  async function bounded(load) {
    let timer
    try {
      return await Promise.race([
        Promise.resolve().then(load),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error()), timeout)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const valid = (id) => typeof id === 'string' && id.trim()
  let providers = []
  try {
    if (llm?.listProviders) providers = (await bounded(() => llm.listProviders())).filter((p) => valid(p?.id))
  } catch {
    errors.push('服务商列表')
  }
  const lists = await Promise.allSettled(
    providers.map(async (p) => {
      const list = await bounded(() => llm.listModels(p.id))
      if (!Array.isArray(list)) throw Error()
      return list.filter((m) => valid(m?.id))
    }),
  )
  lists.forEach((r, i) => {
    const p = providers[i]
    const label = p.name || p.label || p.id
    if (r.status === 'rejected') errors.push(label)
    else for (const m of r.value) models.set(JSON.stringify([p.id, m.id]), label + ' / ' + m.id)
  })
  const status = !llm
    ? 'DSH 模型服务不可用'
    : !providers.length
      ? errors.length
        ? '服务商列表加载失败，请刷新'
        : 'DSH 尚未提供模型目录'
      : errors.length
        ? (models.size ? '部分目录加载失败 · ' : '目录加载失败 · ') + errors.join('、')
        : !models.size
          ? '服务商未列出模型'
          : ''
  try {
    const { provider, model } = routeFor(ctx)
    const key = JSON.stringify([provider, model])
    if (!models.has(key)) models.set(key, provider + ' / ' + model + '（系统当前）')
  } catch {}
  return { models: Array.from(models, ([value, label]) => ({ value, label })), status, errors }
}
function failure(code) {
  if (/limit|429|timeout|overload|network|unavailable|length|truncat|5\d\d|ECONN/i.test(code))
    return new MailError('模型繁忙、超时或输出截断', true)
  return new MailError('请求被拒绝或模型不可用，请检查模型与授权')
}
export async function invoke(ctx, route, { system, input }, signal) {
  const llm = ctx.get('llm')
  if (!llm) throw new MailError('DSH 模型服务不可用')
  const output = new Map()
  let stopped = false,
    size = 0
  try {
    const request = {
      ...route,
      system,
      messages: [
        {
          id: crypto.randomUUID(),
          source: { kind: 'user' },
          role: 'user',
          content: [{ type: 'text', text: JSON.stringify(input) }],
        },
      ],
      signal,
      purpose: 'email-copilot',
    }
    for await (const chunk of llm.stream(request)) {
      signal.throwIfAborted()
      if (chunk.type === 'tool-call-delta' || chunk.block?.type === 'tool-call')
        throw new MailError('不允许模型调用工具')
      const i = chunk.index ?? 0
      if (chunk.type === 'text-delta') {
        output.set(i, (output.get(i) || '') + chunk.text)
        size += chunk.text.length
      }
      if (chunk.type === 'block-end' && chunk.block?.type === 'text') {
        output.set(i, chunk.block.text)
        size += chunk.block.text.length
      }
      if (size > 1000000) throw new MailError('模型输出过大')
      if (chunk.type === 'finish') {
        if (chunk.reason?.kind !== 'stop' || chunk.reason.failure)
          throw failure(chunk.reason?.failure?.code || chunk.reason?.kind)
        stopped = true
      }
    }
  } catch (e) {
    signal.throwIfAborted()
    throw e instanceof MailError ? e : failure(e.code || e.name)
  }
  if (!stopped) throw new MailError('模型输出不完整', true)
  return [...output.values()].join('')
}
