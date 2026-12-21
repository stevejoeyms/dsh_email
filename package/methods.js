// 规则按用途复用。调整规则后内容摘要自动变化，旧轮不能拼接新结果。
export const dimensions = ['完整性', '准确性', '逻辑', '清晰', '得体', '商业风险']
import released from './methods.generated.js'
const planners = ['事实与待答事项', '立场与责任', '结构与表达']
const signal = {
  X02: /English|英文|英语|跨语言|英译|中译英|\b[a-z]+[ ,]+[a-z]+\b/i,
  X03: /邀请|称呼|头衔|改期|表态|催办|催促|拒绝|延期|推迟|请求|回绝|附和|会考虑|再考虑|礼貌|称谓|敬语|follow.up|decline|delay|consider|regards|invitat|invite|reschedul|postpone|revert|please|kindly|salutation|address as/i,
  X04: /\d|时区|金额|币种|周|工作日|百分|期限|月底|季节|换户|收款账户|汇率|税费|夏令时|春季|秋季|夏季|冬季|lakh|crore|days\b|明天|后天|day\b|week|month|currency|deadline|tomorrow|noon/i,
}
const region =
  /马来西亚|大马|马来亚|吉隆坡|新加坡|狮城|泰国|曼谷|东南亚|越南|印尼|印度尼西亚|indonesia|vietnam|malaysia|singapore|thailand|bangkok|kuala lumpur|\b(MYR|SGD|THB)\b/i
function applies(id, text) {
  if (
    id === 'X05' &&
    /佛历|\b(?:[sd][/]o|a[/][lp])\b|\b(Khun|Datuk|Dato|bin|binti|Singh|Kaur|WITA|WIB|WIT)\b/i.test(text)
  )
    return true
  if (id === 'X05')
    return (
      region.test(text) &&
      (signal.X03.test(text) ||
        signal.X04.test(text) ||
        /假期|确认|同意|跟进|安排|holiday|confirm|follow.up|noted/i.test(text))
    )
  return signal[id]?.test(text) ?? true
}
export function select(roles, input) {
  // 只用邮件相关文本触发场景，避免英文字段名、任务 ID、预设例句误触发。
  const content =
    typeof input === 'string'
      ? input
      : [
          input.lang,
          input.request,
          input.subject,
          input.body,
          input.draft,
          input.context,
          input.material,
          input.instruction,
          input.scene,
          input.sourceSubject,
          input.userPurpose,
          input.purpose,
          input.extra,
          input.comm?.role,
          input.comm?.note,
          input.comm?.region,
          ...(Array.isArray(input.selected)
            ? input.selected.flatMap((item) => [item.quote, item.comment])
            : [input.selected]),
          ...(input.supplements ?? []).map((n) => n.text),
          ...(input.answers ?? []).flatMap((n) => [n.q, n.answer]),
          ...(input.confirmed ?? []).map((n) => n.answer),
        ]
          .filter((v) => typeof v === 'string')
          .join('\n')
  const detailed = roles.some(
    (r) =>
      planners.includes(r) ||
      dimensions.includes(r) ||
      ['选区', '改稿', '风格提取', '风格调整', '风格学习', '试写'].includes(r),
  )
  return released
    .filter(({ id, roles: uses }) => uses.some((r) => roles.includes(r)) && applies(id, content))
    .map(({ id, summary, full }) => {
      const useDetail = detailed || (roles.includes('裁决') && ['R02', 'R03'].includes(id))
      return { id, section: useDetail ? 'detail' : 'summary', text: useDetail ? full : summary }
    })
}
export function groups(count) {
  if (count === 6) return dimensions.map((d) => [d])
  if (count === 3) return [dimensions.slice(0, 3), dimensions.slice(3, 5), dimensions.slice(5)]
  throw Error('分组无效')
}
