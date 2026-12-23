export type Lang = '中文' | 'English'
export type Order = '智能推荐' | '重点先说' | '先交代背景'
export type Level = 'high' | 'suggest' | 'optional' | 'confirm'

export interface ConfirmOption {
  label: string
  effect: 'keep' | 'fix' | 'skip'
  to?: string
  hint?: string
  fact?: string
}

export interface Issue {
  id: string
  level: Level
  quote: string
  problem: string
  fix?: string
  why?: string
  from?: string
  to?: string
  options?: ConfirmOption[]
}

export interface Review {
  round?: string
  checkpoint?: unknown
  error?: string
  outdated?: boolean
  trace?: unknown
  versionId: number
  status: 'loading' | 'done' | 'error'
  issues: Issue[]
  selected: string[]
  answers: Record<string, number | string>
  answerFacts?: Record<string, string>
  comments?: Record<string, string>
  extra: string
}

export interface Version {
  id: number
  subject: string
  body: string
  source: string
  time: number
}

export interface Understanding {
  complexity?: '简单' | '复杂'
  purpose: string
  people: { name: string; role: string }[]
  facts: { label: string; items: string[] }[]
  cleaned?: string
  gaps: string[]
}

export interface Proposal {
  authorization?: string
  pendingGaps?: Task['pendingGaps']
  subject: string
  body: string
  source: string
  note?: string
  /** 整封重新生成：默认展示新稿而不是逐字差异 */
  whole?: boolean
  exampleIds?: string[]
}

export interface CommContext {
  role: string
  familiarity: string
  burden: string
  region: string
  note: string
}

export type BlockKind = 'thread' | 'notes' | 'audience' | 'stance' | 'draft' | 'subject'
export interface Block {
  id: string
  kind: BlockKind
  text: string
}

export interface GenSnapshot {
  preserveLanguage?: boolean
  userPurpose?: string
  complexity?: Complexity
  lang: Lang
  style: string
  order: Order
  request: string
  blocks: Block[]
  purpose: string
  comm: CommContext
  answers?: ClarifyItem[]
  exampleIds?: string[]
}

export interface ClarifyItem {
  id: string
  q: string
  options: string[]
  answer?: string
}

export interface AlignOption {
  label: string
  isDefault?: boolean
}

export interface AlignQuestion {
  q: string
  options: AlignOption[]
}

export interface AlignBrief {
  purpose: string
  audienceAction: string
  approach: string
  facts: string[]
  undecided: string[]
}

export interface AlignTurn {
  role: 'user' | 'assistant'
  text: string
  questions?: AlignQuestion[]
}

export interface AlignState {
  turns: AlignTurn[]
  brief: AlignBrief | null
  briefVersion: number
  epoch: number
  state: 'talking' | 'ready' | 'generating'
  error?: string
}

export type Complexity = '自动' | '简单' | '复杂'
export type Supplement = { id: string; source: string; text: string }
export interface Task {
  acknowledgedDelivery?: string
  userPurpose?: string
  supplements?: Supplement[]
  pendingGaps?: { quote: string; problem: string }[]
  complexity?: Complexity
  confirmed?: { question: string; answer: string }[]
  preserveLanguage?: boolean
  error?: string
  runId?: string
  retry?: { action: string; instruction?: string; range?: number[] }
  reason?: string
  original?: string
  trace?: unknown
  previousReviews?: Review[]
  id: string
  kind: 'write' | 'review'
  createdAt: number
  updatedAt: number
  request: string
  material: string
  draft: string
  context: string
  comm: CommContext
  lang: Lang
  style: string
  order: Order
  phase: 'understanding' | 'clarify' | 'generating' | 'ready'
  clarify?: { items: ClarifyItem[] }
  align?: AlignState
  issueHistory?: IssueHistoryItem[]
  traces?: TraceRun[]
  understanding?: Understanding
  versions: Version[]
  subject: string
  body: string
  review?: Review
  reviewedIds: number[]
  proposal?: Proposal
  /** 正在按新选项重新生成时的说明 */
  regenerating?: string
  blocks?: Block[]
  /** 上次生成时使用的输入与参数，用来判断是否需要重新生成 */
  gen?: GenSnapshot
  finalized?: { versionId: number; time: number; active: boolean }
}

export type IssueHistoryState = 'answered' | 'modified' | 'resolved' | 'kept' | 'skipped'

export interface IssueHistoryItem {
  sig: string
  problem: string
  quote: string
  state: IssueHistoryState
  versionId: number
  updatedAt: number
  reason?: string
}

export interface TraceStep {
  action: string
  scope?: string[]
  sections?: Record<string, string>
  methods?: string[]
  hash?: string
  attempts: number
  ms?: number
  failed?: boolean
  at?: number
}

export interface TraceRun {
  runId: string
  at: number
  action: string
  trace: {
    version?: string
    methodRelease?: string
    route?: { provider?: string; model?: string; reasoningEffort?: string }
    count?: number
    limit?: number
    path?: string
    steps: TraceStep[]
  }
}

export interface StyleRule {
  key: string
  text: string
}

export interface StyleExample {
  id: string
  text: string
  lang: Lang
  scene: string
  key?: string
  enabled: boolean
  source?: string
  builtin?: boolean
}

export interface StyleCard {
  id: string
  name: string
  kind: 'mine' | 'preset' | 'custom'
  desc: string
  rules: StyleRule[]
  examples?: StyleExample[]
  samples?: number
  savedAt?: number
}

export interface Settings {
  count: number
  limit: number
  autoReview: boolean
  lang: Lang
  style: string
  glossary: string
  efforts?: Partial<Record<'global' | 'write' | 'review' | 'style', string>>
  models: { global: string; write: string; review: string; style: string }
}
