import { routingOnly, deliveryNote } from '../../package/preflight.js'
import type { Task, Supplement } from './types'
import { placeholders } from './data'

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
  return {
    answers: t.clarify?.items.filter((q) => q.answer?.trim()).map(({ q, answer }) => ({ q, answer })),
    confirmed: (t.confirmed ?? []).filter((f) => f.answer.trim()),
    supplements: t.supplements?.filter((n) => n.text.trim()).map(({ source, text }) => ({ source, text })),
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
