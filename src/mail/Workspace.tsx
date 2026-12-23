import { FillChoice, needsInput } from './FillChoice'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, Copy, CornerDownLeft, X } from 'lucide-react'
import { useStore } from './store'
import { commitManual, isReviewStale, lastVersion, useEngine, versionById } from './engine'
import { AutoText, Btn, cx, Menu, timeLabel } from './ui'
import { COMPLEXITY_OPTS, LANG_OPTS, OPT_LABEL, ORDER_OPTS, styleOpts } from './options'
import { pendingChanges, snapshot, withBlocks } from './blocks'
import { checklist } from './context'
import { changeCount, diff } from './diff'
import DiffText from './DiffText'
import ReviewPanel from './ReviewPanel'
import ContextPanel from './ContextPanel'
import type { Task } from './types'

export default function Workspace({ task }: { task: Task }) {
  const { patchTask, styles, toast } = useStore()
  const { execute, runReview, answerClarify, acceptProposal } = useEngine()
  const [tab, setTab] = useState<'context' | 'review'>(task.kind === 'review' ? 'review' : 'context')
  const [compareId, setCompareId] = useState<number | null>(null)
  const [sel, setSel] = useState<[number, number]>([0, 0])
  const [instr, setInstr] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clarifyDraft, setClarifyDraft] = useState<Record<string, string>>({})
  const [showDiff, setShowDiff] = useState(true)
  const subjectRef = useRef<HTMLInputElement>(null)
  const [templates, setTemplates] = useState<Record<string, string>>({})
  const incomplete = task.clarify?.items.some(
    (q) => !q.answer && (!!templates[q.id] || needsInput(clarifyDraft[q.id] ?? '')),
  )
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  const patch = (fn: (t: Task) => Task) => patchTask(task.id, fn)
  const last = lastVersion(task)
  const locked = !!task.finalized?.active
  const dirty = !!last && (last.subject !== task.subject || last.body !== task.body)
  const stale = isReviewStale(task)
  const reviewing = task.review?.status === 'loading'
  useEffect(() => setSel([0, 0]), [task.body, task.proposal])
  const hasSel = sel[1] > sel[0]
  const ready = task.phase === 'ready' && !!last
  const regen = task.regenerating

  useEffect(() => {
    if (task.review?.status) setTab('review')
  }, [task.review?.status])

  useEffect(() => {
    if (task.proposal) setShowDiff(!task.proposal.whole)
  }, [task.proposal])

  const styleName = styles.find((s) => s.id === task.style)?.name ?? '标准'

  /* ---------- 动作 ---------- */

  const changes = pendingChanges(task)

  const setOption = (k: 'lang' | 'style' | 'order', v: string) => {
    patch((t) => {
      const gen = t.gen ?? snapshot(t)
      return k === 'lang'
        ? { ...t, gen, preserveLanguage: v === '沿用原稿', lang: v === '沿用原稿' ? t.lang : (v as Task['lang']) }
        : { ...t, gen, [k]: v }
    })
  }

  // 参数和材料可以一起调整，确认后由模型统一重新生成整封
  const regenerate = () => {
    setCompareId(null)
    void execute(
      task.id,
      task.kind === 'review'
        ? 'rewrite'
        : changes.some((c) => ['写作要求', '材料'].includes(c) || (c === '复杂程度' && task.complexity === '自动'))
          ? 'understand'
          : 'write',
    )
  }

  const revertChanges = () =>
    patch((t) => {
      const g = t.gen
      if (!g) return t
      if (t.kind === 'review')
        return { ...t, preserveLanguage: g.preserveLanguage, lang: g.lang, style: g.style, order: g.order }
      const nt = withBlocks(
        { ...t, complexity: g.complexity, lang: g.lang, style: g.style, order: g.order, request: g.request },
        g.blocks,
      )
      return {
        ...nt,
        userPurpose: g.userPurpose,
        comm: g.comm,
        clarify: g.answers ? { items: g.answers } : undefined,
        understanding: nt.understanding && { ...nt.understanding, purpose: g.purpose },
      }
    })

  const submitInstr = () => {
    if (!hasSel && !instr.trim()) return toast('请填写整封重写要求或选择原文')
    if (locked || compareId !== null) return toast('请先退出对比')
    if (task.runId) return toast('请等待当前处理完成')
    void execute(task.id, hasSel ? 'local' : 'rewrite', instr, hasSel ? sel : undefined)
    setInstr('')
    setSel([0, 0])
  }

  const accept = () => {
    setCompareId(null)
    acceptProposal(task.id)
  }

  const rollback = (id: number) => {
    if (task.runId || task.proposal) return toast('请先完成当前操作')
    const v = versionById(task, id)
    if (!v) return
    patch((t0) => {
      const t = commitManual(t0)
      const nid = lastVersion(t).id + 1
      return {
        ...t,
        subject: v.subject,
        body: v.body,
        reason: undefined,
        versions: [
          ...t.versions,
          { id: nid, subject: v.subject, body: v.body, source: `回退到 v${id}`, time: Date.now() },
        ],
      }
    })
    setCompareId(null)
    toast(`已回退到 v${id} 的内容，原有版本都保留着`)
  }

  const finalize = () => {
    patch((t0) => {
      const t = commitManual(t0)
      return { ...t, finalized: { versionId: lastVersion(t).id, time: Date.now(), active: true } }
    })
    setConfirmOpen(false)
  }

  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      const copied = document.execCommand('copy')
      ta.remove()
      if (!copied) return toast('无法访问剪贴板，请手动复制')
    }
    toast(msg)
  }

  const findings = checklist(task, stale)
  const reviewState = stale
    ? '上次审核基于旧稿'
    : reviewing
      ? '审核仍在进行，定稿将停止审核'
      : task.review?.status === 'error'
        ? '审核未完成'
        : !task.review
          ? '当前版本未审核'
          : ''
  /* ---------- 渲染 ---------- */

  const compareV = compareId ? versionById(task, compareId) : undefined
  const proposalCount = task.proposal
    ? changeCount(diff(task.body, task.proposal.body)) + (task.proposal.subject !== task.subject ? 1 : 0)
    : 0
  const versionLabel = !last ? '' : dirty ? `v${last.id} + 手动修改` : `v${last.id} · ${last.source}`

  return (
    <div className="flex h-full">
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-11 flex-wrap shrink-0 items-center gap-1 border-b border-[var(--line)] px-4">
          <Menu
            label={OPT_LABEL.lang.label}
            heading={OPT_LABEL.lang.heading}
            value={task.preserveLanguage ? '沿用原稿' : task.lang}
            options={task.kind === 'review' ? [{ value: '沿用原稿', label: '沿用原稿' }, ...LANG_OPTS] : LANG_OPTS}
            onChange={(v) => setOption('lang', v)}
          />
          <Menu
            label={OPT_LABEL.style.label}
            heading={OPT_LABEL.style.heading}
            value={task.style}
            options={
              task.kind === 'review'
                ? [{ value: 'original', label: '沿用原稿' }, ...styleOpts(styles)]
                : styleOpts(styles)
            }
            onChange={(v) => setOption('style', v)}
          />
          <Menu
            label={OPT_LABEL.order.label}
            heading={OPT_LABEL.order.heading}
            value={task.order}
            options={ORDER_OPTS}
            onChange={(v) => setOption('order', v)}
          />
          {task.kind === 'write' && (
            <Menu
              label="复杂程度"
              value={task.complexity ?? '自动'}
              options={COMPLEXITY_OPTS}
              onChange={(v) => patch((t) => ({ ...t, complexity: v }))}
              heading={
                task.understanding?.complexity ? '模型推荐 · ' + task.understanding.complexity : '邮件复杂程度'
              }
            />
          )}
          <div className="ml-auto">
            {task.versions.length > 0 && (
              <VersionMenu task={task} label={versionLabel} onCompare={setCompareId} compareId={compareId} />
            )}
          </div>
        </div>

        {ready && changes.length > 0 && !task.proposal && !regen && (
          <div className="pop flex shrink-0 items-center gap-2 border-b border-[#e4e9fc] bg-[#f6f8ff] px-5 py-2 text-[12px]">
            <span>
              已调整<b className="font-medium">{changes.join('、')}</b>
            </span>
            <span className="ml-auto" />
            <Btn size="sm" onClick={revertChanges}>
              还原
            </Btn>
            {locked ? (
              <span className="text-[12px] text-[var(--ink-3)]">已定稿，先「继续编辑」</span>
            ) : (
              <Btn size="sm" variant="primary" onClick={regenerate}>
                重新生成
              </Btn>
            )}
          </div>
        )}

        <div
          className="thin-scroll min-h-0 flex-1 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && ready && !locked && !compareV && (!task.proposal || !showDiff))
              bodyRef.current?.focus()
          }}
        >
          <div className="mx-auto max-w-[760px] px-8 pb-20 pt-7">
            {!last && !task.error && task.phase === 'ready' && (
              <Btn onClick={() => execute(task.id, 'understand')}>重新生成</Btn>
            )}
            {task.error && (
              <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm">
                {task.error}{' '}
                <Btn
                  onClick={() =>
                    execute(
                      task.id,
                      task.retry?.action || 'understand',
                      task.retry?.instruction,
                      task.retry?.range,
                    )
                  }
                >
                  重试
                </Btn>
              </div>
            )}
            {ready && (task.reason || task.gen?.exampleIds) && (
              <details className="text-xs text-[var(--ink-3)]">
                <summary>措辞说明</summary>
                {task.reason}
                {task.gen && task.gen.exampleIds && (
                  <div className="mt-1">
                    {task.gen.exampleIds.length
                      ? `本次引用风格示例 ${task.gen.exampleIds.length} 个`
                      : '未引用风格示例'}
                  </div>
                )}
              </details>
            )}
            {ready &&
              (regen ? (
                <div className="mb-4 flex h-5 items-center gap-2 text-[12px] text-[var(--accent-ink)]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[var(--accent)]" />
                  正在重新理解并生成…
                </div>
              ) : (
                <StatusLine
                  task={task}
                  stale={stale}
                  dirty={dirty}
                  locked={locked}
                  onReview={() => runReview(task.id)}
                />
              ))}

            {(task.phase === 'understanding' || task.phase === 'generating') && (
              <div className="rise mt-2">
                <div className="mb-6 flex items-center gap-2 text-[13px] text-[var(--ink-3)]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[var(--accent)]" />
                  {task.phase === 'understanding' ? '正在理解材料…' : `正在撰写 · ${task.lang} · ${styleName}`}
                </div>
                <div className="skeleton h-5 w-2/3" />
                <div className="mt-6 space-y-3">
                  {[92, 100, 84, 96, 60].map((w, i) => (
                    <div key={i} className="skeleton h-3.5" style={{ width: `${w}%` }} />
                  ))}
                </div>
              </div>
            )}

            {task.align && !task.versions.length && (
              <AlignPanel key={task.align.turns.length} task={task} />
            )}

            {task.phase === 'clarify' && task.clarify && !task.align && (
              <div className="rise mt-2">
                <div className="text-[11px] font-medium text-[var(--ink-3)]">补充关键信息</div>
                <div className="mt-5 space-y-6">
                  {task.clarify.items
                    .filter((i) => !i.answer)
                    .map((item) => {
                      const val = clarifyDraft[item.id] ?? ''
                      return (
                        <div key={item.id}>
                          <div className="text-[15px] font-medium leading-7">{item.q}</div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {item.options.map((o) => {
                              const active = val === o || templates[item.id] === o
                              return (
                                <button
                                  key={o}
                                  onClick={() => {
                                    setTemplates((d) => ({ ...d, [item.id]: needsInput(o) && !active ? o : '' }))
                                    setClarifyDraft((d) => ({ ...d, [item.id]: active || needsInput(o) ? '' : o }))
                                  }}
                                  className={cx(
                                    'min-h-7 rounded-lg border px-2.5 text-[12px] transition-colors',
                                    active
                                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                      : 'border-[var(--line)] hover:border-[#cfd5e0] hover:bg-[var(--wash)]',
                                  )}
                                >
                                  {o}
                                </button>
                              )
                            })}
                          </div>
                          {templates[item.id] ? (
                            <FillChoice
                              key={templates[item.id]}
                              label={templates[item.id]}
                              onCancel={() => setTemplates((d) => ({ ...d, [item.id]: '' }))}
                              onConfirm={(v) => {
                                setTemplates((d) => ({ ...d, [item.id]: '' }))
                                setClarifyDraft((d) => ({ ...d, [item.id]: v }))
                              }}
                            />
                          ) : (
                            <input
                              value={item.options.includes(val) ? '' : val}
                              onChange={(e) => setClarifyDraft((d) => ({ ...d, [item.id]: e.target.value }))}
                              onKeyDown={(e) =>
                                e.key === 'Enter' &&
                                !e.nativeEvent.isComposing &&
                                !incomplete &&
                                answerClarify(task.id, clarifyDraft)
                              }
                              placeholder="或直接输入…"
                              className="mt-2.5 h-8 w-full rounded-lg bg-[var(--wash)] px-3 text-[13px] outline-none placeholder:text-[var(--ink-4)]"
                            />
                          )}
                        </div>
                      )
                    })}
                </div>
                <div className="mt-7 flex items-center gap-2 border-t border-[var(--line)] pt-4">
                  <Btn onClick={() => answerClarify(task.id, {})}>跳过，先出草稿</Btn>
                  <Btn
                    variant="primary"
                    className="ml-auto"
                    disabled={incomplete}
                    onClick={() => answerClarify(task.id, clarifyDraft)}
                  >
                    生成草稿
                  </Btn>
                </div>
              </div>
            )}

            {ready && (
              <article
                className={cx('rise transition-opacity', regen && 'pointer-events-none animate-pulse opacity-40')}
              >
                {compareV ? (
                  <>
                    <div className="mb-4 flex items-center gap-2 rounded-xl bg-[var(--wash)] px-3.5 py-2 text-[13px]">
                      对比 <b className="font-medium">v{compareV.id}</b> → 当前
                      <span className="ml-auto flex gap-1">
                        <Btn size="sm" variant="outline" onClick={() => rollback(compareV.id)} disabled={locked}>
                          回退到 v{compareV.id}
                        </Btn>
                        <Btn size="sm" onClick={() => setCompareId(null)}>
                          退出对比
                        </Btn>
                      </span>
                    </div>
                    <SubjectRow>
                      <DiffText a={compareV.subject} b={task.subject} />
                    </SubjectRow>
                    <DiffText a={compareV.body} b={task.body} className="mt-5 text-[15px] leading-[1.85]" />
                  </>
                ) : task.proposal ? (
                  showDiff ? (
                    <>
                      <SubjectRow>
                        <DiffText a={task.subject} b={task.proposal.subject} />
                      </SubjectRow>
                      <DiffText a={task.body} b={task.proposal.body} className="mt-5 text-[15px] leading-[1.85]" />
                    </>
                  ) : (
                    <>
                      <SubjectRow>
                        <input
                          readOnly={!!task.proposal.authorization}
                          value={task.proposal.subject}
                          onChange={(e) =>
                            patch((t) =>
                              t.proposal ? { ...t, proposal: { ...t.proposal, subject: e.target.value } } : t,
                            )
                          }
                          placeholder="主题"
                          className="w-full bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-[var(--ink-4)]"
                        />
                      </SubjectRow>
                      <AutoText
                        textareaRef={bodyRef}
                        minRows={12}
                        readOnly={!!task.proposal.authorization}
                        value={task.proposal.body}
                        onChange={(v) =>
                          patch((t) => (t.proposal ? { ...t, proposal: { ...t.proposal, body: v } } : t))
                        }
                        className="mt-5 text-[15px] leading-[1.85]"
                      />
                    </>
                  )
                ) : (
                  <>
                    <SubjectRow
                      action={
                        locked && (
                          <button
                            onClick={() => copy(task.subject, '主题已复制')}
                            className="rounded p-1 text-[var(--ink-3)] hover:bg-black/5 hover:text-[var(--ink)]"
                            title="复制主题"
                          >
                            <Copy className="size-3.5" />
                          </button>
                        )
                      }
                    >
                      <input
                        ref={subjectRef}
                        value={task.subject}
                        readOnly={locked}
                        onChange={(e) => patch((t) => ({ ...t, subject: e.target.value, reason: undefined }))}
                        placeholder={task.kind === 'review' ? '无主题（可选）' : '主题'}
                        className="w-full bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-[var(--ink-4)]"
                      />
                    </SubjectRow>
                    <AutoText
                      textareaRef={bodyRef}
                      minRows={12}
                      value={task.body}
                      readOnly={locked}
                      onChange={(v) => patch((t) => ({ ...t, body: v, reason: undefined }))}
                      onSelect={(s, e) => setSel([s, e])}
                      className={cx('mt-5 text-[15px] leading-[1.85]', locked && 'cursor-default')}
                    />
                  </>
                )}
              </article>
            )}
          </div>
        </div>

        {ready && (
          <div
            className={cx(
              'shrink-0 border-t border-[var(--line)] bg-white/95 px-8 py-3 backdrop-blur transition-opacity',
              regen && 'pointer-events-none opacity-50',
            )}
          >
            <div className="mx-auto flex max-w-[760px] items-center gap-2">
              {task.proposal ? (
                <>
                  <div className="min-w-0 flex-1 text-[13px]">
                    <span className="font-medium">{task.proposal.source}</span>
                    <span className="text-[var(--ink-3)]">
                      {' '}
                      · {proposalCount} 处改动{task.proposal.note ? ` · ${task.proposal.note}` : ''}
                    </span>
                  </div>
                  <Btn size="sm" onClick={() => setShowDiff(!showDiff)}>
                    {showDiff ? (task.proposal.authorization ? '查看新稿' : '编辑新稿') : '查看改动'}
                  </Btn>
                  <Btn variant="outline" onClick={() => patch((t) => ({ ...t, proposal: undefined }))}>
                    保留原稿
                  </Btn>
                  <Btn variant="primary" onClick={accept}>
                    应用
                  </Btn>
                </>
              ) : locked ? (
                <>
                  <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
                    <span className="size-2 rounded-full bg-[var(--green)]" />
                    <span>
                      已定稿 <b className="font-medium">v{task.finalized!.versionId}</b>
                      <span className="text-[var(--ink-3)]"> · 内容已锁定</span>
                    </span>
                  </div>
                  <Btn
                    variant="outline"
                    onClick={() =>
                      patch((t) => ({ ...t, finalized: t.finalized && { ...t.finalized, active: false } }))
                    }
                  >
                    继续编辑
                  </Btn>
                  <Btn
                    variant="primary"
                    onClick={() => copy(task.body, `正文已复制（v${task.finalized!.versionId}）`)}
                  >
                    复制正文
                  </Btn>
                </>
              ) : (
                <>
                  <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] pl-2 pr-1 focus-within:border-[#c9d2fb]">
                    {hasSel ? (
                      <span className="flex max-w-[40%] shrink-0 items-center gap-1 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--accent-ink)]">
                        <span className="truncate">选中 {sel[1] - sel[0]} 字</span>
                        <button onClick={() => setSel([0, 0])} aria-label="取消选区">
                          <X className="size-3" />
                        </button>
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-md bg-[var(--wash)] px-1.5 py-0.5 text-[11px] text-[var(--ink-3)]">
                        整封重写
                      </span>
                    )}
                    <input
                      value={instr}
                      onChange={(e) => setInstr(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submitInstr()}
                      placeholder={hasSel ? '这部分想怎么改？' : '输入修改要求，或选中正文局部改写'}
                      className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--ink-4)]"
                    />
                    <button
                      onClick={submitInstr}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--wash)] hover:text-[var(--ink)]"
                      aria-label={hasSel ? '提交修改' : '整封重写'}
                    >
                      {instr ? <ArrowUp className="size-4" /> : <CornerDownLeft className="size-4" />}
                    </button>
                  </div>
                  <Btn variant="outline" onClick={() => runReview(task.id)} disabled={reviewing || !!task.runId}>
                    审核
                  </Btn>
                  <Btn
                    variant="primary"
                    disabled={!task.body.trim() || !!compareV}
                    onClick={() =>
                      task.review?.status === 'done' && !stale && findings.total === 0
                        ? finalize()
                        : setConfirmOpen(true)
                    }
                  >
                    定稿
                  </Btn>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <aside className="flex w-[384px] shrink-0 flex-col border-l border-[var(--line)] bg-[#fbfbfc] xl:w-[400px]">
        <div className="flex min-h-11 flex-wrap shrink-0 items-center gap-1 border-b border-[var(--line)] px-3">
          {(task.kind === 'write'
            ? ([
                ['context', '理解'],
                ['review', '审核'],
              ] as const)
            : ([
                ['review', '审核'],
                ['context', '背景'],
              ] as const)
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cx(
                'relative h-11 px-2.5 text-[13px] transition-colors',
                tab === k ? 'font-medium text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]',
              )}
            >
              {l}
              {k === 'review' && !stale && findings.total > 0 && (
                <span aria-hidden="true" className="absolute right-0 top-1 text-[10px] text-[var(--amber-ink)]">
                  {findings.total}
                </span>
              )}
              {k === 'review' && stale && (
                <span className="absolute right-0.5 top-3 size-1.5 rounded-full bg-[var(--amber)]" />
              )}
              {tab === k && (
                <span className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-[var(--ink)]" />
              )}
            </button>
          ))}
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
          {tab === 'review' ? (
            <ReviewPanel
              task={task}
              stale={stale}
              locate={
                locked || compareV || task.proposal || !ready || regen
                  ? undefined
                  : ({ field, start, quote }) => {
                      const el = field === 'subject' ? subjectRef.current : bodyRef.current
                      if (!el) return
                      el.focus({ preventScroll: true })
                      el.setSelectionRange(start, start + quote.length)
                      if (el instanceof HTMLTextAreaElement) {
                        const scroller = el.closest('.thin-scroll.overflow-y-auto')
                        if (!scroller) return
                        const mirror = document.createElement('div')
                        const css = getComputedStyle(el)
                        Object.assign(mirror.style, {
                          position: 'absolute',
                          visibility: 'hidden',
                          pointerEvents: 'none',
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'break-word',
                          font: css.font,
                          lineHeight: css.lineHeight,
                          letterSpacing: css.letterSpacing,
                          width: el.clientWidth + 'px',
                        })
                        mirror.textContent = el.value.slice(0, start) + '\u200b'
                        el.after(mirror)
                        const offset = mirror.offsetHeight
                        mirror.remove()
                        scroller.scrollTop +=
                          el.getBoundingClientRect().top -
                          scroller.getBoundingClientRect().top +
                          offset -
                          scroller.clientHeight / 2
                      } else el.scrollIntoView({ block: 'nearest' })
                    }
              }
            />
          ) : (
            <ContextPanel task={task} />
          )}
        </div>
      </aside>

      {confirmOpen && last && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-black/20"
          onClick={() => setConfirmOpen(false)}
        >
          <div className="pop w-[420px] rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-[16px] font-semibold">定稿 v{dirty ? last.id + 1 : last.id}</div>
            <div className="mt-4 space-y-2">
              <div className="text-[13px] text-[var(--ink-2)]">{reviewState}</div>
              {!!findings.total && (
                <button
                  className="text-[13px] text-[var(--accent-ink)]"
                  onClick={() => {
                    setConfirmOpen(false)
                    setTab('review')
                  }}
                >
                  回看右侧 {findings.total} 项提醒
                </button>
              )}
            </div>
            <p className="mt-4 text-[12px] leading-5 text-[var(--ink-3)]">
              定稿后锁定当前版本，复制即该版本正文。
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Btn variant="outline" onClick={() => setConfirmOpen(false)}>
                返回
              </Btn>
              <Btn variant="primary" onClick={finalize}>
                确认定稿
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SubjectRow({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-[var(--line)] pb-3 text-[16px] transition-colors focus-within:border-[#c8cdd8]">
      <span className="shrink-0 text-[13px] text-[var(--ink-4)]">主题</span>
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  )
}

function StatusLine({
  task,
  stale,
  dirty,
  locked,
  onReview,
}: {
  task: Task
  stale: boolean
  dirty: boolean
  locked: boolean
  onReview: () => void
}) {
  const r = task.review
  const last = lastVersion(task)
  let node: React.ReactNode = null
  if (locked) node = null
  else if (r?.status === 'loading') node = <span className="text-[var(--ink-3)]">正在审核 v{r.versionId}…</span>
  else if (stale && r)
    node = (
      <span className="flex items-center gap-1.5 text-[var(--amber-ink)]">
        <span className="size-1.5 rounded-full bg-[var(--amber)]" />
        内容已修改，上次审核基于 v{r.versionId}
        <button onClick={onReview} className="font-medium underline decoration-dotted underline-offset-2">
          重新审核
        </button>
      </span>
    )
  else if (r?.status === 'error') node = <span className="text-[var(--red)]">审核未完成，可在右侧重试</span>
  else if (r?.status === 'done' && !dirty)
    node = (
      <span className="flex items-center gap-1.5 text-[var(--ink-2)]">
        <span
          className={cx(
            'size-1.5 rounded-full',
            checklist(task, false).total ? 'bg-[var(--amber)]' : 'bg-[var(--green)]',
          )}
        />
        v{last.id} 已审核
      </span>
    )
  if (!node) return <div className="h-5" />
  return <div className="mb-4 flex h-5 items-center text-[12px] tabular-nums">{node}</div>
}

function VersionMenu({
  task,
  label,
  onCompare,
  compareId,
}: {
  task: Task
  label: string
  onCompare: (id: number | null) => void
  compareId: number | null
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => ref.current && !e.composedPath().includes(ref.current) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const last = lastVersion(task)
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cx(
          'flex h-6 items-center gap-1 rounded-md px-2 text-[12px] tabular-nums hover:bg-black/[0.05]',
          open && 'bg-black/[0.05]',
        )}
      >
        {label}
        <ChevronDown className="size-3 text-[var(--ink-3)]" />
      </button>
      {open && (
        <div className="pop absolute right-0 top-full z-30 mt-1 max-h-[55vh] overflow-y-auto w-[300px] rounded-xl border border-[var(--line)] bg-white p-1 shadow-[0_12px_32px_-8px_rgba(20,24,40,0.18)]">
          <div className="px-2.5 pb-1 pt-1.5 text-[11px] text-[var(--ink-3)]">选择一个版本与当前对比</div>
          {[...task.versions].reverse().map((v) => (
            <button
              key={v.id}
              onClick={() => {
                onCompare(v.id === compareId ? null : v.id)
                setOpen(false)
              }}
              className={cx(
                'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--wash)]',
                v.id === compareId && 'bg-[var(--wash)]',
              )}
            >
              <span className="w-6 font-medium tabular-nums">v{v.id}</span>
              <span className="min-w-0 flex-1 truncate text-[var(--ink-2)]">{v.source}</span>
              {task.reviewedIds.includes(v.id) && (
                <span className="rounded bg-[var(--green-soft)] px-1.5 text-[11px] text-[var(--green)]">已审</span>
              )}
              {task.finalized?.versionId === v.id && (
                <span className="rounded bg-[var(--accent-soft)] px-1.5 text-[11px] text-[var(--accent-ink)]">
                  {task.finalized.active ? '定稿' : '曾定稿'}
                </span>
              )}
              {v.id === last.id && <span className="text-[11px] text-[var(--ink-4)]">最新</span>}
              <span className="w-10 text-right text-[11px] tabular-nums text-[var(--ink-4)]">
                {timeLabel(v.time).slice(-5)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function AlignPanel({ task }: { task: Task }) {
  const { sendAlign, sendAlignMessage, generateFromAlign } = useEngine()
  const align = task.align
  const [selections, setSelections] = useState<Record<number, string>>({})
  const [freeText, setFreeText] = useState('')
  if (!align) return null
  const busy = !!task.runId
  const lastIndex = align.turns.length - 1
  const lastTurn = align.turns[lastIndex]
  const lastQuestions = lastTurn?.role === 'assistant' ? lastTurn.questions : undefined
  const canSend = !busy && (!!freeText.trim() || Object.keys(selections).length > 0)
  const textFromSelections = () => {
    const lines = Object.entries(selections)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([i, label]) => `${Number(i) + 1}：${label}`)
    if (freeText.trim()) lines.push(freeText.trim())
    return lines.join('\n')
  }
  const textWithDefaults = () => {
    const lines = Object.entries(selections)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([i, label]) => `${Number(i) + 1}：${label}`)
    lines.push('其余按默认')
    if (freeText.trim()) lines.push(freeText.trim())
    return lines.join('\n')
  }
  const submit = (text: string) => {
    const v = text.trim()
    if (!v || busy) return
    setSelections({})
    setFreeText('')
    sendAlignMessage(task.id, v)
  }
  const brief = align.brief
  return (
    <div className="rise mt-2">
      <div className="space-y-4">
        {align.turns.map((turn, index) => {
          const isLast = index === lastIndex
          if (turn.role === 'user')
            return (
              <div key={index} className="flex justify-end">
                <div className="max-w-[80%] whitespace-pre-wrap rounded-xl bg-[var(--wash)] px-3.5 py-2.5 text-[13px] leading-6">
                  {turn.text}
                </div>
              </div>
            )
          return (
            <div key={index}>
              {turn.text && (
                <div className="whitespace-pre-wrap text-[14px] leading-[1.75]">{turn.text}</div>
              )}
              {turn.questions?.map((q, qi) => (
                <div key={qi} className="mt-3 rounded-xl border border-[var(--line)] bg-white p-3.5">
                  <div className="text-[13px] font-medium leading-6">{q.q}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {q.options.map((o, oi) => {
                      const interactive = isLast && !busy
                      const active = isLast && selections[qi] === o.label
                      return (
                        <button
                          key={`${o.label}-${oi}`}
                          type="button"
                          disabled={!interactive}
                          aria-pressed={active}
                          onClick={() => setSelections((s) => ({ ...s, [qi]: o.label }))}
                          className={cx(
                            'min-h-7 rounded-lg border px-2.5 text-[12px] transition-colors disabled:cursor-default',
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : 'border-[var(--line)] hover:border-[#cfd5e0] hover:bg-[var(--wash)]',
                          )}
                        >
                          {o.label}
                          {o.isDefault && (
                            <span className="ml-1.5 rounded bg-[var(--wash)] px-1 text-[11px] text-[var(--ink-3)]">
                              默认
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {brief && (align.state === 'ready' || align.state === 'generating') && (
        <div className="mt-5 rounded-xl border border-[var(--line)] bg-white p-4">
          <div className="text-[14px] font-medium">我对这封邮件的理解</div>
          <div className="mt-3 space-y-2 text-[13px] leading-6">
            <div>
              <span className="text-[var(--ink-3)]">目的：</span>
              {brief.purpose}
            </div>
            <div>
              <span className="text-[var(--ink-3)]">对方需要做的：</span>
              {brief.audienceAction}
            </div>
            <div>
              <span className="text-[var(--ink-3)]">写法思路：</span>
              {brief.approach}
            </div>
            {!!brief.facts.length && (
              <div>
                <div className="text-[var(--ink-3)]">已确认事实</div>
                <ul className="mt-1 space-y-1">
                  {brief.facts.map((fact, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[var(--ink-4)]" />
                      {fact}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!!brief.undecided.length && (
              <div>
                <div className="text-[var(--ink-3)]">尚未确定</div>
                <ul className="mt-1 space-y-1">
                  {brief.undecided.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[var(--ink-4)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Btn
            variant="primary"
            className="mt-3"
            disabled={busy || align.state === 'generating'}
            onClick={() => generateFromAlign(task.id)}
          >
            {align.state === 'generating' ? '正在生成…' : '生成邮件'}
          </Btn>
        </div>
      )}

      {busy && (
        <div className="mt-4 flex h-5 items-center gap-2 text-[12px] text-[var(--accent-ink)]">
          <span className="size-1.5 animate-pulse rounded-full bg-[var(--accent)]" />
          正在对齐意图…
        </div>
      )}

      {align.error && (
        <div role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-[13px]">
          <span className="min-w-0 flex-1">{align.error}</span>
          <Btn size="sm" disabled={busy} onClick={() => sendAlign(task.id)}>
            重试
          </Btn>
        </div>
      )}

      <div className="mt-5 flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] pl-3 pr-1 focus-within:border-[#c9d2fb]">
        <input
          value={freeText}
          onChange={(e) => setFreeText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit(textFromSelections())}
          placeholder="输入回复或补充…"
          aria-label="输入回复或补充"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--ink-4)]"
        />
        {!!lastQuestions?.length && (
          <Btn
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={busy}
            onClick={() => submit(textWithDefaults())}
          >
            按默认
          </Btn>
        )}
        <button
          type="button"
          onClick={() => submit(textFromSelections())}
          disabled={!canSend}
          aria-label="发送"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ink-3)] transition-colors hover:bg-[var(--wash)] hover:text-[var(--ink)] disabled:opacity-40"
        >
          <ArrowUp className="size-4" />
        </button>
      </div>
    </div>
  )
}
