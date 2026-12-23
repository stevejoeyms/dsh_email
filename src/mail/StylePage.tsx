import { useState } from 'react'
import { X } from 'lucide-react'
import { useStore } from './store'
import { AutoText, Btn, cx, Spinner, timeLabel } from './ui'
import { AutoTextFocus } from './Home'
import { RULE_KEYS, SAMPLE_EMAILS, TRIAL_SCENES } from './data'
import type { Lang, StyleCard, StyleExample, StyleRule } from './types'

import { styleCall } from '../rpc'
import { selectStyleExamples } from './engine'

export default function StylePage({ focus }: { focus?: string }) {
  const { styles, setStyles, settings, toast } = useStore()
  const saved = styles.find((s) => s.kind === 'mine')
  const [sel, setSel] = useState(focus ?? 'mine')
  const [pending, setPending] = useState<StyleCard | null>(null)
  const [edits, setEdits] = useState<Record<string, StyleRule[]>>({})
  const [exampleEdits, setExampleEdits] = useState<Record<string, StyleExample[]>>({})
  const [newExText, setNewExText] = useState('')
  const [newExLang, setNewExLang] = useState<Lang>('中文')
  const [newExScene, setNewExScene] = useState('')
  const [newExKey, setNewExKey] = useState('')
  const [importing, setImporting] = useState(false)
  const [tab, setTab] = useState<'card' | 'trial'>('card')
  const [trialCompare, setTrialCompare] = useState(false)
  const [hl, setHl] = useState<string[]>([])
  const [nl, setNl] = useState('')

  const card: StyleCard | undefined = sel === 'mine' ? (pending ?? saved) : styles.find((s) => s.id === sel)
  const rules = card ? (sel === 'mine' ? card.rules : (edits[sel] ?? card.rules)) : []
  const examples = sel === 'mine' ? (card?.examples ?? []) : (exampleEdits[sel] ?? card?.examples ?? [])
  const dirty = sel === 'mine' ? !!pending : !!edits[sel] || !!exampleEdits[sel]
  const mineCard = pending ?? saved
  const mineMeta =
    pending && !saved
      ? '未保存'
      : `${mineCard?.samples ?? 10} 封样本${mineCard?.examples?.length ? ` · 保存示例 ${mineCard.examples.length} 个` : ''}`
  const showImport = sel === 'mine' && (importing || !card)

  const setRules = (next: StyleRule[]) => {
    if (!card) return
    if (sel === 'mine') setPending({ ...card, rules: next })
    else setEdits((e) => ({ ...e, [sel]: next }))
  }
  const updateRule = (key: string, text: string) =>
    setRules(rules.map((r) => (r.key === key ? { ...r, text } : r)))

  const setExamples = (next: StyleExample[]) => {
    if (!card) return
    if (sel === 'mine') setPending({ ...card, examples: next })
    else if (card.kind === 'custom') setExampleEdits((e) => ({ ...e, [sel]: next }))
    else if (card.kind === 'preset')
      setStyles((s) => s.map((x) => (x.id === card.id ? { ...x, examples: next } : x)))
  }
  const updateExample = (id: string, patch: Partial<StyleExample>) =>
    setExamples(examples.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)))
  const removeExample = (id: string) => setExamples(examples.filter((ex) => ex.id !== id))
  const addExample = () => {
    const text = newExText.trim()
    if (!text || !card || card.kind === 'preset') return
    setExamples([
      ...examples,
      {
        id: crypto.randomUUID(),
        text,
        lang: newExLang,
        scene: newExScene.trim(),
        ...(newExKey ? { key: newExKey } : {}),
        enabled: true,
      },
    ])
    setNewExText('')
    setNewExScene('')
    setNewExKey('')
  }

  const flash = (keys: string[]) => {
    setHl(keys)
    window.setTimeout(() => setHl([]), 2400)
  }

  const [tuning, setTuning] = useState(false)
  const applyNl = async () => {
    if (!nl.trim() || tuning) return
    setTuning(true)
    try {
      const out = await styleCall(settings, 'tune', { rules, instruction: nl })
      setRules(out.rules)
      flash(out.rules.map((r: StyleRule) => r.key))
      setNl('')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setTuning(false)
    }
  }

  const copyAsCustom = (from: StyleCard, rs: StyleRule[], name?: string, exs?: StyleExample[]) => {
    const id = `custom-${Date.now()}`
    setStyles((s) => [
      ...s,
      {
        id,
        name: name ?? `${from.name}（副本）`,
        kind: 'custom',
        desc: `基于「${from.name}」`,
        rules: rs,
        examples: (exs ?? from.examples)?.map(({ id: exId, text, lang, scene, key, enabled }) => ({
          id: exId,
          text,
          lang,
          scene,
          ...(key ? { key } : {}),
          enabled,
        })),
        savedAt: Date.now(),
      },
    ])
    setEdits((e) => {
      const n = { ...e }
      delete n[from.id]
      return n
    })
    setExampleEdits((e) => {
      const n = { ...e }
      delete n[from.id]
      return n
    })
    setSel(id)
    toast('已另存为自定义风格，原版保持不变')
  }

  const save = () => {
    if (!card) return
    if (sel === 'mine' && pending) {
      const next = { ...pending, examples: pending.examples ?? saved?.examples, savedAt: Date.now() }
      setStyles((s) => (saved ? s.map((x) => (x.kind === 'mine' ? next : x)) : [next, ...s]))
      setPending(null)
      toast('已保存「我的风格」。默认风格没有改变，撰写时可直接选用')
    } else if (card.kind === 'preset') copyAsCustom(card, rules, undefined, examples)
    else {
      setStyles((s) =>
        s.map((x) => (x.id === card.id ? { ...x, rules, examples: exampleEdits[sel] ?? x.examples, savedAt: Date.now() } : x)),
      )
      setEdits((e) => {
        const n = { ...e }
        delete n[sel]
        return n
      })
      setExampleEdits((e) => {
        const n = { ...e }
        delete n[sel]
        return n
      })
      toast('已保存')
    }
  }

  const list = (kind: StyleCard['kind']) => styles.filter((s) => s.kind === kind)

  return (
    <div className="flex h-full">
      <aside className="thin-scroll w-60 shrink-0 overflow-y-auto border-r border-[var(--line)] px-3 py-4">
        <Group title="个人">
          {saved || pending ? (
            <Item
              active={sel === 'mine'}
              onClick={() => setSel('mine')}
              name="我的风格"
              meta={mineMeta}
              isDefault={settings.style === 'mine'}
            />
          ) : (
            <button
              onClick={() => setSel('mine')}
              className={cx(
                'flex h-9 w-full items-center rounded-lg px-2.5 text-[13px] text-[var(--accent-ink)]',
                sel === 'mine' ? 'bg-[var(--accent-soft)] font-medium' : 'hover:bg-[var(--wash)]',
              )}
            >
              + 从样本创建
            </button>
          )}
        </Group>
        <Group title="通用预设">
          {list('preset').map((s) => (
            <Item
              key={s.id}
              active={sel === s.id}
              onClick={() => setSel(s.id)}
              name={s.name}
              meta={edits[s.id] ? '已修改' : undefined}
              isDefault={settings.style === s.id}
            />
          ))}
        </Group>
        <Group title="自定义">
          {list('custom').length ? (
            list('custom').map((s) => (
              <Item
                key={s.id}
                active={sel === s.id}
                onClick={() => setSel(s.id)}
                name={s.name}
                isDefault={settings.style === s.id}
              />
            ))
          ) : (
            <p className="px-2.5 text-[12px] leading-5 text-[var(--ink-4)]">从已有风格复制并命名</p>
          )}
        </Group>
      </aside>

      <section inert={tuning} className="thin-scroll min-w-0 flex-1 overflow-y-auto">
        <div
          className={cx(
            'mx-auto px-8 py-8 transition-[max-width] duration-200',
            card?.kind === 'mine' && tab === 'trial' && trialCompare ? 'max-w-[980px]' : 'max-w-[760px]',
          )}
        >
          {showImport ? (
            <ImportView
              hasSaved={!!saved}
              onCancel={() => setImporting(false)}
              onDone={(n, extracted, candidates) => {
                setPending({
                  id: 'mine',
                  name: '我的风格',
                  kind: 'mine',
                  desc: `基于 ${n} 封样本`,
                  rules: extracted,
                  samples: n,
                  examples: (candidates ?? []).map((c) => ({
                    ...c,
                    id: crypto.randomUUID(),
                    enabled: true,
                  })),
                })
                setImporting(false)
                setTab('card')
                toast(`示例提取 ${(candidates ?? []).length} 条`)
              }}
            />
          ) : card ? (
            <>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {card.kind === 'custom' ? (
                      <input
                        value={card.name}
                        onChange={(e) =>
                          setStyles((s) => s.map((x) => (x.id === card.id ? { ...x, name: e.target.value } : x)))
                        }
                        className="min-w-0 bg-transparent text-[18px] font-semibold tracking-tight outline-none"
                      />
                    ) : (
                      <h2 className="text-[18px] font-semibold tracking-tight">{card.name}</h2>
                    )}
                    {pending && sel === 'mine' && (
                      <span className="rounded bg-[#fff4e0] px-1.5 py-0.5 text-[11px] text-[var(--amber-ink)]">
                        未保存
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[12px] tabular-nums text-[var(--ink-3)]">
                    {card.desc}
                    {card.savedAt && !pending ? ` · ${timeLabel(card.savedAt)} 保存` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {sel === 'mine' && (
                    <Btn size="sm" onClick={() => setImporting(true)}>
                      重新导入
                    </Btn>
                  )}
                  <Btn size="sm" onClick={() => copyAsCustom(card, rules, undefined, examples)}>
                    复制为自定义
                  </Btn>
                  <Btn size="sm" variant="primary" disabled={!dirty} onClick={save}>
                    {card.kind === 'preset' ? '另存为自定义' : '保存'}
                  </Btn>
                </div>
              </div>

              {card.kind === 'mine' && (
                <div className="mt-6 flex gap-1 border-b border-[var(--line)]">
                  {(
                    [
                      ['card', '风格卡'],
                      ['trial', '试写'],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      onClick={() => setTab(k)}
                      className={cx(
                        'relative h-9 px-2.5 text-[13px]',
                        tab === k ? 'font-medium' : 'text-[var(--ink-3)] hover:text-[var(--ink)]',
                      )}
                    >
                      {l}
                      {tab === k && (
                        <span className="absolute inset-x-2.5 -bottom-px h-[2px] rounded-full bg-[var(--ink)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {card.kind === 'mine' && tab === 'trial' ? (
                <Trial
                  rules={rules}
                  styleCard={card}
                  compare={trialCompare}
                  onCompareChange={setTrialCompare}
                  onProposals={(ps) => {
                    const next = rules.map((r) => {
                      const add = ps.filter((p) => p.key === r.key).map((p) => p.text)
                      return add.length ? { ...r, text: `${r.text}\n${add.join('\n')}` } : r
                    })
                    setRules(next)
                    flash(ps.map((p) => p.key))
                    setTab('card')
                    toast('已加入风格卡，保存后生效')
                  }}
                />
              ) : (
                <>
                  <div className="mt-4 divide-y divide-[var(--line)]">
                    {RULE_KEYS.map((k) => {
                      const r = rules.find((x) => x.key === k)
                      return (
                        <div
                          key={k}
                          className={cx(
                            'flex gap-6 py-3.5 transition-colors duration-700',
                            hl.includes(k) && 'bg-[#f2f5ff]',
                          )}
                        >
                          <div className="w-20 shrink-0 pt-1 text-[12px] text-[var(--ink-3)]">{k}</div>
                          <AutoText
                            value={r?.text ?? ''}
                            onChange={(v) => updateRule(k, v)}
                            placeholder="未设定"
                            className="-mx-2 rounded-md px-2 py-1 text-[14px] leading-[1.75] hover:bg-black/[0.025] focus:bg-white focus:shadow-[inset_0_0_0_1px_var(--line)]"
                          />
                        </div>
                      )
                    })}
                  </div>
                  {(card.kind !== 'preset' || examples.length > 0) && (
                    <div className="mt-6">
                      <div className="mb-2 text-[11px] font-medium text-[var(--ink-3)]">
                        {card.kind === 'preset' ? '公共规范参考示例' : '表达示例'}
                      </div>
                      {card.kind === 'preset' && (
                        <p className="mb-2 text-[12px] leading-5 text-[var(--ink-4)]">
                          提炼自公开写作标准，供结构节奏参考，非本人风格、非事实或承诺。
                        </p>
                      )}
                      {card.kind === 'mine' && !examples.length && (
                        <p className="text-[12px] leading-5 text-[var(--ink-4)]">
                          暂无表达示例，仅使用风格规则。可重新导入或在下方手动添加。
                        </p>
                      )}
                      <div className="space-y-2">
                        {examples.map((ex) => (
                          <div
                            key={ex.id}
                            className="rounded-xl border border-[var(--line)] bg-white px-3.5 py-3"
                          >
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--ink-3)]">
                              <span>{ex.lang}</span>
                              {ex.scene && <span>{ex.scene}</span>}
                              {ex.key && <span>{ex.key}</span>}
                              {ex.source && <span className="text-[var(--ink-4)]">{ex.source}</span>}
                              <Btn
                                size="sm"
                                variant={ex.enabled ? 'subtle' : 'ghost'}
                                onClick={() => updateExample(ex.id, { enabled: !ex.enabled })}
                              >
                                {ex.enabled ? '已启用' : '已停用'}
                              </Btn>
                              {card.kind !== 'preset' && (
                                <button
                                  type="button"
                                  onClick={() => removeExample(ex.id)}
                                  aria-label="删除示例"
                                  className="ml-auto rounded p-1 text-[var(--ink-3)] hover:bg-black/5 hover:text-[var(--ink)]"
                                >
                                  <X className="size-3.5" />
                                </button>
                              )}
                            </div>
                            {card.kind === 'preset' ? (
                              <p className="whitespace-pre-wrap text-[13px] leading-6">{ex.text}</p>
                            ) : (
                              <AutoText
                                value={ex.text}
                                onChange={(v) => updateExample(ex.id, { text: v })}
                                className="rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[13px] leading-6"
                              />
                            )}
                            {card.kind !== 'preset' && (
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <input
                                  value={ex.scene}
                                  onChange={(e) => updateExample(ex.id, { scene: e.target.value })}
                                  placeholder="适用场景"
                                  aria-label="示例场景"
                                  className="h-7 min-w-0 flex-1 rounded-lg bg-[var(--wash)] px-2 text-[12px] outline-none placeholder:text-[var(--ink-4)]"
                                />
                                <select
                                  value={ex.key ?? ''}
                                  onChange={(e) =>
                                    updateExample(ex.id, { key: e.target.value || undefined })
                                  }
                                  aria-label="关联习惯键"
                                  className="h-7 rounded-lg bg-[var(--wash)] px-1.5 text-[12px] outline-none"
                                >
                                  <option value="">未关联</option>
                                  {RULE_KEYS.map((k) => (
                                    <option key={k} value={k}>
                                      {k}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                      {card.kind !== 'preset' && (
                        <div className="mt-3 space-y-2.5 rounded-xl border border-dashed border-[#d9dce2] px-3.5 py-3">
                          <AutoText
                            value={newExText}
                            onChange={setNewExText}
                            placeholder="粘贴一段本人写过的表达…"
                            className="rounded-lg bg-[var(--wash)] px-2.5 py-1.5 text-[13px] leading-6"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <div className="flex rounded-lg bg-[var(--wash)] p-0.5">
                              {(['中文', 'English'] as Lang[]).map((l) => (
                                <button
                                  key={l}
                                  type="button"
                                  onClick={() => setNewExLang(l)}
                                  aria-pressed={newExLang === l}
                                  className={cx(
                                    'rounded-md px-2.5 py-0.5 text-[12px]',
                                    newExLang === l ? 'bg-white text-[var(--ink)] shadow-sm' : '',
                                  )}
                                >
                                  {l}
                                </button>
                              ))}
                            </div>
                            <input
                              value={newExScene}
                              onChange={(e) => setNewExScene(e.target.value)}
                              placeholder="适用场景（可选）"
                              aria-label="新增示例场景"
                              className="h-7 min-w-0 flex-1 rounded-lg bg-[var(--wash)] px-2 text-[12px] outline-none placeholder:text-[var(--ink-4)]"
                            />
                            <select
                              value={newExKey}
                              onChange={(e) => setNewExKey(e.target.value)}
                              aria-label="新增示例关联习惯键"
                              className="h-7 rounded-lg bg-[var(--wash)] px-1.5 text-[12px] outline-none"
                            >
                              <option value="">未关联</option>
                              {RULE_KEYS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                            <Btn size="sm" variant="primary" disabled={!newExText.trim()} onClick={addExample}>
                              添加
                            </Btn>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-5 flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] pl-3.5 pr-1 focus-within:border-[#c9d2fb]">
                    <input
                      value={nl}
                      onChange={(e) => setNl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && applyNl()}
                      placeholder="用一句话调整风格，例如：英文邮件少用被动语态"
                      className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--ink-4)]"
                    />
                    <Btn size="sm" onClick={applyNl} disabled={tuning || !nl.trim()}>
                      调整
                    </Btn>
                  </div>
                </>
              )}
            </>
          ) : null}
        </div>
      </section>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-1 px-2.5 text-[11px] font-medium text-[var(--ink-3)]">{title}</div>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}

function Item({
  active,
  onClick,
  name,
  meta,
  isDefault,
}: {
  active: boolean
  onClick: () => void
  name: string
  meta?: string
  isDefault?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px]',
        active ? 'bg-black/[0.05] font-medium' : 'hover:bg-[var(--wash)]',
      )}
    >
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {isDefault && <span className="text-[11px] font-normal text-[var(--ink-4)]">默认</span>}
      {meta && <span className="text-[11px] font-normal tabular-nums text-[var(--ink-3)]">{meta}</span>}
    </button>
  )
}

function ImportView({
  hasSaved,
  onDone,
  onCancel,
}: {
  hasSaved: boolean
  onDone: (
    n: number,
    extracted: StyleRule[],
    examples: { text: string; lang: Lang; scene: string; key?: string }[],
  ) => void
  onCancel: () => void
}) {
  const { settings, toast } = useStore()
  const [mails, setMails] = useState<{ id: number; text: string }[]>(() => [{ id: 1, text: '' }])
  const [focusId, setFocusId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const filled = mails.filter((m) => m.text.trim())
  const n = filled.length
  const add = () => {
    const id = Date.now()
    setMails((ms) => [...ms, { id, text: '' }])
    setFocusId(id)
  }
  return (
    <div className="rise">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[18px] font-semibold tracking-tight">导入个人邮件样本</h2>
        <span className="text-[12px] tabular-nums text-[var(--ink-3)]">
          已添加 <b className="font-medium text-[var(--ink)]">{n}</b> 封 · 建议约 10 封
        </span>
      </div>
      <p className="mt-1.5 text-[13px] leading-6 text-[var(--ink-3)]">
        只粘贴获授权的本人邮件。提取会调用模型，可能远程处理。插件不保存样本原文。
      </p>
      {hasSaved && (
        <p className="mt-2 text-[12px] text-[var(--amber-ink)]">重新导入在保存前不会覆盖现有的风格卡。</p>
      )}

      <div inert={busy} className="mt-5 space-y-3">
        {mails.map((m, i) => {
          const quoted = /^>|wrote:|原始邮件/m.test(m.text)
          return (
            <div
              key={m.id}
              className="group rounded-xl border border-[var(--line)] bg-white px-4 py-3 transition-colors focus-within:border-[#c9d2fb]"
            >
              <div className="mb-1.5 flex items-center text-[12px] text-[var(--ink-4)]">
                <span>样本 {i + 1}</span>
                {quoted && <span className="ml-2 text-[var(--ink-3)]">含引用，提取时自动跳过</span>}
                {mails.length > 1 && (
                  <button
                    onClick={() => setMails((ms) => ms.filter((x) => x.id !== m.id))}
                    className="invisible ml-auto rounded p-0.5 text-[var(--ink-3)] hover:bg-black/5 hover:text-[var(--ink)] group-hover:visible"
                    aria-label="移除这封"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <AutoTextFocus
                autoFocus={focusId === m.id}
                onFocused={() => setFocusId(null)}
                value={m.text}
                onChange={(v) => setMails((ms) => ms.map((x) => (x.id === m.id ? { ...x, text: v } : x)))}
                minRows={3}
                placeholder="粘贴一封你写过的邮件…"
                className="thin-scroll max-h-56 !overflow-y-auto text-[13px] leading-6"
              />
            </div>
          )
        })}
        <button
          onClick={add}
          className="flex h-10 w-full items-center justify-center rounded-xl border border-dashed border-[#d9dce2] text-[13px] text-[var(--ink-3)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 hover:text-[var(--accent-ink)]"
        >
          + 添加一封
        </button>
      </div>

      <div className="mt-5 flex items-center gap-2">
        {n === 0 && (
          <Btn size="sm" onClick={() => setMails(SAMPLE_EMAILS.map((text, id) => ({ id, text })))}>
            填入示例（10 封）
          </Btn>
        )}
        <span className="ml-auto" />
        {hasSaved && (
          <Btn size="sm" onClick={onCancel}>
            取消
          </Btn>
        )}
        <Btn
          variant="primary"
          disabled={n < 1 || busy}
          onClick={() => {
            setBusy(true)
            const samples = filled
              .map((m) =>
                m.text
                  .split(
                    /^(?:On .+ wrote:|.*写道[：:]|[- ]*原始邮件|[- ]*Original Message|From:|发件人[：:])/im,
                  )[0]
                  .replace(/^\s*>.*$/gm, '')
                  .trim(),
              )
              .filter(Boolean)
            if (!samples.length) {
              setBusy(false)
              toast('未找到本人撰写的段落')
              return
            }
            styleCall(settings, 'extract', { samples })
              .then((out) => onDone(samples.length, out.rules, out.examples ?? []))
              .catch((e) => toast(e.message))
              .finally(() => setBusy(false))
          }}
        >
          {busy && <Spinner />}
          {busy ? '正在提炼…' : '生成风格卡'}
        </Btn>
      </div>
    </div>
  )
}

function Trial({
  rules,
  styleCard,
  compare,
  onCompareChange,
  onProposals,
}: {
  rules: StyleRule[]
  styleCard: StyleCard | undefined
  compare: boolean
  onCompareChange: (v: boolean) => void
  onProposals: (ps: StyleRule[]) => void
}) {
  const [scene, setScene] = useState<string | null>(null)
  const [lang, setLang] = useState<Lang>('English')
  const [orig, setOrig] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [props, setProps] = useState<(StyleRule & { before: string; after: string })[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [usedCount, setUsedCount] = useState(0)

  const { settings, toast } = useStore()
  const [standard, setStandard] = useState('')
  const [custom, setCustom] = useState('')
  const [instruction, setInstruction] = useState('')
  const [edits, setEdits] = useState<string[]>([])
  const run = async (s: string, l: Lang = lang) => {
    if (busy || !s.trim()) return
    setBusy(true)
    try {
      const pickedExamples = selectStyleExamples(styleCard, l, s)
      const input = { scene: s, lang: l, glossary: settings.glossary }
      const [mine, base] = await Promise.all([
        styleCall(settings, 'trial', { ...input, rules, styleExamples: pickedExamples }),
        styleCall(settings, 'trial', input),
      ])
      setUsedCount(pickedExamples.length)
      setScene(s)
      setLang(l)
      setOrig(mine.body)
      setDraft(mine.body)
      setStandard(base.body)
      setEdits([])
      setInstruction('')
      setProps(null)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function adjust() {
    if (busy || !instruction.trim()) return
    setBusy(true)
    try {
      const pickedExamples = selectStyleExamples(styleCard, lang, scene ?? '')
      const out = await styleCall(settings, 'trial', {
        rules,
        scene,
        lang,
        draft,
        instruction,
        styleExamples: pickedExamples,
      })
      setUsedCount(pickedExamples.length)
      setDraft(out.body)
      setEdits([...edits, instruction])
      setInstruction('')
      setProps(null)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const edited = draft !== orig && !!orig

  return (
    <div className="rise mt-5">
      <div className="flex flex-wrap gap-1.5">
        {TRIAL_SCENES.map((s) => (
          <button
            key={s}
            onClick={() => run(s)}
            className={cx(
              'h-6 rounded-full border px-2.5 text-[12px] transition-colors',
              scene === s
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--line)] text-[var(--ink-2)] hover:bg-[var(--wash)]',
            )}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3 text-[12px] text-[var(--ink-3)]">
        <div className="flex rounded-lg bg-[var(--wash)] p-0.5">
          {(['中文', 'English'] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => {
                if (scene) void run(scene, l)
                else setLang(l)
              }}
              className={cx('rounded-md px-2.5 py-0.5', lang === l ? 'bg-white text-[var(--ink)] shadow-sm' : '')}
            >
              {l}
            </button>
          ))}
        </div>
        <button
          onClick={() => onCompareChange(!compare)}
          className={cx(
            'flex items-center gap-1 rounded-md px-2 py-0.5',
            compare ? 'text-[var(--accent-ink)]' : 'hover:text-[var(--ink)]',
          )}
        >
          对照「标准」
        </button>
      </div>

      <div className="mt-3 flex gap-3">
        <AutoText
          value={custom}
          onChange={setCustom}
          placeholder="自定义要求、原稿或邮件链"
          className="rounded-lg bg-gray-50 p-3 text-sm"
        />
        <Btn onClick={() => run(custom)} disabled={busy || !custom.trim()}>
          试写
        </Btn>
      </div>
      {scene && !busy && (
        <div className="mt-3 flex gap-3">
          <input
            className="flex-1 text-sm"
            placeholder="继续修改试写稿…"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
          <Btn onClick={adjust}>修改试写稿</Btn>
        </div>
      )}
      {!scene && (
        <div className="mt-10 text-center text-[13px] text-[var(--ink-4)]">
          选一个场景，看看用你的风格写出来像不像你
        </div>
      )}
      {busy && (
        <div className="mt-6 space-y-3">
          {[70, 100, 90, 55].map((w, i) => (
            <div key={i} className="skeleton h-3.5" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}
      {scene && !busy && (
        <div className="mt-3 text-[12px] text-[var(--ink-3)]">
          {usedCount ? `本次引用示例 ${usedCount} 个` : '未引用示例，仅规则'}
        </div>
      )}
      {scene && !busy && (
        <div className={cx('mt-5 grid gap-4', compare && 'grid-cols-2')}>
          <div className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <div className="mb-2 flex items-center text-[12px] text-[var(--ink-3)]">
              我的风格
              <span className="ml-auto">{edited ? '已修改 · 可以继续改' : '可以直接改'}</span>
            </div>
            <AutoText
              value={draft}
              onChange={(v) => {
                setDraft(v)
                setProps(null)
              }}
              className="text-[14px] leading-[1.8]"
            />
          </div>
          {compare && (
            <div className="rounded-2xl bg-[var(--wash)] p-5">
              <div className="mb-2 text-[12px] text-[var(--ink-3)]">标准 · 相同任务与语言</div>
              <div className="whitespace-pre-wrap text-[14px] leading-[1.8] text-[var(--ink-2)]">{standard}</div>
            </div>
          )}
        </div>
      )}

      {scene && !busy && !props && (
        <div className="mt-4 flex items-center gap-2">
          <Btn
            className="ml-auto"
            variant="outline"
            disabled={!edited}
            onClick={() => {
              setBusy(true)
              styleCall(settings, 'learn', { orig, draft, edits })
                .then(({ rules }) => {
                  setProps(rules)
                  setPicked([])
                })
                .catch((e) => toast(e.message))
                .finally(() => setBusy(false))
            }}
          >
            从我的改动中提取偏好
          </Btn>
        </div>
      )}

      {props && (
        <div className="pop mt-5 rounded-2xl border border-[#d9e0fd] bg-[#f8f9ff] p-5">
          <div className="text-[13px] font-medium">
            {props.length ? '从你的改动中看到这些偏好' : '本次改动没有足够依据提取偏好'}
          </div>
          <p className="mt-1 text-[12px] text-[var(--ink-3)]">
            对比初稿和终稿得出。勾选的会加入风格卡，确认保存后才生效。
          </p>
          <div className="mt-3 space-y-1.5">
            {props.map((p) => (
              <label
                key={p.text}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-white px-3 py-2 text-[13px]"
              >
                <input
                  type="checkbox"
                  checked={picked.includes(p.text)}
                  onChange={() =>
                    setPicked((x) => (x.includes(p.text) ? x.filter((y) => y !== p.text) : [...x, p.text]))
                  }
                  className="mt-1 size-3.5 accent-[var(--accent)]"
                />
                <span className="flex-1">
                  {p.text}
                  <span className="block text-xs text-[var(--ink-3)]">
                    {p.before || '（新增）'} → {p.after || '（删除）'}
                  </span>
                </span>
                <span className="text-[12px] text-[var(--ink-3)]">{p.key}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Btn onClick={() => setProps(null)}>暂不更新</Btn>
            <Btn
              variant="primary"
              disabled={!picked.length}
              onClick={() => onProposals(props.filter((p) => picked.includes(p.text)))}
            >
              加入风格卡
            </Btn>
          </div>
        </div>
      )}
    </div>
  )
}
