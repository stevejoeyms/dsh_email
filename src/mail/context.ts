import { routingOnly, deliveryNote } from '../../package/preflight.js'
import type { Issue, IssueHistoryItem, IssueHistoryState, Task, Supplement } from './types'
import { placeholders } from './data'

/** 与 package/prompts.js 解析层同规则的文本规范化，跨轮签名须保持一致。 */
export const normIssueText = (s: string) =>
  s
    .trim()
    .replace(/[\s　，。！？；：、,.!?;:]+/g, '')
    .toLowerCase()
export const issueSig = (problem: string, quote: string) => `${quote.trim()}|${normIssueText(problem)}`

function upsertHistory(t: Task, item: IssueHistoryItem): Task {
  const rest = (t.issueHistory ?? []).filter((h) => h.sig !== item.sig)
  return { ...t, issueHistory: [...rest, item].slice(-100) }
}
const currentVersionId = (t: Task) => t.versions[t.versions.length - 1]?.id ?? t.review?.versionId ?? 0

export function recordIssueState(
  t: Task,
  issue: Pick<Issue, 'problem' | 'quote'>,
  state: IssueHistoryState,
  versionId = currentVersionId(t),
): Task {
  return upsertHistory(t, {
    sig: issueSig(issue.problem, issue.quote),
    problem: issue.problem,
    quote: issue.quote,
    state,
    versionId,
    updatedAt: Date.now(),
  })
}
export function removeIssueHistory(t: Task, issue: Pick<Issue, 'problem' | 'quote'>): Task {
  const sig = issueSig(issue.problem, issue.quote)
  return { ...t, issueHistory: (t.issueHistory ?? []).filter((h) => h.sig !== sig) }
}
export function applyAcceptedHistory(
  t: Task,
  issues: Pick<Issue, 'problem' | 'quote'>[],
  versionId: number,
): Task {
  return issues.reduce((a, i) => recordIssueState(a, i, 'modified', versionId), t)
}
/** 复审完成后迁移：answered/modified 未再出现转 resolved；kept 保持；skipped 保持（非永久豁免）。 */
export function applyReviewHistory(t: Task, issues: Pick<Issue, 'problem' | 'quote'>[], versionId: number): Task {
  if (!t.issueHistory?.length) return t
  const seen = new Set(issues.map((i) => issueSig(i.problem, i.quote)))
  const next = t.issueHistory.map((h) => {
    if (seen.has(h.sig))
      return {
        ...h,
        versionId,
        updatedAt: Date.now(),
        reason: h.state === 'resolved' ? '复审再次出现' : h.reason,
        state: h.state === 'resolved' ? ('modified' as const) : h.state,
      }
    if (h.state === 'answered' || h.state === 'modified') return { ...h, state: 'resolved' as const, versionId, updatedAt: Date.now() }
    return h
  })
  return { ...t, issueHistory: next }
}
export function historyForJudge(t: Task) {
  const h = t.issueHistory ?? []
  const open = h.filter((x) => x.state !== 'resolved')
  const done = h.filter((x) => x.state === 'resolved').slice(-20)
  return [...open, ...done].map(({ sig, problem, quote, state, versionId }) => ({ sig, problem, quote, state, versionId }))
}

export interface LedgerEntry {
  sig: string
  kind: '模型' | '规则' | '成稿缺口' | '发送提醒'
  problem: string
  quote: string
  versionId: number
  state?: string
  summary: string
}

/** 业务台账派生视图：从既有记录组装，不双写。 */
export function buildLedger(t: Task): LedgerEntry[] {
  const out: LedgerEntry[] = []
  const hist = new Map((t.issueHistory ?? []).map((h) => [h.sig, h]))
  const reviews = [...(t.previousReviews ?? []), ...(t.review?.status === 'done' ? [t.review] : [])]
  for (const r of reviews)
    for (const i of r.issues) {
      const sig = issueSig(i.problem, i.quote)
      const kind = routingOnly(i) ? '发送提醒' : i.from === '规则' ? '规则' : '模型'
      const parts: string[] = []
      if (r.answerFacts?.[i.id]) parts.push('已答：' + r.answerFacts[i.id])
      if (r.answers?.[i.id] === 'skip') parts.push('已跳过')
      parts.push(r.selected.includes(i.id) ? '已勾选修改' : '未勾选修改')
      out.push({
        sig,
        kind,
        problem: i.problem,
        quote: i.quote,
        versionId: r.versionId,
        state: hist.get(sig)?.state,
        summary: parts.join(' · ') + (hist.get(sig) ? ` · 当前状态 ${hist.get(sig)!.state}` : ''),
      })
    }
  for (const g of t.pendingGaps ?? [])
    out.push({
      sig: issueSig(g.problem, g.quote),
      kind: '成稿缺口',
      problem: g.problem,
      quote: g.quote,
      versionId: currentVersionId(t),
      summary: '成稿保留缺口',
    })
  for (const h of t.issueHistory ?? [])
    out.push({
      sig: h.sig,
      kind: '模型',
      problem: h.problem,
      quote: h.quote,
      versionId: h.versionId,
      state: h.state,
      summary: '处理状态：' + h.state + (h.reason ? ` · ${h.reason}` : ''),
    })
  const ck = checklist(t, !!t.review?.outdated)
  for (const l of ck.local)
    out.push({
      sig: issueSig(l.label, l.quote),
      kind: '成稿缺口',
      problem: l.label,
      quote: l.quote,
      versionId: currentVersionId(t),
      summary: '发送前自查',
    })
  if (ck.pending && ck.delivery)
    out.push({
      sig: issueSig(ck.delivery, ''),
      kind: '发送提醒',
      problem: '发送设置提醒',
      quote: '',
      versionId: currentVersionId(t),
      summary: ck.delivery,
    })
  return out.slice(-300)
}

