import { ChevronRight, Settings2 } from 'lucide-react'
import { useStore } from './store'
import { Btn, IconBtn } from './ui'
import type { Task } from './types'

export default function PluginHeader({ task }: { task?: Task }) {
  const { view, setView, panel, setPanel } = useStore()
  const title = task ? task.subject || (task.kind === 'review' ? '审核邮件' : '新邮件') : null
  return (
    <header className="flex h-[50px] shrink-0 items-center gap-2 border-b border-[var(--line)] pl-5 pr-4">
      <button
        onClick={() => setView({ name: 'home' })}
        className="flex items-center gap-2 text-[14px] font-semibold"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          strokeWidth={1.7}
          aria-hidden="true"
        >
          <path d="M2 5h20v14H2z M2 5l10 8 10-8" />
        </svg>
        邮件助手
      </button>
      {(title || view.name === 'style') && (
        <div className="flex min-w-0 items-center gap-1 text-[13px] text-[var(--ink-2)]">
          <ChevronRight className="size-3.5 shrink-0 text-[var(--ink-4)]" />
          <span className="truncate">{view.name === 'style' ? '风格' : title}</span>
        </div>
      )}
      <div className="ml-auto flex items-center gap-1">
        {view.name !== 'home' && (
          <Btn size="sm" onClick={() => setView({ name: 'home' })}>
            + 新邮件
          </Btn>
        )}
        <Btn
          size="sm"
          onClick={() => setView({ name: 'style' })}
          className={view.name === 'style' ? 'bg-black/[0.06] text-[var(--ink)]' : ''}
        >
          风格
        </Btn>
        <Btn
          size="sm"
          onClick={() => setPanel(panel === 'history' ? null : 'history')}
          className={panel === 'history' ? 'bg-black/[0.06] text-[var(--ink)]' : ''}
        >
          历史
        </Btn>
        <IconBtn title="设置" onClick={() => setPanel('settings')}>
          <Settings2 className="size-4" />
        </IconBtn>
      </div>
    </header>
  )
}
