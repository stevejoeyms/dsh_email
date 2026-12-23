import { recordNote } from './context'
import { rpc } from '../rpc'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Settings, StyleCard, Task } from './types'
import { mergePresetStyles, PRESETS } from './data'

export type View =
  { name: 'home'; preset?: HomePreset } | { name: 'task'; id: string } | { name: 'style'; focus?: string }
export interface HomePreset {
  mode: 'write' | 'review'
  request?: string
  material?: string
  subject?: string
  context?: string
  style?: string
  key: number
}

interface Store {
  view: View
  setView: (v: View) => void
  tasks: Task[]
  addTask: (t: Task) => void
  patchTask: (id: string, fn: (t: Task) => Task) => void
  removeTask: (id: string) => void
  clearTasks: () => void
  styles: StyleCard[]
  setStyles: (fn: (s: StyleCard[]) => StyleCard[]) => void
  settings: Settings
  setSettings: (s: Settings) => void
  toast: (msg: string) => void
  toastMsg: string | null
  panel: 'history' | 'settings' | null
  setPanel: (p: 'history' | 'settings' | null) => void
  getTask: (id: string) => Task | undefined
  refreshModels: () => void
  catalogStatus: string
  models: { value: string; label: string }[]
}

const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)

const DEFAULT_SETTINGS: Settings = {
  count: 3,
  limit: 3,
  autoReview: false,
  lang: '中文',
  style: 'standard',
  glossary: '',
  models: { global: '跟随系统', write: '跟随全局', review: '跟随全局', style: '跟随全局' },
}

