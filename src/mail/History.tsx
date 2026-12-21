import { checklist } from './context'
import { useState } from 'react'
import { Search, Trash2, X } from 'lucide-react'
import { useStore } from './store'
import { Btn, IconBtn, timeLabel } from './ui'

export default function History() {
  const { panel, setPanel, tasks, setView, removeTask, clearTasks, view } = useStore()
  const [q, setQ] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  if (panel !== 'history') return null
  const list = tasks.filter((t) =>
    `${t.subject} ${t.request} ${t.body} ${t.material} ${t.context} ${t.draft}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  )
  const today = new Date().toDateString()
  const groups = [
    { title: '今天', items: list.filter((t) => new Date(t.updatedAt).toDateString() === today) },
    { title: '更早', items: list.filter((t) => new Date(t.updatedAt).toDateString() !== today) },
  ]
  return (
    <>
      <div className="absolute inset-0 z-20" onClick={() => setPanel(null)} />
      <div className="slide absolute bottom-0 right-0 top-0 z-30 flex w-[384px] flex-col border-l border-[var(--line)] bg-white shadow-[-12px_0_32px_-16px_rgba(20,24,40,0.15)]">
        <div className="flex h-11 items-center px-4">
          <span className="text-[14px] font-medium">历史</span>
          <span className="ml-2 text-[11px] text-[var(--ink-4)]">本地保存</span>
          <span className="ml-auto" />
          <IconBtn title="关闭" onClick={() => setPanel(null)}>
            <X className="size-4" />
          </IconBtn>
        </div>
        <div className="px-4 pb-2">
          <div className="flex h-8 items-center gap-2 rounded-lg bg-[var(--wash)] px-2.5">
            <Search className="size-3.5 text-[var(--ink-3)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索主题或内容"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--ink-4)]"
            />
          </div>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {list.length === 0 && (
            <div className="pt-16 text-center text-[13px] text-[var(--ink-4)]">
              {q ? '没有匹配的邮件' : '还没有邮件任务'}
            </div>
          )}
          {groups.map(
            (g) =>
              g.items.length > 0 && (
                <div key={g.title} className="mt-2">
                  <div className="px-2.5 pb-1 text-[11px] font-medium text-[var(--ink-3)]">{g.title}</div>
                  {g.items.map((t) => {
                    const last = t.versions[t.versions.length - 1]
                    const active = view.name === 'task' && view.id === t.id
                    const status = t.finalized?.active
                      ? `已定稿 v${t.finalized.versionId}`
                      : t.review?.status === 'error'
                        ? '审核未完成'
                        : t.review?.outdated
                          ? '旧稿已审'
                          : t.review?.status === 'done' && t.kind === 'review'
                            ? `审核 · ${checklist(t, false).total} 项`
                            : last
                              ? `草稿 v${last.id}`
                              : '进行中'
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setView({ name: 'task', id: t.id })
                          setPanel(null)
                        }}
                        className={`group flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 ${active ? 'bg-black/[0.05]' : 'hover:bg-[var(--wash)]'}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px]">
                            {t.subject || t.request.slice(0, 28) || '未命名邮件'}
                          </div>
                          <div className="mt-0.5 text-[12px] tabular-nums text-[var(--ink-3)]">
                            {t.kind === 'write' ? '撰写' : '审核'} ·{' '}
                            <span className={t.finalized?.active ? 'text-[var(--green)]' : ''}>{status}</span> ·{' '}
                            {timeLabel(t.updatedAt)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            removeTask(t.id)
                            if (active) setView({ name: 'home' })
                          }}
                          className="invisible rounded p-1 text-[var(--ink-3)] hover:bg-black/5 hover:text-[var(--red)] group-hover:visible"
                          aria-label="删除"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              ),
          )}
        </div>
        {tasks.length > 0 && (
          <div className="flex items-center border-t border-[var(--line)] px-4 py-2">
            <Btn
              size="sm"
              variant="danger"
              className="ml-auto"
              onClick={() => {
                if (!confirmClear) return setConfirmClear(true)
                clearTasks()
                setConfirmClear(false)
                setView({ name: 'home' })
              }}
            >
              {confirmClear ? '确认清空？' : '清空'}
            </Btn>
          </div>
        )}
      </div>
    </>
  )
}
