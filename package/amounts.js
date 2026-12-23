// Only supply arithmetic evidence. Whether the list is exhaustive is a semantic check.
export function amountChecks(body) {
  const checks = []
  for (const line of (body ?? '').split(/[。；;!?！？\n]|\.(?=\s|$)/)) {
    if (
      line.length > 500 ||
      /折扣|抵扣|优惠|减免|退款|部分|等费用|包括但不限|discount|refund|partial|[-−()（）]/i.test(line)
    )
      continue
    const amounts = [
      ...line.matchAll(
        /(?<![A-Za-z])([¥￥$€£]|USD|EUR|CNY|GBP)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d.]|,\d|\s*(?:%|万|亿|[kmb]\b|million|billion))/gi,
      ),
    ]
    if (amounts.length < 3 || new Set(amounts.map((m) => m[1].toUpperCase())).size !== 1) continue
    // If any amount used unsupported units or formatting, a partial sum would mislead.
    if ((line.match(/(?:[¥￥$€£]|\b[A-Z]{3}\b)\s*\d/gi) ?? []).length !== amounts.length) continue
    const total = amounts.filter((m) =>
      /(?:合计|总计|总额|总价|\btotal)\s*[:：]?\s*$/i.test(line.slice(0, m.index)),
    )
    if (total.length !== 1) continue
    const parts = amounts.filter((m) => m !== total[0])
    const sum = parts.reduce(
      (s, m) => s + BigInt(m[2].replaceAll(',', '')) * 100n + BigInt((m[3] || '').padEnd(2, '0')),
      0n,
    )
    checks.push({
      total: total[0][0],
      others: parts.map((m) => m[0]),
      sum: total[0][1] + sum / 100n + '.' + String(sum % 100n).padStart(2, '0'),
    })
    if (checks.length === 10) break
  }
  return checks
}

// A rate change can be described in points or relative to the initial rate.
export function rateChecks(body) {
  const checks = []
  const change =
    /(?:\bfrom\s+|从|由)\s*(\d+(?:\.\d+)?)\s*[%％]\s*(?:to|至|到|(?:上调|下调|升|降|提高|降低)(?:至|到))\s*(\d+(?:\.\d+)?)\s*[%％]/gi
  for (const [span, first, last] of (body ?? '').matchAll(change)) {
    const [a, b] = [Number(first), Number(last)]
    if (!(a > 0 && a <= 100 && b <= 100 && a !== b)) continue
    const points = Number((b - a).toFixed(8))
    if (!points) continue
    checks.push({ span, points, relativePercent: Number(((points * 100) / a).toFixed(6)) })
    if (checks.length === 10) break
  }
  return checks
}

// A collection deadline may be intentional. Pass the potential ambiguity to
// adjudication with the user's context rather than assuming an extension.
export function collectionRisk(body = '') {
  if (!/逾期|已过期|已到期|\boverdue\b|\bpast due\b/i.test(body)) return
  if (
    /未逾期|尚未到期|不构成.{0,8}(?:宽限|延期|展期)|原.{0,6}(?:期限|到期日).{0,6}(?:不变|不受影响)|已(?:获批|同意|批准|确认)(?:延期|展期)|not (?:yet )?overdue|without extending|does not (?:extend|change)/i.test(
      body,
    )
  )
    return
  const quote = body
    .split(/[。！？；;\n]|\.(?=\s|$)/)
    .map((s) => s.trim())
    .find(
      (s) =>
        !/预计|预期|计划何时|expect(?:ed)?|estimate/i.test(s) &&
        /(?:请|务必|并于|须于|应于).{0,55}(?:前|内|最晚|不迟于).{0,12}(?:付款|支付|结清|付清|汇款)|(?:please|must|kindly).{0,40}\b(?:pay|remit|settle|payment)\b.{0,40}\b(?:by|within|no later than)\b/i.test(
          s,
        ),
    )
  if (!quote) return
  return {
    level: 'confirm',
    quote,
    problem: '已逾期又另设付款时点，是否获准给予宽限？',
    why: '收件人可能将催告期限理解为原付款到期日顺延。',
    fix: '核实授权。若仅催收，明确原到期日不变，区分催告期限与合同义务。',
    options: [],
  }
}
