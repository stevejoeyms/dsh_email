import { useState } from 'react'
import { Btn } from './ui'

const blank = /[_＿]{2,}|[—–―﹏]{2,}|-{3,}|[□▢]{1,}|[（(]\s*[）)]|[【\[]\s*(?:待填(?:写)?|请填写)?\s*[】\]]/u
export const needsInput = (value: string) => blank.test(value)

export function FillChoice({
  label,
  disabled,
  onConfirm,
  onCancel,
}: {
  label: string
  disabled?: boolean
  onConfirm: (v: string) => void
  onCancel: () => void
}) {
  const parts = label.split(blank)
  const [values, setValues] = useState(() => parts.slice(1).map(() => ''))
  const ready = !disabled && values.every((v) => v.trim() && !needsInput(v))
  const submit = () => {
    if (ready) onConfirm(parts.map((p, i) => p + (values[i]?.trim() ?? '')).join(''))
  }
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-[var(--wash)] p-2 text-[12px]">
      {values.map((v, i) => (
        <label key={i} className="block">
          {parts[i].replace(/^[，,；;、]\s*/, '') || '补充内容'}
          <input
            autoFocus={!i}
            disabled={disabled}
            value={v}
            onChange={(e) => setValues(values.map((x, j) => (j === i ? e.target.value : x)))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
            }}
            placeholder={'请填写第 ' + (i + 1) + ' 项'}
            className="mt-1 h-8 w-full rounded-md border border-[var(--line)] bg-white px-2 outline-none focus:border-[var(--accent)]"
          />
        </label>
      ))}
      {parts.at(-1)}
      <div className="flex justify-end gap-1">
        <Btn size="sm" onClick={onCancel}>
          取消填写
        </Btn>
        <Btn size="sm" variant="primary" disabled={!ready} onClick={submit}>
          确认填写
        </Btn>
      </div>
    </div>
  )
}
