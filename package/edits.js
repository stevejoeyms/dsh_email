import { addsHeader, routingOnly } from './preflight.js'
// 只信任本次请求的原稿和授权。模型没有设置位置、主题或整封正文的权限。
export function locate({ selected, subject, body }) {
  if (!Array.isArray(selected) || !selected.length || new Set(selected.map((i) => i.id)).size !== selected.length)
    throw Error('请选择修改项')
  if (selected.some(routingOnly)) throw Error('发送设置不参与正文修改')
  const spans = []
  for (const { id, quote } of selected) {
    if (!id || typeof quote !== 'string' || !quote.trim()) throw Error('无效引文')
    const hits = []
    for (const [field, text] of Object.entries({ subject, body })) {
      const start = text.indexOf(quote)
      if (start < 0) continue
      if (text.indexOf(quote, start + 1) >= 0) throw Error('引文重复，请手动选区修改')
      hits.push({ id, field, start, end: start + quote.length })
    }
    if (hits.length !== 1) throw Error('引文定位不唯一，请重新审核或手动选区修改')
    const hit = hits[0]
    if (spans.some((s) => s.field === hit.field && hit.start < s.end && s.start < hit.end))
      throw Error('引文重叠，请分次选择')
    spans.push(hit)
  }
  return spans.sort((a, b) => b.start - a.start)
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
