import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Btn({
  children,
  onClick,
  variant = 'ghost',
  size = 'md',
  disabled,
  className,
  title,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'outline' | 'subtle' | 'danger'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
  title?: string
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[13px]',
        variant === 'primary' && 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]',
        variant === 'ghost' && 'text-[var(--ink-2)] hover:bg-black/[0.05] hover:text-[var(--ink)]',
        variant === 'outline' && 'border border-[var(--line)] bg-white text-[var(--ink)] hover:bg-[var(--wash)]',
        variant === 'subtle' && 'bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:bg-[#dfe5ff]',
        variant === 'danger' && 'text-[var(--red)] hover:bg-[var(--red-soft)]',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconBtn({
  children,
  onClick,
  title,
  active,
}: {
  children: ReactNode
  onClick?: () => void
  title: string
  active?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cx(
        'grid size-8 place-items-center rounded-lg text-[var(--ink-2)] transition-colors hover:bg-black/[0.05] hover:text-[var(--ink)]',
        active && 'bg-black/[0.06] text-[var(--ink)]',
      )}
    >
      {children}
    </button>
  )
}

export function Menu<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
  footer,
  heading,
  fallbackLabel,
  align = 'left',
  size = 'sm',
}: {
  fallbackLabel?: string
  heading?: string
  label?: string
  icon?: ReactNode
  value: T
  options: { value: T; label: string; desc?: string; group?: string }[]
  onChange: (v: T) => void
  footer?: ReactNode
  align?: 'left' | 'right'
  size?: 'sm' | 'md'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => ref.current && !e.composedPath().includes(ref.current) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const popup = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = popup.current,
      trigger = ref.current
    if (!open || !el || !trigger) return
    el.showPopover()
    function place() {
      const r = trigger!.getBoundingClientRect()
      const up = r.top > innerHeight - r.bottom && innerHeight - r.bottom < 280
      const width = Math.min(320, innerWidth - 20, Math.max(220, el!.scrollWidth))
      Object.assign(el!.style, {
        width: width + 'px',
        left: Math.max(8, Math.min(innerWidth - width - 8, align === 'right' ? r.right - width : r.left)) + 'px',
        maxHeight: Math.min(320, Math.max(80, (up ? r.top : innerHeight - r.bottom) - 14)) + 'px',
        top: up ? 'auto' : r.bottom + 4 + 'px',
        bottom: up ? innerHeight - r.top + 4 + 'px' : 'auto',
      })
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    place()
    const root = trigger.getRootNode()
    root.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    document.addEventListener('keydown', key)
    return () => {
      root.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('keydown', key)
      if (el.isConnected) el.hidePopover()
    }
  }, [open, align])
  const current = options.find((o) => o.value === value)
  let lastGroup: string | undefined
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cx(
          'inline-flex items-center gap-1 rounded-md text-[var(--ink)] transition-colors hover:bg-black/[0.05]',
          size === 'sm' ? 'h-6 px-1.5 text-[12px]' : 'h-7 px-2 text-[13px]',
          open && 'bg-black/[0.05]',
        )}
      >
        {icon}
        {label && <span className="text-[var(--ink-3)]">{label}</span>}
        <span className="max-w-[min(46vw,300px)] truncate font-medium">
          {current?.label ?? fallbackLabel ?? value}
        </span>
        <ChevronDown className={cx('text-[var(--ink-3)]', size === 'sm' ? 'size-3' : 'size-3.5')} />
      </button>
      {open && (
        <div
          ref={popup}
          popover="manual"
          className={cx(
            'fixed inset-auto m-0 overflow-y-auto break-words text-[var(--ink)] rounded-xl border border-[var(--line)] bg-white p-1 shadow-[0_12px_32px_-8px_rgba(20,24,40,0.18)]',
          )}
        >
          {heading && (
            <div className="max-w-[260px] px-2.5 pb-1.5 pt-1.5 text-[11px] leading-4 text-[var(--ink-3)]">
              {heading}
            </div>
          )}
          {options.map((o) => {
            const head = o.group && o.group !== lastGroup ? o.group : null
            lastGroup = o.group
            return (
              <div key={o.value}>
                {head && (
                  <div className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-[var(--ink-3)]">{head}</div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                  className={cx(
                    'flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--wash)]',
                    size === 'sm' ? 'text-[12px]' : 'text-[13px]',
                  )}
                >
                  <span className="flex-1">
                    <span className="block text-[var(--ink)]">{o.label}</span>
                    {o.desc && (
                      <span className="mt-0.5 block text-[11px] leading-4 text-[var(--ink-3)]">{o.desc}</span>
                    )}
                  </span>
                  {o.value === value && <Check className="mt-0.5 size-3.5 text-[var(--accent)]" />}
                </button>
              </div>
            )
          })}
          {footer && (
            <div className="mt-1 border-t border-[var(--line)] pt-1" onClick={() => setOpen(false)}>
              {footer}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function AutoText({
  label,
  value,
  onChange,
  className,
  placeholder,
  readOnly,
  minRows = 1,
  onSelect,
  textareaRef,
}: {
  label?: string
  value: string
  onChange?: (v: string) => void
  className?: string
  placeholder?: string
  readOnly?: boolean
  minRows?: number
  onSelect?: (s: number, e: number) => void
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>
}) {
  const local = useRef<HTMLTextAreaElement>(null)
  const ref = textareaRef ?? local
  // React 的合成 select 在 ShadowRoot 中可能把焦点定位到宿主容器。
  useEffect(() => {
    const el = ref.current
    if (!el || !onSelect) return
    const update = () => onSelect(el.selectionStart, el.selectionEnd)
    el.addEventListener('select', update)
    el.addEventListener('mouseup', update)
    el.addEventListener('keyup', update)
    return () => {
      el.removeEventListener('select', update)
      el.removeEventListener('mouseup', update)
      el.removeEventListener('keyup', update)
    }
  }, [ref, onSelect])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const resize = () => {
      el.style.height = 'auto'
      el.style.height = Math.max(el.offsetHeight, el.scrollHeight + el.offsetHeight - el.clientHeight) + 'px'
    }
    resize()
    let width = el.clientWidth
    const obs = new ResizeObserver(() => {
      if (width !== el.clientWidth) {
        width = el.clientWidth
        resize()
      }
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [value, ref, minRows])
  return (
    <textarea
      ref={ref}
      aria-label={label}
      rows={minRows}
      value={value}
      readOnly={readOnly}
      placeholder={placeholder}
      onChange={(e) => onChange?.(e.target.value)}
      onSelect={(e) => onSelect?.(e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
      className={cx(
        'block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-[var(--ink-4)]',
        className,
      )}
    />
  )
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cx(
        'relative h-5 w-9 shrink-0 rounded-full transition-colors',
        on ? 'bg-[var(--accent)]' : 'bg-[#d5d8de]',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 size-4 rounded-full bg-white shadow transition-all',
          on ? 'left-[18px]' : 'left-0.5',
        )}
      />
    </button>
  )
}

export const LEVEL = {
  high: { label: '高风险', dot: 'bg-[var(--red)]', text: 'text-[var(--red)]' },
  confirm: { label: '待确认', dot: 'bg-[var(--accent)]', text: 'text-[var(--accent-ink)]' },
  suggest: { label: '建议修改', dot: 'bg-[var(--amber)]', text: 'text-[var(--amber-ink)]' },
  optional: { label: '可选优化', dot: 'bg-[#a3a9b5]', text: 'text-[var(--ink-3)]' },
} as const

export function timeLabel(t: number) {
  const d = new Date(t)
  const now = new Date()
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (d.toDateString() === now.toDateString()) return hm
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent',
        className,
      )}
    />
  )
}
