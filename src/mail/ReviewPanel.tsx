import { FillChoice, needsInput } from './FillChoice'
import type { CheckTarget } from './context'
import { routingOnly } from '../../package/preflight.js'
import { recordNote, checklist, issueSig, recordIssueState, removeIssueHistory } from './context'
import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { useStore } from './store'
import { lastVersion, useEngine } from './engine'
import { AutoText, Btn, cx, LEVEL, Spinner } from './ui'
import type { Issue, Task } from './types'

const GROUPS: Issue['level'][] = ['high', 'confirm', 'suggest', 'optional']

const HISTORY_LABELS: Record<string, string> = {
  answered: '已答待应用',
  modified: '已修改待复核',
  resolved: '已解决',
  kept: '已保留',
  skipped: '已跳过',
}

export default function ReviewPanel({
  task,
  stale,
  locate,
}: {
  task: Task
  stale: boolean
  locate?: (item: CheckTarget) => void
}) {
  const { local, delivery, pending } = checklist(task, stale)
  const { patchTask } = useStore()
  const { runReview } = useEngine()
  const locked = !!task.finalized?.active
  const r = task.review
  const issues = r?.issues.filter((i) => !routingOnly(i))
  const visible =
    r && issues
      ? { ...task, review: { ...r, issues, selected: r.selected.filter((id) => issues.some((i) => i.id === id)) } }
      : task
  return (
    <>
      {stale && r?.status === 'done' && (
        <div className="sticky top-0 z-10 bg-[#fbfbfc] px-4 py-2">
          <div className="flex items-center gap-2 rounded-lg bg-[#fff7e8] px-3 py-2 text-[12px] text-[var(--amber-ink)]">
            内容已修改，以下结果基于 v{r.versionId}
            <button
              disabled={locked || !!task.runId}
              onClick={() => runReview(task.id)}
              className="ml-auto shrink-0 font-medium underline decoration-dotted underline-offset-2"
            >
              重新审核
            </button>
          </div>
        </div>
      )}
      {(local.length > 0 || delivery) && (
        <section className="mx-4 mt-4 text-[12px]">
          <h3 className="mb-1.5 px-1 font-medium text-[var(--ink-2)]">
            发送前自查 · {local.length + Number(pending) || '已确认'}
          </h3>
          <div className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white">
            {local.map((x) => (
              <div key={x.field + x.start + x.label} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1 break-words">
                  <span className="text-[11px] text-[var(--amber-ink)]">
                    {x.label.startsWith('占位符未替换') ? '本地检查' : '成稿待核对'} ·{' '}
                    {x.field === 'body' ? '正文' : '主题'}
                  </span>
                  <p>{x.label}</p>
                </div>
                <button
                  className="shrink-0 text-[var(--accent-ink)] disabled:opacity-40"
                  disabled={!locate}
                  onClick={() => locate?.(x)}
                >
                  定位原文
                </button>
              </div>
            ))}
            {delivery && (
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1 break-words">
                  <span className="text-[11px] text-[var(--ink-3)]">发送设置 · 请在邮箱中核对</span>
                  <p>{delivery}</p>
                </div>
                <button
                  className="shrink-0 text-[var(--accent-ink)]"
                  disabled={locked || !!task.runId}
                  onClick={() =>
                    patchTask(task.id, (t) => ({ ...t, acknowledgedDelivery: pending ? delivery : undefined }))
                  }
                >
                  {pending ? '已确认' : '撤销确认'}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      <ModelReview task={visible} stale={stale} />
    </>
  )
}
function ModelReview({ task, stale }: { task: Task; stale: boolean }) {
  const { patchTask } = useStore()
  const { execute, runReview } = useEngine()
  const r = task.review
  const last = lastVersion(task)
  const locked = !!task.finalized?.active
  const patch = (fn: (t: Task) => Task) => patchTask(task.id, fn)

  if (!last) return <Empty title="邮件生成后可以审核" />

  if (!r)
    return (
      <div className="flex flex-col items-center px-8 pt-20 text-center">
        <div className="text-[14px] font-medium">审核当前版本</div>
        <p className="mt-1.5 text-[12px] leading-5 text-[var(--ink-3)]">
          检查风险、遗漏与措辞边界，改不改由你决定。
        </p>
        <Btn variant="outline" className="mt-4" onClick={() => runReview(task.id)} disabled={locked}>
          审核当前版本
        </Btn>
      </div>
    )

  if (r.status === 'loading')
    return (
      <div className="px-5 py-5">
        <div className="flex items-center gap-2 text-[13px] text-[var(--ink-2)]">
          <Spinner className="text-[var(--accent)]" />
          正在从独立视角审核 v{r.versionId}…
        </div>
        <div className="mt-5 space-y-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className="skeleton h-3 w-16" />
              <div className="skeleton h-3.5 w-full" />
              <div className="skeleton h-3.5 w-4/5" />
            </div>
          ))}
        </div>
      </div>
    )

  if (r.status === 'error')
    return (
      <div className="px-5 py-6">
        <div className="rounded-xl border border-[#f3d0d1] bg-[var(--red-soft)] p-4">
          <div className="text-[13px] font-medium text-[#b4383c]">审核没有完成</div>
          <p className="mt-1.5 text-[12px] leading-5 text-[var(--ink-2)]">
            {r.error}。这不代表邮件没有问题，你的内容都已保留。
          </p>
          <Btn variant="outline" size="sm" className="mt-3" disabled={locked} onClick={() => runReview(task.id)}>
            重试
          </Btn>
        </div>
      </div>
    )

  const answer = (i: Issue, a: number | string) => {
    const opt = typeof a === 'number' ? i.options?.[a] : undefined
    const fact = opt?.fact ?? (typeof a === 'string' && a !== 'skip' ? a : '')
    patch((t) => {
      const base = {
        ...t,
        proposal: undefined,
        confirmed: fact
          ? [...(t.confirmed ?? []).filter((x) => x.question !== i.problem), { question: i.problem, answer: fact }]
          : t.confirmed,
        review: t.review && {
          ...t.review,
          answers: { ...t.review.answers, [i.id]: a },
          selected:
            opt?.effect === 'keep' || opt?.effect === 'skip' || a === 'skip'
              ? t.review.selected.filter((x) => x !== i.id)
              : fact.trim() && i.quote && !t.review.selected.includes(i.id)
                ? [...t.review.selected, i.id]
                : t.review.selected,
          answerFacts: fact ? { ...(t.review.answerFacts ?? {}), [i.id]: fact } : t.review.answerFacts,
        },
      }
      if (a === 'skip') return recordIssueState(base, i, 'skipped')
      if (opt?.effect === 'keep') return recordIssueState(base, i, 'kept')
      if (fact) return recordIssueState(base, i, 'answered')
      return base
    })
  }
  const clearAnswer = (id: string) =>
    patch((t) => {
      if (!t.review) return t
      const answers = { ...t.review.answers }
      delete answers[id]
      const answerFacts = { ...(t.review.answerFacts ?? {}) }
      delete answerFacts[id]
      const issueItem = t.review.issues.find((i) => i.id === id)
      const question = issueItem?.problem
      const next = {
        ...t,
        confirmed: t.review.answerFacts?.[id] ? t.confirmed?.filter((f) => f.question !== question) : t.confirmed,
        proposal: undefined,
        review: { ...t.review, answers, answerFacts, selected: t.review.selected.filter((x) => x !== id) },
      }
      return issueItem ? removeIssueHistory(next, issueItem) : next
    })
  const toggle = (id: string) =>
    patch((t) =>
      t.review
        ? {
            ...t,
            proposal: undefined,
            review: {
              ...t.review,
              selected: t.review.selected.includes(id)
                ? t.review.selected.filter((x) => x !== id)
                : [...t.review.selected, id],
            },
          }
        : t,
    )
  const toggleAll = (ids: string[]) =>
    patch((t) =>
      t.review
        ? {
            ...t,
            proposal: undefined,
            review: {
              ...t.review,
              selected: ids.every((id) => t.review!.selected.includes(id))
                ? t.review.selected.filter((id) => !ids.includes(id))
                : [...new Set([...t.review.selected, ...ids])],
            },
          }
        : t,
    )

  const comments = r.comments ?? {}
  const setComment = (id: string, v: string) =>
    patch((t) => {
      if (!t.review) return t
      const note = recordNote(
        t,
        t.review.round + '-' + id,
        '审核备注 · ' + (t.review.issues.find((i) => i.id === id)?.quote ?? ''),
        v,
      )
      return {
        ...note,
        review: { ...t.review, comments: { ...(t.review.comments ?? {}), [id]: v } },
      }
    })
  const commentCount = r.issues.filter((i) => r.selected.includes(i.id) && comments[i.id]?.trim()).length

  const fixCount = r.selected.length
  const generateRevision = () => execute(task.id, 'revise')
  const confirms = r.issues.filter((i) => i.level === 'confirm' && r.answers[i.id] === undefined)
  const problems = r.issues.filter((i) => i.level === 'suggest' || i.level === 'high').length
  const answeredSelected = r.issues.filter((i) => r.answerFacts?.[i.id] && r.selected.includes(i.id)).length
  const optional = r.issues.filter((i) => i.level === 'optional').length
  const selectableIds = r.issues
    .filter(
      (i) =>
        i.quote &&
        !(i.level === 'confirm' && r.answers[i.id] === undefined && i.options?.some((o) => needsInput(o.label))) &&
        r.answers[i.id] !== 'skip' &&
        i.options?.[Number(r.answers[i.id])]?.effect !== 'keep',
    )
    .map((i) => i.id)
  const bulkIds = selectableIds.filter((id) => r.issues.find((i) => i.id === id)?.level !== 'optional')
  const hasOptional = bulkIds.length < selectableIds.length

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-2 px-5 pb-1 pt-4 text-[12px] tabular-nums text-[var(--ink-3)]">
        <span>
          v{r.versionId} · {problems ? `${problems} 项问题` : confirms.length ? '待核对' : '模型审核完成'}
          {confirms.length ? ` · ${confirms.length} 项待确认` : ''}
          {answeredSelected > 0 && ` · ${answeredSelected} 项已答待修改`}
          {optional > 0 && ` · ${optional} 项可选优化`}
        </span>
        <span className="ml-auto" />
        {bulkIds.length > 0 && !stale && !locked && (
          <button
            disabled={!!task.runId}
            onClick={() => toggleAll(bulkIds)}
            title={hasOptional ? '不含可选优化；可选优化需逐项勾选' : undefined}
            className="text-[12px] text-[var(--ink-3)] hover:text-[var(--ink)]"
          >
            {bulkIds.every((id) => r.selected.includes(id))
              ? '取消全选'
              : hasOptional
                ? '全选（不含可选优化）'
                : '全选'}
          </button>
        )}
        {!stale && (
          <button
            disabled={locked || !!task.runId}
            onClick={() => runReview(task.id)}
            className="rounded p-1 hover:bg-black/5"
            title="重新审核"
            aria-label="重新审核"
          >
            <RotateCw className="size-3.5" />
          </button>
        )}
      </div>

      {!stale && r.issues.length === 0 && (
        <div className="px-5 pt-6">
          <div className="text-[14px] font-medium text-[var(--green)]">
            {checklist(task, stale).total ? '除上方提醒外，未发现其他需要修改的地方' : '没有发现需要修改的地方'}
          </div>
          <p className="mt-1.5 text-[12px] leading-5 text-[var(--ink-3)]">仅基于你提供的主题、正文与背景判断。</p>
        </div>
      )}

      <div className={cx('flex-1 px-4 pb-4', stale && 'opacity-60')}>
        {GROUPS.map((lv) => {
          const list = r.issues.filter((i) => i.level === lv)
          if (!list.length) return null
          return (
            <div key={lv} className="mt-4">
              <div className={cx('mb-1.5 flex items-center gap-1.5 px-1 text-[12px] font-medium', LEVEL[lv].text)}>
                <span className={cx('size-1.5 rounded-full', LEVEL[lv].dot)} />
                {lv === 'confirm' && !confirms.length
                  ? list.every((i) => r.answers[i.id] === 'skip')
                    ? '已跳过'
                    : '已处理'
                  : LEVEL[lv].label}
              </div>
              <div className="space-y-2">
                {list.map((i) => (
                  <IssueCard
                    key={r.round + i.id}
                    issue={i}
                    stateLabel={
                      HISTORY_LABELS[
                        task.issueHistory?.find((h) => h.sig === issueSig(i.problem, i.quote))?.state ?? ''
                      ]
                    }
                    answer={r.answers[i.id]}
                    selected={r.selected.includes(i.id)}
                    comment={comments[i.id] ?? ''}
                    onComment={(v) => setComment(i.id, v)}
                    onToggle={() => toggle(i.id)}
                    onAnswer={(a) => answer(i, a)}
                    onClearAnswer={() => clearAnswer(i.id)}
                    disabled={stale || locked || !!task.runId}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {selectableIds.length > 0 && !locked && (
        <div className="sticky bottom-0 border-t border-[var(--line)] bg-[#fbfbfc]/95 px-4 py-3 backdrop-blur">
          <AutoText
            value={r.extra}
            onChange={(v) =>
              patch((t) =>
                t.review
                  ? {
                      ...recordNote(t, t.review.round + '-extra', '审核整体要求', v),
                      review: { ...t.review, extra: v },
                    }
                  : t,
              )
            }
            readOnly={stale || !!task.runId}
            placeholder="整体要求（仅修改勾选处）"
            className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-5"
          />
          <Btn
            variant="primary"
            className="mt-2 w-full"
            disabled={!fixCount || !!task.runId || stale || !!task.proposal}
            onClick={generateRevision}
          >
            {task.proposal ? '修改稿已在左侧' : `生成修改稿${fixCount ? ` (${fixCount})` : ''}`}
          </Btn>
          {commentCount > 0 && (
            <p className="mt-1.5 text-center text-[11px] tabular-nums text-[var(--ink-4)]">
              含 {commentCount} 条备注
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function IssueCard({
  issue: i,
  stateLabel,
  answer,
  selected,
  comment,
  onComment,
  onToggle,
  onAnswer,
  onClearAnswer,
  disabled,
}: {
  issue: Issue
  stateLabel?: string
  answer: number | string | undefined
  selected: boolean
  comment: string
  onComment: (v: string) => void
  onToggle: () => void
  onAnswer: (a: number | string) => void
  onClearAnswer: () => void
  disabled: boolean
}) {
  const [why, setWhy] = useState(false)
  const [template, setTemplate] = useState('')
  const [own, setOwn] = useState('')
  const [noting, setNoting] = useState(!!comment)
  if (i.level === 'confirm') {
    const chosen = typeof answer === 'number' ? i.options?.[answer] : undefined
    return (
      <div className="rounded-xl border border-[var(--line)] bg-white p-3.5">
        {i.quote ? (
          <>
            <label className="mb-2 flex items-center gap-2 text-[12px]">
              <input
                aria-label="采用此建议"
                type="checkbox"
                checked={selected}
                onChange={onToggle}
                disabled={
                  disabled ||
                  (answer === undefined && i.options?.some((o) => needsInput(o.label))) ||
                  answer === 'skip' ||
                  chosen?.effect === 'keep'
                }
              />
              {answer === undefined && i.options?.some((o) => needsInput(o.label)) ? '回答后可修改' : '修改此处'}
            </label>
            <Quote text={i.quote} />
          </>
        ) : (
          <span className="text-[12px] text-[var(--ink-3)]">材料遗漏 · 仅补充背景</span>
        )}
        <p className="mt-2 text-xs">{i.fix}</p>
        <p className="mt-2 text-[13px] leading-[1.65] text-[var(--ink-2)]">
          {i.problem}
          {stateLabel && (
            <span className="ml-1.5 rounded bg-[var(--wash)] px-1.5 py-0.5 align-middle text-[11px] text-[var(--ink-3)]">
              {stateLabel}
            </span>
          )}
        </p>
        {answer === undefined ? (
          template ? (
            <FillChoice
              label={template}
              disabled={disabled}
              onCancel={() => setTemplate('')}
              onConfirm={(v) => {
                setTemplate('')
                onAnswer(v)
              }}
            />
          ) : (
            <>
              <div className="mt-3 space-y-1.5">
                {i.options?.map((o, k) => (
                  <button
                    key={k}
                    disabled={disabled}
                    onClick={() => (needsInput(o.label) ? setTemplate(o.label) : onAnswer(k))}
                    className="block w-full rounded-lg border border-[var(--line)] px-3 py-1.5 text-left text-[12px] transition-colors hover:border-[#c5cffb] hover:bg-[var(--accent-soft)] disabled:pointer-events-none"
                  >
                    <span className="block">{o.label}</span>
                    {o.hint && <span className="mt-0.5 block text-[11px] text-[var(--ink-3)]">{o.hint}</span>}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1">
                <input
                  disabled={disabled}
                  value={own}
                  onChange={(e) => setOwn(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' &&
                    !e.nativeEvent.isComposing &&
                    own.trim() &&
                    !needsInput(own) &&
                    onAnswer(own.trim())
                  }
                  placeholder="自己补充…"
                  className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--wash)] px-2.5 text-[12px] outline-none placeholder:text-[var(--ink-4)]"
                />
                <Btn
                  disabled={disabled || !own.trim() || needsInput(own)}
                  size="sm"
                  onClick={() => onAnswer(own.trim())}
                >
                  确认
                </Btn>
                <Btn disabled={disabled} size="sm" onClick={() => onAnswer('skip')}>
                  跳过
                </Btn>
              </div>
            </>
          )
        ) : (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[12px] text-[var(--ink-2)]">
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--green)]" />
            <span className="flex-1">
              {answer === 'skip' ? '已跳过' : chosen ? chosen.label : answer}
              {chosen?.effect === 'fix' && <span className="text-[var(--ink-3)]"> · 已补充背景</span>}
              {chosen?.effect === 'keep' && <span className="text-[var(--ink-3)]"> · 保留原句</span>}
            </span>
            {!disabled && (
              <button
                onClick={onClearAnswer}
                className="shrink-0 text-[12px] text-[var(--ink-3)] hover:text-[var(--ink)]"
              >
                取消
              </button>
            )}
          </div>
        )}
      </div>
    )
  }
  return (
    <div
      className={cx(
        'rounded-xl border bg-white p-3.5 transition-colors',
        selected ? 'border-[#cdd6fc]' : 'border-[var(--line)]',
        disabled && 'pointer-events-none',
      )}
    >
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          disabled={disabled}
          aria-label="采用此建议"
          className="mt-1 size-3.5 cursor-pointer accent-[var(--accent)]"
        />
        <div className="min-w-0 flex-1">
          <div onClick={() => !disabled && onToggle()} className="cursor-pointer">
            <Quote text={i.quote} />
          </div>
          <p className="mt-2 text-[13px] leading-[1.65] text-[var(--ink-2)]">
          {i.problem}
          {stateLabel && (
            <span className="ml-1.5 rounded bg-[var(--wash)] px-1.5 py-0.5 align-middle text-[11px] text-[var(--ink-3)]">
              {stateLabel}
            </span>
          )}
        </p>
          {i.fix && (
            <div className="mt-2 text-[13px] leading-[1.65]">
              <span className="text-[var(--ink-3)]">改为 </span>
              <span className="text-[#17784c]">{i.fix}</span>
            </div>
          )}
          <div className="mt-2 flex items-center gap-3 text-[12px] text-[var(--ink-3)]">
            {i.why && (
              <button onClick={() => setWhy(!why)} className="hover:text-[var(--ink)]">
                {why ? '收起依据' : '依据'}
              </button>
            )}
            {!disabled && !noting && (
              <button onClick={() => setNoting(true)} className="hover:text-[var(--accent-ink)]">
                + 备注
              </button>
            )}
          </div>
          {why && i.why && <p className="mt-1.5 text-[12px] leading-5 text-[var(--ink-3)]">{i.why}</p>}
          {noting && (
            <div className="mt-2">
              <AutoText
                readOnly={disabled}
                value={comment}
                onChange={onComment}
                placeholder="给助手的备注…"
                className="rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[12px] leading-5"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Quote({ text }: { text: string }) {
  return (
    <div className="border-l-2 border-[var(--line)] pl-2.5 text-[13px] leading-[1.6] text-[var(--ink)]">
      {text}
    </div>
  )
}

function Empty({ title }: { title: string }) {
  return <div className="px-6 pt-20 text-center text-[13px] text-[var(--ink-3)]">{title}</div>
}
