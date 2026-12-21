import type { Settings } from './mail/types'
let host: { call: (base: string, path: string, data: unknown, signal?: AbortSignal) => Promise<any> }
export function connect(rpc: typeof host) {
  host = rpc
}
export async function rpc<T = any>(name: string, payload: unknown = {}, signal?: AbortSignal): Promise<T> {
  const res = await host.call('/api', 'email-copilot/' + name, payload, signal)
  if (!res.ok) throw Error(res.error?.message || '宿主请求失败')
  return res.value
}
export function model(settings: Settings, role: 'write' | 'review' | 'style') {
  const key = settings.models[role] === '跟随全局' ? 'global' : role
  return { model: settings.models[key], effort: settings.efforts?.[key] }
}
export function styleCall(settings: Settings, action: string, input: unknown) {
  return rpc('run', {
    action,
    input,
    limit: settings.limit,
    ...model(settings, 'style'),
    runId: crypto.randomUUID(),
  })
}