type Data = { tasks: Task[]; settings: Settings; styles: StyleCard[] }
function recover(t: Task): Task {
  if (t.proposal?.source === '审核修改稿' && !t.proposal.authorization) t = { ...t, proposal: undefined }
  if (t.review && !t.review.round) {
    const r = t.review,
      round = crypto.randomUUID(),
      proposal = t.proposal
    t = { ...t, review: { ...r, round, outdated: true, selected: [] } }
    for (const [id, text] of Object.entries(r.comments ?? {}))
      if (text.trim()) t = recordNote(t, round + '-' + id, '旧版审核备注', text)
    if (r.extra?.trim()) t = recordNote(t, round + '-extra', '旧版审核整体要求', r.extra)
    t = { ...t, proposal }
  }
  if (!t.runId) return t
  const reviewing = t.review?.status === 'loading'
  if (t.align && !t.versions.length)
    return {
      ...t,
      runId: undefined,
      regenerating: undefined,
      phase: 'clarify',
      align: {
        ...t.align,
        state: t.align.brief ? 'ready' : 'talking',
        error: '上次对齐已中断，可继续补充或重试',
      },
    }
  return {
    ...t,
    runId: undefined,
    regenerating: undefined,
    phase: 'ready',
    error: reviewing ? undefined : '上次生成已中断',
    review: reviewing ? { ...t.review!, status: 'error', error: '上次审核已中断' } : t.review,
  }
}
function cancel(t: Task) {
  if (t.runId) void rpc('cancel', { runId: t.runId }).catch(() => {})
}
export function StoreProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>({ name: 'home' })
  const [panel, setPanel] = useState<Store['panel']>(null)
  const [models, setModels] = useState<Store['models']>([])
  const seq = useRef(0)
  const [catalogStatus, setStatus] = useState('')
  async function refreshModels() {
    const id = ++seq.current
    setStatus('正在加载模型…')
    try {
      const data = await rpc('catalog')
      if (seq.current !== id) return
      const next = Array.isArray(data) ? data : data.models
      setModels(next)
      setStatus(data.status || (!next.length ? '未找到可选模型' : ''))
    } catch {
      if (id === seq.current) setStatus('读取失败，请检查 DSH 配置后刷新')
    }
  }
  useEffect(() => {
    if (panel === 'settings') void refreshModels()
  }, [panel])
  const [toastMsg, setToast] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [data, render] = useState<Data>()
  const state = useRef<Data>({ tasks: [], styles: PRESETS, settings: DEFAULT_SETTINGS })
  const rev = useRef(0),
    timer = useRef(0),
    saving = useRef(false),
    pending = useRef<Data | null>(null)
  useEffect(() => {
    let alive = true
    rpc('load')
      .then(({ rev: r, data: d }) => {
        if (!alive) return
        rev.current = r
        if (d)
          state.current = {
            ...d,
            styles: mergePresetStyles(d.styles),
            settings: { ...d.settings, count: 3 },
            tasks: d.tasks.map(recover),
          }
        render(state.current)
      })
      .catch(() => setError('无法读取本地邮件，请检查配置目录，原记录未覆盖。'))

    return () => {
      alive = false
      state.current.tasks.forEach(cancel)
    }
  }, [])
  async function flush() {
    if (saving.current) return
    saving.current = true
    try {
      while (pending.current) {
        const next = pending.current
        pending.current = null
        rev.current = await rpc('save', { rev: rev.current, data: next })
        setError('')
      }
    } catch (e) {
      pending.current = state.current
      setError('未保存 · ' + (e as Error).message)
    } finally {
      saving.current = false
    }
  }
  function update(patch: Partial<Data>) {
    state.current = { ...state.current, ...patch }
    pending.current = state.current
    render(state.current)
    void flush()
  }
  if (!data) return <p className="p-8">{error || '正在读取邮件…'}</p>
  const value: Store = {
    ...data,
    models,
    refreshModels,
    catalogStatus,
    view,
    setView,
    panel,
    setPanel,
    toastMsg,
    toast(msg) {
      setToast(msg)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setToast(null), 3500)
    },
    setSettings: (settings) => update({ settings }),
    setStyles: (fn) => update({ styles: fn(state.current.styles) }),
    addTask: (t) => update({ tasks: [t, ...state.current.tasks] }),
    getTask: (id) => state.current.tasks.find((t) => t.id === id),
    removeTask(id) {
      const tasks = state.current.tasks.filter((t) => {
        if (t.id === id) cancel(t)
        return t.id !== id
      })
      update({ tasks })
    },
    clearTasks() {
      state.current.tasks.forEach(cancel)
      update({ tasks: [] })
    },
    patchTask(id, fn) {
      const t = value.getTask(id)
      if (!t) return
      let n = fn(t)
      if (n === t) return
      const edited =
        t.subject !== n.subject ||
        t.body !== n.body ||
        t.userPurpose !== n.userPurpose ||
        t.material !== n.material ||
        t.draft !== n.draft ||
        t.supplements !== n.supplements ||
        t.confirmed !== n.confirmed ||
        t.clarify !== n.clarify ||
        t.request !== n.request ||
        t.context !== n.context ||
        t.comm !== n.comm ||
        t.blocks !== n.blocks ||
        t.understanding?.purpose !== n.understanding?.purpose
      if (t.finalized?.active && (n.subject !== t.subject || n.body !== t.body || n.versions !== t.versions))
        return
      if (edited && n.review && t.review === n.review) {
        // 背景面板改动使旧审核失效。旧答案只用于原轮展示，不再参与新稿。
        n = {
          ...n,
          review: {
            ...n.review,
            outdated: true,
            ...(n.confirmed !== t.confirmed ? { answers: {}, answerFacts: {} } : {}),
          },
        }
      }
      if (
        t.runId &&
        n.runId === t.runId &&
        (edited ||
          n.preserveLanguage !== t.preserveLanguage ||
          n.lang !== t.lang ||
          n.complexity !== t.complexity ||
          n.order !== t.order ||
          n.style !== t.style ||
          n.finalized?.active ||
          n.review !== t.review)
      ) {
        cancel(t)
        n = recover(n)
      }
      if (t.pendingGaps && t.pendingGaps === n.pendingGaps && t.confirmed !== n.confirmed) {
        n = {
          ...n,
          pendingGaps: t.pendingGaps.filter(
            (g) => !n.confirmed?.some((f) => f.question === g.problem && f.answer.trim()),
          ),
        }
      }
      if (t.pendingGaps && n.pendingGaps === t.pendingGaps && (t.body !== n.body || t.subject !== n.subject)) {
        n = {
          ...n,
          pendingGaps: n.pendingGaps?.filter((g) => n.body.includes(g.quote) || n.subject.includes(g.quote)),
        }
      }
      if (edited && n.error && n.retry && t.versions.length) n = { ...n, error: undefined, retry: undefined }
      if (
        (edited ||
          n.review !== t.review ||
          n.finalized?.active ||
          n.preserveLanguage !== t.preserveLanguage ||
          n.lang !== t.lang ||
          n.complexity !== t.complexity ||
          n.order !== t.order ||
          n.style !== t.style) &&
        n.proposal === t.proposal
      )
        n = { ...n, proposal: undefined }
      if (n.finalized?.active) n = { ...n, error: undefined, retry: undefined }
      update({ tasks: [{ ...n, updatedAt: Date.now() }, ...state.current.tasks.filter((a) => a.id !== id)] })
    },
  }
  return (
    <Ctx.Provider value={value}>
      {error && (
        <div role="alert" className="absolute left-2 top-2 z-50 bg-red-50 p-3 text-red-700">
          {error} <button onClick={flush}>重试保存</button>
        </div>
      )}
      {children}
    </Ctx.Provider>
  )
}