export function recordNote(t: Task, id: string, source: string, text: string): Task {
  const rest = [...(t.supplements ?? [])]
  const index = rest.findIndex((n) => n.id === id)
  if (index >= 0) rest[index] = { id, source, text }
  else if (text.trim()) rest.push({ id, source, text })
  return { ...t, supplements: rest, proposal: undefined }
}
export function changeNote(t: Task, n: Supplement, text: string, remove = false) {
  const next = recordNote(t, n.id, n.source, text)
  if (remove) next.supplements = next.supplements?.filter((s) => s.id !== n.id)
  const r = t.review
  if (!r || !n.id.startsWith(r.round + '-')) return next
  const key = n.id.slice(r.round!.length + 1)
  return {
    ...next,
    review: {
      ...r,
      outdated: true,
      ...(key === 'extra' ? { extra: text } : { comments: { ...r.comments, [key]: text } }),
    },
  }
}
export function contextFor(t: Task) {
  const brief = t.align?.brief
  return {
    answers: t.clarify?.items.filter((q) => q.answer?.trim()).map(({ q, answer }) => ({ q, answer })),
    confirmed: (t.confirmed ?? []).filter((f) => f.answer.trim()),
    supplements: [
      ...(t.supplements?.filter((n) => n.text.trim()).map(({ source, text }) => ({ source, text })) ?? []),
      ...(brief
        ? [
            {
              source: '引导模式·表达策略（非事实）',
              text: `目的：${brief.purpose}；希望收件人：${brief.audienceAction}；写法：${brief.approach}`,
            },
            ...(brief.facts.length
              ? [{ source: '引导模式·已确认事实', text: brief.facts.join('；') }]
              : []),
            ...(brief.undecided.length
              ? [{ source: '引导模式·仍未定（不得编造）', text: brief.undecided.join('；') }]
              : []),
          ]
        : []),
    ],
    ...(t.align ? { alignTurns: t.align.turns } : {}),
    ...(t.kind === 'write' ? { material: t.material, draft: t.draft } : {}),
    request: t.request,
    context: t.context,
    comm: t.comm,
  }
}
export interface CheckTarget {
  field: 'subject' | 'body'
  start: number
  quote: string
  label: string
}
export function checklist(t: Task, stale: boolean) {
  const r = t.review
  const current = r?.status === 'done' && !stale
  const model = current
    ? r.issues.filter(
        (i) =>
          !routingOnly(i) && r.answers[i.id] !== 'skip' && (!r.answerFacts?.[i.id] || r.selected.includes(i.id)),
      )
    : []
  const local: CheckTarget[] = []
  const fields = ['subject', 'body'] as const
  for (const field of fields) {
    const text = t[field]
    for (const p of placeholders(text)) {
      for (let start = text.indexOf(p); start >= 0; start = text.indexOf(p, start + p.length)) {
        const covered = model.some((i) => {
          if (!i.quote.includes(p)) return false
          const pos = text.indexOf(i.quote)
          return (
            pos >= 0 &&
            pos <= start &&
            start + p.length <= pos + i.quote.length &&
            text.indexOf(i.quote, pos + 1) < 0 &&
            !t[field === 'subject' ? 'body' : 'subject'].includes(i.quote)
          )
        })
        if (!covered) local.push({ field, start, quote: p, label: '占位符未替换 · ' + p })
      }
    }
    if (!current)
      for (const gap of t.pendingGaps ?? []) {
        const start = text.indexOf(gap.quote)
        if (
          gap.quote &&
          start >= 0 &&
          !placeholders(gap.quote).length &&
          !routingOnly(gap) &&
          !local.some((l) => l.field === field && l.start === start && l.label === gap.problem)
        )
          local.push({ field, start, quote: gap.quote, label: gap.problem })
      }
  }
  // 审核背景可以整段改写。排除仍在其中的原邮件链，避免将历史抄送当成本次设置。
  const background = (t.blocks ?? [])
    .filter((b) => b.kind === 'thread' && b.text.trim())
    .reduce((v, b) => v.replace(b.text.trim(), ''), t.context)
  const delivery = deliveryNote([
    t.request,
    t.comm.role,
    background,
    ...(t.clarify?.items ?? []).map((item) => item.answer ?? ''),
    ...(t.confirmed ?? []).map((f) => f.answer),
    ...(t.supplements ?? []).map((n) => n.text),
  ])
  const pending = !!delivery && delivery !== t.acknowledgedDelivery
  return { local, delivery, pending, model, total: local.length + model.length + Number(pending) }
}
