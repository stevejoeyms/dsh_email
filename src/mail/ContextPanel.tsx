import { changeNote } from './context'
import { useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { useStore } from './store'
import { useEngine } from './engine'
import { AutoText, Btn, cx } from './ui'
import { BLOCK_META, newBlock, pendingChanges, withBlocks, WRITE_KINDS } from './blocks'
import type { CommContext, Task } from './types'

const COMM_FIELDS: { k: keyof CommContext; label: string; ph: string; opts?: string[] }[] = [
  { k: 'role', label: '收件人身份', ph: '如：客户采购负责人' },
  { k: 'familiarity', label: '熟悉程度', ph: '', opts: ['初次联系', '合作中', '很熟'] },
  { k: 'burden', label: '请求负担', ph: '', opts: ['轻', '中', '重'] },
  { k: 'region', label: '国家或地区', ph: '留空则不做推断' },
  { k: 'note', label: '补充说明', ph: '如：对方偏好简短邮件' },
]

export default function ContextPanel({ task }: { task: Task }) {
  const { patchTask } = useStore()
  const { runReview } = useEngine()
  const [comm, setComm] = useState(false)

  const u = task.understanding
  const patch = (fn: (t: Task) => Task) => patchTask(task.id, fn)

  const confirmed = (
    <>
      {!!task.supplements?.length && (
        <Section title="本封邮件的补充">
          {task.supplements.map((n) => (
            <div key={n.id} className="mb-3 text-[12px] text-[var(--ink-2)]">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate" title={n.source}>
                  {n.source}
                </span>
                <Btn onClick={() => patch((t) => changeNote(t, n, '', true))}>撤回</Btn>
              </div>
              <AutoText
                value={n.text}
                onChange={(v) => patch((t) => changeNote(t, n, v))}
                className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-6"
              />
            </div>
          ))}
        </Section>
      )}
      {!!task.confirmed?.length && (
        <Section title="沿用的审核答案">
          {task.confirmed.map((f, index) => (
            <div key={index} className="mb-2 text-xs">
              {f.question}
              <div className="flex items-center gap-1">
                <AutoText
                  className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-6"
                  value={f.answer}
                  onChange={(value) =>
                    patch((t) => ({
                      ...t,
                      confirmed: t.confirmed?.map((x, i) => (i === index ? { ...x, answer: value } : x)),
                    }))
                  }
                />
                <Btn
                  onClick={() => patch((t) => ({ ...t, confirmed: t.confirmed?.filter((_, i) => i !== index) }))}
                >
                  撤回
                </Btn>
              </div>
            </div>
          ))}
        </Section>
      )}
    </>
  )
  if (task.kind === 'review')
    return (
      <div className="space-y-6 px-5 py-5">
        {confirmed}
        <Section title="补充事实或背景">
          <AutoText
            value={task.context}
            onChange={(v) => patch((t) => ({ ...t, context: v }))}
            minRows={3}
            placeholder="例如：测试还没跑完，通过后才能发布"
            className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-6"
          />
          <Btn
            variant="outline"
            size="sm"
            className="mt-2"
            disabled={!!task.finalized?.active || !!task.runId}
            onClick={() => {
              void runReview(task.id)
            }}
          >
            按新背景重新审核
          </Btn>
        </Section>
        <Section title="原始输入">
          <pre className="whitespace-pre-wrap rounded-lg bg-[var(--wash)] p-3 font-sans text-[12px] leading-5 text-[var(--ink-2)]">
            {task.original || task.draft || '（空）'}
          </pre>
        </Section>
      </div>
    )

  if (!u && task.error) return <Inputs task={task} />
  if (!u && task.align)
    return (
      <div className="space-y-5 px-5 py-5">
        <Inputs task={task} />
        {confirmed}
      </div>
    )
  if (!u)
    return (
      <div className="space-y-4 px-5 py-6">
        {[60, 90, 75].map((w, i) => (
          <div key={i} className="skeleton h-3.5" style={{ width: `${w}%` }} />
        ))}
      </div>
    )

  return (
    <div className="space-y-5 px-5 py-5">
      <Inputs task={task} />
      {confirmed}
      <details className="text-xs text-[var(--ink-3)]">
        <summary>初始材料</summary>
        <pre className="whitespace-pre-wrap">{task.original}</pre>
      </details>

      <Section title="目的" note={pendingChanges(task).includes('目的') ? '已更正，重新生成后生效' : undefined}>
        <AutoText
          value={u.purpose}
          onChange={(v) =>
            patch((t) =>
              t.understanding ? { ...t, userPurpose: v, understanding: { ...t.understanding, purpose: v } } : t,
            )
          }
          className="-mx-2 rounded-md px-2 py-1 text-[14px] leading-6 hover:bg-black/[0.03] focus:bg-white focus:shadow-[inset_0_0_0_1px_var(--line)]"
        />
      </Section>

      {u.people.length > 0 && (
        <Section title="对象">
          <div className="flex flex-wrap gap-1.5">
            {u.people.map((p) => (
              <span key={p.name} className="rounded-md border border-[var(--line)] bg-white px-2 py-1 text-[12px]">
                {p.name}
                <span className="ml-1 text-[var(--ink-3)]">{p.role}</span>
              </span>
            ))}
          </div>
        </Section>
      )}

      {u.facts.map((f) => (
        <Section key={f.label} title={f.label}>
          <ul className="space-y-1 text-[13px] leading-6">
            {f.items.map((it) => (
              <li key={it} className="flex gap-2">
                <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[var(--ink-4)]" />
                {it}
              </li>
            ))}
          </ul>
        </Section>
      ))}

      {task.clarify?.items.some((it) => it.answer !== undefined && it.answer !== '跳过') && (
        <Section title="已确认">
          <div className="space-y-1.5 text-[13px]">
            {task.clarify.items
              .filter((it) => it.answer !== undefined && it.answer !== '跳过')
              .map((it) => (
                <div key={it.id} className="leading-5">
                  <span className="text-[var(--ink-3)]">{it.q.replace('？', '')}：</span>
                  <AutoText
                    label={it.q}
                    className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[13px] leading-6"
                    value={it.answer ?? ''}
                    onChange={(value) =>
                      patch((t) => ({
                        ...t,
                        clarify: {
                          items: t.clarify!.items.map((x) => (x.id === it.id ? { ...x, answer: value } : x)),
                        },
                      }))
                    }
                  />
                  <Btn
                    onClick={() =>
                      patch((t) => ({ ...t, clarify: { items: t.clarify!.items.filter((x) => x.id !== it.id) } }))
                    }
                  >
                    撤回
                  </Btn>
                </div>
              ))}
          </div>
        </Section>
      )}

      {u.cleaned && (
        <div className="border-t border-[var(--line)] pt-4 text-[12px] text-[var(--ink-3)]">{u.cleaned}</div>
      )}

      <div className="border-t border-[var(--line)] pt-3">
        <button
          onClick={() => setComm(!comm)}
          className="flex w-full items-center text-[12px] font-medium text-[var(--ink-2)]"
        >
          沟通背景
          <span className="ml-1.5 font-normal text-[var(--ink-4)]">可选</span>
          <ChevronDown className={cx('ml-auto size-3.5 transition-transform', comm && 'rotate-180')} />
        </button>
        {comm && (
          <div className="pop mt-3 space-y-2.5">
            {COMM_FIELDS.map((f) => (
              <div key={f.k} className="flex items-center gap-3 text-[12px]">
                <span className="w-20 shrink-0 text-[var(--ink-3)]">{f.label}</span>
                {f.opts ? (
                  <div className="flex gap-1">
                    {f.opts.map((o) => (
                      <button
                        key={o}
                        onClick={() =>
                          patch((t) => ({ ...t, comm: { ...t.comm, [f.k]: t.comm[f.k] === o ? '' : o } }))
                        }
                        className={cx(
                          'h-6 rounded-md border px-2 text-[12px] transition-colors',
                          task.comm[f.k] === o
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-[var(--line)] bg-white hover:bg-[var(--wash)]',
                        )}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    value={task.comm[f.k]}
                    onChange={(e) => patch((t) => ({ ...t, comm: { ...t.comm, [f.k]: e.target.value } }))}
                    placeholder={f.ph}
                    className="h-7 min-w-0 flex-1 rounded-md border border-[var(--line)] bg-white px-2 text-[12px] outline-none placeholder:text-[var(--ink-4)]"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-medium text-[var(--ink-3)]">{title}</div>
      {children}
      {note && <div className="mt-1 text-[11px] text-[var(--ink-4)]">{note}</div>}
    </div>
  )
}

/** 撰写任务的输入：写作要求 + 可多份的材料，修改后由左侧提示统一重新生成 */
function Inputs({ task }: { task: Task }) {
  const { patchTask } = useStore()
  const [open, setOpen] = useState(false)
  const blocks = task.blocks ?? []
  const set = (bs: typeof blocks) => patchTask(task.id, (t) => withBlocks(t, bs))
  const count = blocks.length + (task.request.trim() ? 1 : 0)
  const addable = WRITE_KINDS.filter((k) => !(BLOCK_META[k].single && blocks.some((b) => b.kind === k)))
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center px-3.5 py-2.5 text-[12px]">
        <span className="font-medium text-[var(--ink-2)]">要求与材料</span>
        <span className="ml-1.5 tabular-nums text-[var(--ink-4)]">{count} 项</span>
        <span className="ml-auto text-[var(--ink-3)]">{open ? '收起' : '查看与补充'}</span>
        <ChevronDown
          className={cx('ml-1 size-3.5 text-[var(--ink-3)] transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="pop space-y-2.5 border-t border-[var(--line)] px-3.5 pb-3.5 pt-3">
          <div>
            <div className="mb-1 text-[11px] text-[var(--ink-3)]">写作要求</div>
            <AutoText
              value={task.request}
              onChange={(v) => patchTask(task.id, (t) => ({ ...t, request: v }))}
              placeholder="这封邮件要做什么"
              className="rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[12px] leading-5"
            />
          </div>
          {blocks.map((b) => {
            const M = BLOCK_META[b.kind]
            return (
              <div key={b.id}>
                <div className="mb-1 flex items-center gap-1 text-[11px] text-[var(--ink-3)]">
                  {M.label}
                  <button
                    onClick={() => set(blocks.filter((x) => x.id !== b.id))}
                    className="ml-auto rounded p-0.5 hover:bg-black/5"
                    aria-label={`移除${M.label}`}
                  >
                    <X className="size-3" />
                  </button>
                </div>
                <AutoText
                  value={b.text}
                  onChange={(v) => set(blocks.map((x) => (x.id === b.id ? { ...x, text: v } : x)))}
                  placeholder={M.ph}
                  className="thin-scroll max-h-40 !overflow-y-auto rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[12px] leading-5"
                />
              </div>
            )
          })}
          <div className="flex flex-wrap gap-1 pt-1">
            {addable.map((k) => (
              <button
                key={k}
                onClick={() => set([...blocks, newBlock(k)])}
                title={BLOCK_META[k].hint}
                className="h-6 rounded-full border border-transparent bg-[var(--wash)] px-2 text-[11px] text-[var(--ink-2)] transition-colors hover:border-[#d5dae3] hover:text-[var(--ink)]"
              >
                + {BLOCK_META[k].label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
