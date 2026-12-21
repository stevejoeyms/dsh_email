import { routingOnly } from '../../package/preflight.js'
import { contextFor, recordNote } from './context'
import { useStore } from './store'
import type { Block, Lang, Task } from './types'
import { snapshot } from './blocks'

export const lastVersion = (t: Task) => t.versions[t.versions.length - 1]
export const versionById = (t: Task, id: number) => t.versions.find((v) => v.id === id)

/** 把未记录的手动修改固化为一个版本 */
export function commitManual(t: Task): Task {
  const last = lastVersion(t)
  if (!last || (last.subject === t.subject && last.body === t.body)) return t
  return {
    ...t,
    versions: [
      ...t.versions,
      { id: last.id + 1, subject: t.subject, body: t.body, source: '手动修改', time: Date.now() },
    ],
  }
}

export function isReviewStale(t: Task) {
  if (!t.review || t.review.status === 'loading') return false
  const last = lastVersion(t)
  return (
    !!t.review.outdated || last.id !== t.review.versionId || t.subject !== last.subject || t.body !== last.body
  )
}

function authorization(t: Task) {
  return JSON.stringify([
    lastVersion(t)?.id,
    t.subject,
    t.body,
    t.review?.round,
    t.review?.selected,
    t.review?.comments,
    t.review?.extra,
    t.review?.answerFacts,
  ])
}
export interface NewTaskInput {
  complexity?: Task['complexity']
  kind: 'write' | 'review'
  request: string
  material: string
  draft: string
  subject: string
  context: string
  lang: Lang
  style: string
  blocks: Block[]
}

import { model, rpc } from '../rpc'
import { emptyComm } from './data'

