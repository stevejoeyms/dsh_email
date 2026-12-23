import type { Block, BlockKind, GenSnapshot, Task } from './types'

export const BLOCK_META: Record<BlockKind, { label: string; ph: string; single?: boolean; hint: string }> = {
  thread: { label: '邮件链', ph: '粘贴往来邮件，可包含多轮', hint: '理清谁说过什么、哪些还没回复' },
  notes: { label: '纪要或文档', ph: '会议纪要、需求说明或聊天摘录', hint: '作为本次写作的业务依据' },
  audience: { label: '收件人与关系', ph: '对方是谁、熟悉程度或沟通偏好', hint: '决定称呼、语气与分寸' },
  stance: { label: '立场与边界', ph: '你的立场、已定事项或不能承诺的内容', hint: '避免把讨论写成承诺' },
  draft: { label: '已有草稿', ph: '需要直接修改的邮件草稿', single: true, hint: '在原稿基础上修改' },
  subject: { label: '主题', ph: '可选，有主题时会核对与正文是否一致', single: true, hint: '' },
}
export const REVIEW_STANCE_LABEL = '背景与事实'
export const WRITE_KINDS: BlockKind[] = ['thread', 'notes', 'audience', 'stance', 'draft', 'subject']
export const REVIEW_KINDS: BlockKind[] = ['stance', 'thread', 'subject']

export const newBlock = (kind: BlockKind, text = ''): Block => ({
  id: `${kind}-${Math.random().toString(36).slice(2, 8)}`,
  kind,
  text,
})

const join = (bs: Block[], kinds: BlockKind[]) =>
  bs
    .filter((b) => kinds.includes(b.kind) && b.text.trim())
    .map((b) => b.text.trim())
    .join('\n\n')

export function deriveFromBlocks(blocks: Block[]) {
  return {
    material: join(blocks, ['thread', 'notes']),
    draft: join(blocks, ['draft']),
    context: join(blocks, ['stance', 'thread']),
    audience: join(blocks, ['audience']),
    subject: join(blocks, ['subject']),
  }
}

/** 撰写任务：编辑材料后同步派生字段 */
export function withBlocks(t: Task, blocks: Block[]): Task {
  const d = deriveFromBlocks(blocks)
  return {
    ...t,
    blocks,
    material: d.material,
    draft: d.draft,
    context: join(blocks, ['stance']),
    comm: { ...t.comm, role: d.audience === deriveFromBlocks(t.blocks ?? []).audience ? t.comm.role : d.audience },
  }
}

export function snapshot(t: Task, exampleIds?: string[]): GenSnapshot {
  return {
    preserveLanguage: t.preserveLanguage,
    complexity: t.complexity,
    answers: t.clarify?.items,
    comm: t.comm,
    lang: t.lang,
    style: t.style,
    order: t.order,
    request: t.request,
    blocks: t.blocks ?? [],
    userPurpose: t.userPurpose,
    purpose: t.understanding?.purpose ?? '',
    ...(exampleIds ? { exampleIds } : {}),
  }
}

export function pendingChanges(t: Task): string[] {
  const g = t.gen
  if (!g) return []
  const out: string[] = []
  if (JSON.stringify(g.comm) !== JSON.stringify(t.comm)) out.push('沟通背景')
  if (JSON.stringify(g.answers) !== JSON.stringify(t.clarify?.items)) out.push('已确认信息')
  if ((g.complexity ?? '自动') !== (t.complexity ?? '自动')) out.push('复杂程度')
  if (!!g.preserveLanguage !== !!t.preserveLanguage || (!t.preserveLanguage && g.lang !== t.lang)) out.push('语言')
  if (g.style !== t.style) out.push('风格')
  if (g.order !== t.order) out.push('顺序')
  if (t.kind === 'review') return out.filter((x) => ['语言', '风格', '顺序'].includes(x))
  if (g.request !== t.request) out.push('写作要求')
  const sig = (bs: Block[]) => JSON.stringify(bs.filter((b) => b.text.trim()).map((b) => [b.kind, b.text.trim()]))
  if (sig(g.blocks) !== sig(t.blocks ?? [])) out.push('材料')
  if (t.understanding && g.purpose !== t.understanding.purpose) out.push('目的')
  return out
}
