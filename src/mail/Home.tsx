import { useState } from 'react'
import { ArrowUp, X } from 'lucide-react'
import { useStore, type HomePreset } from './store'
import { useEngine } from './engine'
import { AutoText, Btn, cx, Menu, timeLabel } from './ui'
import { COMPLEXITY_OPTS, LANG_OPTS, OPT_LABEL, styleOpts } from './options'
import { BLOCK_META, deriveFromBlocks, newBlock, REVIEW_KINDS, REVIEW_STANCE_LABEL, WRITE_KINDS } from './blocks'
import { SAMPLE_ACME, SAMPLE_NOTES, SAMPLE_NOTES_REQUEST, SAMPLE_REVIEW, SAMPLE_REVIEW_SUBJECT } from './data'
import type { Block, BlockKind, Lang } from './types'

export const blockLabel = (k: BlockKind, mode: 'write' | 'review') =>
  mode === 'review' && k === 'stance' ? REVIEW_STANCE_LABEL : BLOCK_META[k].label

export default function Home({ preset }: { preset?: HomePreset }) {
  const { styles, settings, tasks, setView } = useStore()
  const { start } = useEngine()
  const [complexity, setComplexity] = useState<'自动' | '简单' | '复杂'>('自动')
  const [mode, setMode] = useState<'write' | 'review'>(preset?.mode ?? 'write')
  const [writeMode, setWriteMode] = useState<'direct' | 'align'>('direct')
  const [text, setText] = useState(preset?.request ?? '')
  const [blocks, setBlocks] = useState<Block[]>(() => {
    const b: Block[] = []
    if (preset?.material) b.push(newBlock('notes', preset.material))
    if (preset?.subject) b.push(newBlock('subject', preset.subject))
    return b
  })
  const [langOverride, setLang] = useState<Lang>()
  const lang = langOverride ?? settings.lang
  const [styleOverride, setStyle] = useState(preset?.style)
  const style = styleOverride ?? settings.style
  const [focusId, setFocusId] = useState<string | null>(null)

  const kinds = mode === 'write' ? WRITE_KINDS : REVIEW_KINDS
  const shown = blocks.filter((b) => kinds.includes(b.kind))
  const canSend = text.trim().length > 0 || (mode === 'write' && shown.some((b) => b.text.trim()))

  const add = (k: BlockKind) => {
    const b = newBlock(k)
    setBlocks((bs) => [...bs, b])
    setFocusId(b.id)
  }

  const send = () => {
    if (!canSend) return
    const d = deriveFromBlocks(shown)
    start({
      kind: mode,
      ...(mode === 'write' ? { mode: writeMode === 'align' ? ('align' as const) : ('direct' as const) } : {}),
      complexity: mode === 'write' ? complexity : '自动',
      request: text,
      material: mode === 'review' ? '' : d.material,
      draft: d.draft,
      subject: d.subject,
      context:
        mode === 'review'
          ? d.context
          : shown
              .filter((b) => b.kind === 'stance')
              .map((b) => b.text)
              .join('\n\n'),
      lang,
      style,
      blocks: shown.filter((b) => b.text.trim()),
    })
  }

  const [example, setExample] = useState<{ text: string; blocks: Block[] } | null>(null)
  type Action = 'clear' | 'notes' | 'acme' | 'review'
  const [pending, setPending] = useState<Action | null>(null)
  const edited = !example || example.text !== text || JSON.stringify(example.blocks) !== JSON.stringify(blocks)
  const choose = (action: Action) => {
    if (edited && (text.trim() || blocks.some((b) => b.text.trim()))) setPending(action)
    else apply(action)
  }
  const apply = (k: Action) => {
    setPending(null)
    setFocusId(null)
    if (k === 'clear') {
      setExample(null)
      setText('')
      setBlocks([])
      setFocusId(null)
      setLang(undefined)
      setStyle(undefined)
      setComplexity('自动')
      setWriteMode('direct')
      return
    }
    const useExample = (text: string, blocks: Block[]) => {
      setExample({ text, blocks })
      setText(text)
      setBlocks(blocks)
    }
    setLang(undefined)
    if (k === 'notes') {
      setMode('write')
      useExample(SAMPLE_NOTES_REQUEST, [newBlock('notes', SAMPLE_NOTES)])
      setLang('中文')
    } else if (k === 'acme') {
      setMode('write')
      useExample(SAMPLE_ACME, [newBlock('audience', 'ContactA，ExampleVendor 的销售经理，合作过两次，回复一向比较慢')])
      setLang('English')
    } else {
      setMode('review')
      useExample(SAMPLE_REVIEW, [newBlock('subject', SAMPLE_REVIEW_SUBJECT)])
    }
  }

  const submit = (
    <>
      {' '}
      <span className="ml-auto mr-2 hidden text-[11px] text-[var(--ink-4)] sm:block">⌘↵</span>
      <button
        onClick={send}
        disabled={!canSend}
        className="grid size-8 place-items-center rounded-full bg-[var(--accent)] text-white transition-opacity disabled:opacity-30"
        aria-label={mode === 'write' ? '开始撰写' : '开始审核'}
      >
        <ArrowUp className="size-4" />
      </button>
    </>
  )
  const recent = tasks.slice(0, 1)
  const addable = kinds.filter((k) => !(BLOCK_META[k].single && shown.some((b) => b.kind === k)))

  return (
    <div className="thin-scroll h-full overflow-y-auto overscroll-contain">
      <div className="mx-auto flex min-h-full max-w-[780px] flex-col px-5 py-3">
        <div className="my-auto">
          <h1 className="rise text-center text-[24px] font-semibold tracking-tight">
            Quick to draft. Certain to send
          </h1>

          <div className="rise mt-4" style={{ animationDelay: '50ms' }}>
            <div className="mb-2.5 flex items-center gap-1 px-0.5">
              {(
                [
                  ['write', '撰写'],
                  ['review', '审核'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setMode(k)}
                  className={cx(
                    'h-7 rounded-lg px-2.5 text-[13px] transition-colors',
                    mode === k
                      ? 'bg-[var(--wash)] font-medium text-[var(--ink)]'
                      : 'text-[var(--ink-3)] hover:text-[var(--ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
              {(!!text ||
                !!blocks.length ||
                langOverride ||
                styleOverride ||
                complexity !== '自动' ||
                writeMode !== 'direct') && (
                <button className="ml-auto text-xs text-[var(--accent-ink)]" onClick={() => choose('clear')}>
                  {example ? '清空示例' : '清空内容和选项'}
                </button>
              )}
            </div>

            {mode === 'write' && (
              <div className="rise mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-0.5">
                <div role="group" aria-label="撰写方式" className="flex rounded-lg bg-[var(--wash)] p-0.5">
                  {(
                    [
                      ['direct', '直接起草'],
                      ['align', '先对齐再写'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWriteMode(k)}
                      aria-pressed={writeMode === k}
                      className={cx(
                        'h-6 rounded-md px-2.5 text-[12px] transition-colors',
                        writeMode === k
                          ? 'bg-white font-medium text-[var(--ink)] shadow-sm'
                          : 'text-[var(--ink-3)] hover:text-[var(--ink)]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-[12px] leading-5 text-[var(--ink-3)]">
                  {writeMode === 'align'
                    ? '发送后先进入问答（每轮 ≤3 题，选项可带默认），确认理解后再点生成。'
                    : '重要邮件（谈延期、请求拍板、写给客户或上级）可先对齐意图再动笔。'}
                </span>
              </div>
            )}

            <div className="rounded-[20px] border border-[var(--line)] bg-white shadow-[0_8px_30px_-12px_rgba(20,30,60,0.12)] transition-shadow focus-within:shadow-[0_10px_36px_-12px_rgba(40,60,160,0.2)]">
              <div className="px-5 pt-4 pb-1">
                <AutoText
                  value={text}
                  onChange={setText}
                  minRows={3}
                  placeholder={
                    mode === 'write' ? '描述你想写的邮件，可直接贴入要求或草稿' : '粘贴待审核的邮件正文'
                  }
                  className={cx(
                    'thin-scroll text-[15px] leading-7 !overflow-y-auto overscroll-contain',
                    shown.length
                      ? 'max-h-[clamp(84px,18dvh,180px)]'
                      : 'max-h-[clamp(84px,calc(100dvh-390px),336px)]',
                  )}
                />
              </div>
              <div
                className="thin-scroll max-h-[clamp(80px,calc(65vh-258px),36vh)] overflow-y-auto overscroll-contain px-5"
                data-materials
              >
                {shown.map((b) => {
                  const M = BLOCK_META[b.kind]
                  const same = shown.filter((x) => x.kind === b.kind)
                  const idx = same.length > 1 ? ` ${same.indexOf(b) + 1}` : ''
                  return (
                    <div key={b.id} className="pop mb-2.5 mt-2 rounded-xl bg-[var(--wash)] px-3.5 py-2.5">
                      <div className="mb-1 flex items-center text-[11px] font-medium text-[var(--ink-3)]">
                        {blockLabel(b.kind, mode)}
                        {idx}
                        <button
                          onClick={() => setBlocks((bs) => bs.filter((x) => x.id !== b.id))}
                          className="ml-auto rounded p-0.5 hover:bg-black/5"
                          aria-label={`移除${M.label}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      <AutoTextFocus
                        autoFocus={focusId === b.id}
                        onFocused={() => setFocusId(null)}
                        value={b.text}
                        onChange={(v) => setBlocks((bs) => bs.map((x) => (x.id === b.id ? { ...x, text: v } : x)))}
                        placeholder={mode === 'review' && b.kind === 'stance' ? '补充事实、前提或背景' : M.ph}
                      />
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 px-4 pb-2 pt-1.5">
                {addable.map((k) => {
                  const M = BLOCK_META[k]
                  return (
                    <button
                      key={k}
                      onClick={() => add(k)}
                      title={M.hint}
                      className="h-6 rounded-full border border-transparent bg-[var(--wash)] px-2 text-[12px] text-[var(--ink-2)] transition-colors hover:border-[#d5dae3] hover:bg-[#eff1f6] hover:text-[var(--ink)]"
                    >
                      + {blockLabel(k, mode)}
                    </button>
                  )
                })}
                {mode === 'review' && submit}
              </div>

              {mode === 'write' && (
                <div className="flex flex-wrap items-center gap-1 px-3.5 pb-2.5 pt-1.5">
                  <Menu
                    label={OPT_LABEL.lang.label}
                    heading={OPT_LABEL.lang.heading}
                    value={lang}
                    options={LANG_OPTS}
                    onChange={setLang}
                  />
                  <Menu
                    label={OPT_LABEL.style.label}
                    heading={OPT_LABEL.style.heading}
                    value={style}
                    options={styleOpts(styles)}
                    onChange={setStyle}
                    footer={
                      <button
                        onClick={() => setView({ name: 'style' })}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] text-[var(--accent-ink)] hover:bg-[var(--wash)]"
                      >
                        管理风格…
                      </button>
                    }
                  />
                  <Menu
                    label="复杂程度"
                    heading="邮件复杂程度"
                    value={complexity}
                    options={COMPLEXITY_OPTS}
                    onChange={setComplexity}
                  />
                  {submit}
                </div>
              )}
            </div>
            {!pending && <KeySubmit onSubmit={send} />}
            {pending && (
              <dialog
                aria-label="确认更换内容"
                className="m-auto w-[360px] max-w-[90vw] rounded-2xl bg-white p-6 text-[var(--ink)] shadow-xl backdrop:bg-black/20"
                ref={(el) => {
                  if (el && !el.open) el.showModal()
                }}
                onCancel={() => setPending(null)}
              >
                <h2 className="font-medium">
                  {pending === 'clear' ? '清空内容和选项？' : '使用示例替换当前输入？'}
                </h2>
                <p className="mt-2 text-[13px] text-[var(--ink-2)]">当前输入和补充材料将被清除。</p>
                <div className="mt-5 flex justify-end gap-2">
                  <Btn variant="outline" onClick={() => setPending(null)}>
                    取消
                  </Btn>
                  <Btn variant="primary" onClick={() => apply(pending)}>
                    {pending === 'clear' ? '确认清空' : '替换'}
                  </Btn>
                </div>
              </dialog>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-1.5 px-0.5 text-[12px]">
              <span className="text-[12px] text-[var(--ink-3)]">示例</span>
              {(
                [
                  ['notes', '会议纪要同步'],
                  ['acme', '英文催办'],
                  ['review', '审核英文回复'],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => choose(k)}
                  className="rounded-full px-2 py-0.5 text-[var(--ink-3)] transition-colors hover:bg-[var(--wash)] hover:text-[var(--ink)]"
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        {recent.length > 0 && (
          <div className="rise pt-3" style={{ animationDelay: '120ms' }}>
            <div className="mb-1.5 px-0.5 text-[11px] font-medium text-[var(--ink-4)]">最近</div>
            <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {recent.map((t) => {
                const last = t.versions[t.versions.length - 1]
                return (
                  <button
                    key={t.id}
                    onClick={() => setView({ name: 'task', id: t.id })}
                    className="group flex w-full items-center gap-3 px-0.5 py-2.5 text-left"
                  >
                    <span className="w-8 shrink-0 text-[12px] text-[var(--ink-4)]">
                      {t.kind === 'write' ? '撰写' : '审核'}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] group-hover:text-[var(--accent-ink)]">
                      {t.subject || t.request.slice(0, 30) || '未命名邮件'}
                    </span>
                    <span className="text-[12px] tabular-nums text-[var(--ink-3)]">
                      {t.finalized?.active
                        ? `已定稿 v${t.finalized.versionId}`
                        : last
                          ? `草稿 v${last.id}`
                          : '进行中'}
                    </span>
                    <span className="w-16 text-right text-[12px] tabular-nums text-[var(--ink-4)]">
                      {timeLabel(t.updatedAt)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function AutoTextFocus({
  autoFocus,
  onFocused,
  value,
  onChange,
  placeholder,
  className,
  minRows,
}: {
  autoFocus: boolean
  onFocused: () => void
  value: string
  onChange: (v: string) => void
  placeholder: string
  className?: string
  minRows?: number
}) {
  return (
    <span
      ref={(el) => {
        if (autoFocus && el) {
          el.querySelector('textarea')?.focus()
          onFocused()
        }
      }}
    >
      <AutoText
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        minRows={minRows}
        className={className ?? 'text-[13px] leading-6'}
      />
    </span>
  )
}

function KeySubmit({ onSubmit }: { onSubmit: () => void }) {
  return (
    <span
      ref={(el) => {
        if (!el) return
        const h = (e: KeyboardEvent) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') onSubmit()
        }
        window.addEventListener('keydown', h)
        return () => window.removeEventListener('keydown', h)
      }}
      hidden
    />
  )
}
