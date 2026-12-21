// 只分流邮件头设置，保留误发、泄密、对象冲突等内容风险。
export function routingOnly({ problem = '', fix = '' }) {
  const detail = problem + ' ' + fix
  return (
    /抄送|密送|收件人栏|收件人字段|\b(?:cc|bcc)\b/i.test(detail) &&
    /未体现|未提及|没有体现|未写|未显示|未标|未见|未设置|漏设|遗漏抄送|缺少抄送|邮件头|抄送栏|发送时|添加抄送|加上抄送|抄送[：:]|missing cc|add (?:a )?cc/i.test(
      detail,
    ) &&
    !/泄露|敏感|保密|隐私|越权|错误|误发|冲突|不应抄送|禁止抄送|未经授权|confidential|privacy/i.test(detail)
  )
}
export function addsHeader(before, after) {
  const lines = (s) =>
    s
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^(?:[*_>*-]+\s*)?(?:to|cc|bcc|收件人?|抄送人?|密送人?)\s*[*_]*[:：]/i.test(l))
  const prior = lines(before)
  return lines(after).some((l) => {
    const i = prior.indexOf(l)
    if (i < 0) return true
    prior.splice(i, 1)
    return false
  })
}

// 保留否定词与条件，不把历史邮件头提取为新指令。
export function deliveryNote(sources) {
  const clauses = sources.flatMap((s) => (s ?? '').split(/[，。；;\n!?！？]/u))
  return [...new Set(clauses.map((s) => s.trim()).filter((s) => /抄送|密送|\b(?:bcc|cc)\b/i.test(s)))].join(' · ')
}
