import { useMemo } from 'react'
import { diff } from './diff'

export default function DiffText({ a, b, className }: { a: string; b: string; className?: string }) {
  const parts = useMemo(() => diff(a, b), [a, b])
  return (
    <div className={`whitespace-pre-wrap ${className ?? ''}`}>
      {parts.map((p, i) =>
        p.type === 'same' ? (
          <span key={i}>{p.text}</span>
        ) : p.type === 'del' ? (
          <del key={i} className="rounded-[3px] bg-[var(--red-soft)] text-[#b4383c] decoration-[#e0484d]/60">
            {p.text}
          </del>
        ) : (
          <ins key={i} className="rounded-[3px] bg-[var(--green-soft)] text-[#17784c] no-underline">
            {p.text}
          </ins>
        ),
      )}
    </div>
  )
}
