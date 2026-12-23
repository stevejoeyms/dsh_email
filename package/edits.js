import { addsHeader, routingOnly } from './preflight.js'
function spanFor({ id, quote }, { subject, body }) {
  if (!id || typeof quote !== 'string' || !quote.trim()) throw Error('无效引文')
  const hits = []
  for (const [field, text] of Object.entries({ subject, body })) {
    const start = text.indexOf(quote)
    if (start < 0) continue
    if (text.indexOf(quote, start + 1) >= 0) throw Error('引文重复，请手动选区修改')
    hits.push({ id, field, start, end: start + quote.length })
  }
  if (hits.length !== 1) throw Error('引文定位不唯一，请重新审核或手动选区修改')
  return hits[0]
}
const overlaps = (a, b) => a.field === b.field && a.start < b.end && b.start < a.end
// 只信任本次请求的原稿和授权。模型没有设置位置、主题或整封正文的权限。
export function locate({ selected, subject, body }) {
  if (!Array.isArray(selected) || !selected.length || new Set(selected.map((i) => i.id)).size !== selected.length)
    throw Error('请选择修改项')
  if (selected.some(routingOnly)) throw Error('发送设置不参与正文修改')
  const spans = []
  for (const item of selected) {
    const hit = spanFor(item, { subject, body })
    if (spans.some((s) => overlaps(s, hit))) throw Error('引文重叠，请分次选择')
    spans.push(hit)
  }
  return spans.sort((a, b) => b.start - a.start)
}
/** 同一字段内重叠、嵌套或相同的勾选引文合并为一条并集；单条组保持不变。 */
export function mergeSelected(input) {
  const selected = input?.selected
  if (!Array.isArray(selected) || !selected.length || new Set(selected.map((i) => i.id)).size !== selected.length)
    return input
  if (selected.some(routingOnly)) throw Error('发送设置不参与正文修改')
  const rows = selected.map((item) => ({ item, ...spanFor(item, input) }))
  const groups = []
  const taken = new Set()
  for (let i = 0; i < rows.length; i++) {
    if (taken.has(i)) continue
    const group = [i]
    taken.add(i)
    for (let grew = true; grew; ) {
      grew = false
      for (let j = 0; j < rows.length; j++) {
        if (taken.has(j)) continue
        if (group.some((k) => overlaps(rows[k], rows[j]))) {
          group.push(j)
          taken.add(j)
          grew = true
        }
      }
    }
    groups.push(group.sort((a, b) => a - b))
  }
  if (groups.every((g) => g.length === 1)) return input
  const rank = ['high', 'confirm', 'suggest', 'optional']
  const numbered = (items, pick) =>
    items
      .map((item, index) => {
        const value = pick(item)
        return typeof value === 'string' && value.trim() ? `(${index + 1}) ${value.trim()}` : ''
      })
      .filter(Boolean)
      .join(' ')
  const merged = groups.map((group) => {
    if (group.length === 1) return rows[group[0]].item
    const hits = group.map((k) => rows[k])
    const items = hits.map((h) => h.item)
    const start = Math.min(...hits.map((h) => h.start))
    const end = Math.max(...hits.map((h) => h.end))
    const level =
      items
        .map((i) => i.level)
        .filter((lv) => rank.includes(lv))
        .sort((a, b) => rank.indexOf(a) - rank.indexOf(b))[0] ?? items[0].level
    const comment = numbered(items, (it) => it.comment)
    return {
      id: items[0].id,
      level,
      quote: input[hits[0].field].slice(start, end),
      problem: numbered(items, (it) => it.problem),
      fix: numbered(items, (it) => it.fix),
      why: numbered(items, (it) => it.why),
      ...(comment ? { comment } : {}),
    }
  })
  return { ...input, selected: merged }
}
export function applyEdits(input, result) {
  const spans = locate(input)
  const { edits } = result
  if (Object.keys(result).length !== 1 || !Array.isArray(edits) || edits.length !== spans.length)
    throw Error('修改范围错误')
  const draft = { subject: input.subject, body: input.body }
  for (const { id, field, start, end } of spans) {
    const item = edits.find((e) => e.id === id)
    if (
      typeof item?.replacement !== 'string' ||
      Object.keys(item).length !== 2 ||
      (field === 'subject' && /[\r\n]/.test(item.replacement))
    )
      throw Error('替换无效')
    draft[field] = draft[field].slice(0, start) + item.replacement + draft[field].slice(end)
  }
  if (!draft.body.trim()) throw Error('正文不能为空')
  if (addsHeader(input.body, draft.body) || addsHeader(draft.body, input.body))
    throw Error('审核修改不可增删或更改邮件头')
  return draft
}
