export type DiffPart = { type: 'same' | 'add' | 'del'; text: string }

const TOKEN = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]|[A-Za-z0-9'’]+|\s+|./g

export function diff(a: string, b: string): DiffPart[] {
  const x = a.match(TOKEN) ?? []
  const y = b.match(TOKEN) ?? []
  const n = x.length
  const m = y.length
  if (n * m > 4000000)
    return a === b
      ? [{ type: 'same', text: a }]
      : [
          { type: 'del', text: a },
          { type: 'add', text: b },
        ]
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out: DiffPart[] = []
  const push = (type: DiffPart['type'], text: string) => {
    const last = out[out.length - 1]
    if (last && last.type === type) last.text += text
    else out.push({ type, text })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      push('same', x[i])
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push('del', x[i++])
    else push('add', y[j++])
  }
  while (i < n) push('del', x[i++])
  while (j < m) push('add', y[j++])
  return out
}

export function changeCount(parts: DiffPart[]) {
  let c = 0
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k]
    if (p.type === 'same') continue
    if (p.type === 'add' && parts[k - 1]?.type === 'del') continue
    if (p.text.trim()) c++
  }
  return c
}
