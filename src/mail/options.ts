import type { StyleCard } from './types'

export const COMPLEXITY_OPTS = [
  { value: '自动' as const, label: '自动', desc: '根据邮件目的和条件判断' },
  { value: '简单' as const, label: '简单', desc: '按关键要点直接撰写' },
  { value: '复杂' as const, label: '复杂', desc: '分头分析事实、责任和表达，再统一撰写' },
]
export const LANG_OPTS = [
  { value: '中文' as const, label: '中文' },
  { value: 'English' as const, label: 'English' },
]

export const ORDER_OPTS = [
  { value: '智能推荐' as const, label: '智能推荐', desc: '按这封邮件的目的自动安排' },
  { value: '重点先说' as const, label: '重点先说', desc: '结论或请求放在开头' },
  { value: '先交代背景' as const, label: '先交代背景', desc: '先铺垫，再提出事项' },
]

export function styleOpts(styles: StyleCard[]) {
  const order = { mine: 0, preset: 1, custom: 2 }
  const group = { mine: '个人', preset: '通用预设', custom: '自定义' }
  return [...styles]
    .sort((a, b) => order[a.kind] - order[b.kind])
    .map((s) => ({ value: s.id, label: s.name, desc: s.desc, group: group[s.kind] }))
}

export const OPT_LABEL = {
  lang: { label: '语言', heading: '输出语言：这封邮件用中文还是英文写' },
  style: { label: '风格', heading: '表达风格：口吻、用词与开场结尾习惯' },
  order: { label: '顺序', heading: '行文顺序：先说结论，还是先交代背景' },
}