export function useEngine() {
  const { getTask, patchTask, addTask, setView, settings, styles, toast } = useStore()
  function start(input: NewTaskInput) {
    const id = crypto.randomUUID(),
      now = Date.now(),
      review = input.kind === 'review'
    const body = review ? input.request : ''
    const task: Task = {
      ...input,
      id,
      preserveLanguage: review,
      style: review ? 'original' : input.style,
      createdAt: now,
      updatedAt: now,
      body,
      request: review ? '' : input.request,
      original: [input.request, ...input.blocks.map((b) => b.text)].filter(Boolean).join('\n\n'),
      draft: review ? body : input.draft,
      order: '智能推荐',
      comm: {
        ...emptyComm(),
        role: input.blocks
          .filter((b) => b.kind === 'audience')
          .map((b) => b.text)
          .join('\n'),
      },
      phase: review ? 'ready' : 'understanding',
      reviewedIds: [],
      versions: review ? [{ id: 1, subject: input.subject, body, source: '原稿', time: now }] : [],
    }
    if (review) task.gen = snapshot(task)
    addTask(task)
    setView({ name: 'task', id })
    void execute(id, review ? 'review' : 'understand')
  }
  async function execute(id: string, action: string, instruction = '', range?: number[]) {
    const current = getTask(id)
    if (!current || current.finalized?.active || current.runId) return
    if (current.proposal) return toast('请先应用或保留原稿')
    let t = commitManual(current)
    if (
      instruction.trim() &&
      (action === 'rewrite' || action === 'local') &&
      t.supplements?.at(-1)?.text !== instruction
    )
      t = recordNote(t, crypto.randomUUID(), action === 'local' ? '局部修改对话' : '整封修改对话', instruction)
    const review = action === 'review',
      r = t.review
    if (action === 'revise' && (!r?.selected.length || r.status !== 'done' || isReviewStale(t))) return
    const runId = crypto.randomUUID()
    const { subject, body, lang, order } = t

    const input = {
      taskId: id,
      version: lastVersion(t)?.id,
      ...contextFor(t),
      complexity: t.complexity ?? '自动',
      pendingGaps: review ? t.pendingGaps : undefined,
      subject,
      body,
      sourceSubject: t.kind === 'write' ? t.blocks?.find((b) => b.kind === 'subject')?.text : undefined,
      purpose: t.userPurpose,

      glossary: settings.glossary,

      ...(!review
        ? {
            lang: t.preserveLanguage ? '沿用原稿' : lang,
            styleName: t.style === 'original' ? '沿用原稿' : styles.find((s) => s.id === t.style)?.name,
            order,
            style: styles.find((s) => s.id === t.style)?.rules,
            instruction,
            understanding: action === 'understand' ? undefined : { complexity: t.understanding?.complexity },
          }
        : {}),
      ...(range ? { selected: body.slice(range[0], range[1]) } : {}),
      ...(action === 'revise' && r
        ? {
            selected: r.issues
              .filter((i) => !routingOnly(i) && r.selected.includes(i.id))
              .map((i) => ({ ...i, comment: r.comments?.[i.id] })),
            extra: r.extra,
          }
        : {}),
    }
    const first = !t.versions.length
    if (review && !body.trim()) return toast('请先填写正文')
    patchTask(id, () => ({
      ...t,
      runId,
      error: undefined,
      retry: { action, instruction, range },
      proposal: undefined,
      phase: first ? (action === 'understand' ? 'understanding' : 'generating') : 'ready',
      regenerating: !first && !review ? '正在生成修改稿…' : undefined,

      previousReviews: review && r?.status === 'done' ? [...(t.previousReviews ?? []), r] : t.previousReviews,
      review: review
        ? {
            round: crypto.randomUUID(),
            versionId: lastVersion(t).id,
            status: 'loading',
            issues: [],
            selected: [],
            answers: {},
            extra: '',
            checkpoint: r?.checkpoint,
            answerFacts: {},
          }
        : r,
    }))
    const finish = (fn: (a: Task) => Task) =>
      patchTask(id, (a) => {
        if (a.runId !== runId) return a
        const next = fn({ ...a, runId: undefined, regenerating: undefined, phase: 'ready' })
        return next.error ? next : { ...next, retry: undefined }
      })
    try {
      const out = await rpc('run', {
        runId,
        action,
        input,
        ...model(settings, review || action === 'revise' ? 'review' : 'write'),
        limit: settings.limit,
        count: 3,
        checkpoint: review ? r?.checkpoint : undefined,
      })
      if (getTask(id)?.runId !== runId) return
      if (review) {
        finish((a) => ({
          ...a,
          review: {
            ...a.review!,
            checkpoint: undefined,
            ...out,
            status: out.error ? 'error' : 'done',
            selected: [],
          },
          pendingGaps: out.error ? a.pendingGaps : undefined,
          reviewedIds: out.error ? a.reviewedIds : [...new Set([...a.reviewedIds, lastVersion(t).id])],
        }))
        return
      }
      if (action === 'understand') {
        const old =
          t.clarify?.items.filter((q) => q.answer && !out.questions.some((n: { q: string }) => n.q === q.q)) ?? []
        const questions = out.questions.map((q: { q: string; options: string[] }) => ({
          ...q,
          id: crypto.randomUUID(),
        }))
        finish((a) => ({
          ...a,
          understanding: t.userPurpose ? { ...out.understanding, purpose: t.userPurpose } : out.understanding,
          trace: out.trace,
          phase: questions.length ? 'clarify' : 'generating',
          clarify: { items: [...old, ...questions] },
        }))
        if (!questions.length) await execute(id, 'write')
        return
      }
      const next = range
        ? { subject, body: body.slice(0, range[0]) + out.replacement + body.slice(range[1]) }
        : { subject: out.subject, body: out.body }
      const source = range
        ? '局部优化'
        : action === 'revise'
          ? '审核修改稿'
          : action === 'rewrite'
            ? '整封重写'
            : '重新生成'
      if (first) {
        finish((a) => ({
          ...a,
          ...next,
          pendingGaps: out.pendingGaps,
          reason: out.note,
          trace: out.trace,
          gen: snapshot(a),
          versions: [{ ...next, id: 1, time: Date.now(), source: '首次生成' }],
        }))
        if (settings.autoReview) await execute(id, 'review')
      } else
        finish((a) => ({
          ...a,
          trace: out.trace,
          proposal: {
            ...next,
            source,
            pendingGaps: out.pendingGaps,
            authorization: action === 'revise' ? authorization(t) : undefined,
            note: out.note,
            whole: action === 'write' || action === 'rewrite',
          },
        }))
    } catch (e) {
      const error = (e as Error).message
      finish((a) => (review ? { ...a, review: { ...a.review!, status: 'error', error } } : { ...a, error }))
    }
  }
  function answerClarify(id: string, answers: Record<string, string>) {
    patchTask(id, (t) => ({
      ...t,
      clarify: {
        items: t.clarify!.items.map((q) => ({ ...q, answer: q.answer || answers[q.id]?.trim() || '跳过' })),
      },
    }))
    void execute(id, 'write')
  }
  function acceptProposal(id: string) {
    const old = getTask(id)
    if (!old?.proposal || old.finalized?.active || old.runId) return
    const p = old.proposal
    if (p.source === '审核修改稿' && (isReviewStale(old) || p.authorization !== authorization(old)))
      return toast('授权已变化，请重新审核')
    patchTask(id, (a) => {
      const t = commitManual(a)
      const { subject, body, source } = p
      return {
        ...t,
        subject,
        body,
        pendingGaps:
          p.pendingGaps ?? t.pendingGaps?.filter((g) => body.includes(g.quote) || subject.includes(g.quote)),
        reason: p.note,
        proposal: undefined,
        gen: p.whole ? snapshot(t) : t.gen,
        versions: [...t.versions, { id: lastVersion(t).id + 1, subject, body, source, time: Date.now() }],
      }
    })
    toast('已应用，可在版本中对比或回退')
    if (settings.autoReview && ['整封重写', '重新生成'].includes(p.source)) void execute(id, 'review')
  }
  return { start, execute, runReview: (id: string) => execute(id, 'review'), answerClarify, acceptProposal }
}
