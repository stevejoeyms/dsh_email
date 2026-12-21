import { useEffect, useState } from 'react'
import { rpc } from '../rpc'
import { X } from 'lucide-react'
import { useStore } from './store'
import { AutoText, IconBtn, Menu, Toggle } from './ui'
import { LANG_OPTS, styleOpts } from './options'

export default function SettingsModal() {
  const { panel, setPanel, settings, setSettings, styles, models, refreshModels, catalogStatus } = useStore()
  if (panel !== 'settings') return null
  const s = settings
  const set = (patch: Partial<typeof s>) => setSettings({ ...s, ...patch })
  const setModel = (k: keyof typeof s.models, v: string) =>
    set({ models: { ...s.models, [k]: v }, efforts: { ...s.efforts, [k]: undefined } })
  const effortRow = (k: keyof typeof s.models) =>
    s.models[k] !== '跟随全局' && (
      <Effort
        key={k + s.models[k]}
        model={s.models[k]}
        refresh={models}
        value={s.efforts?.[k] || ''}
        onChange={(v) => set({ efforts: { ...s.efforts, [k]: v } })}
      />
    )
  function fallback(value: string) {
    try {
      const [provider, name] = JSON.parse(value)
      return provider + ' / ' + name + (catalogStatus === '正在加载模型…' ? '' : '（未列出）')
    } catch {
      return '已选模型未列出'
    }
  }
  const globalOpts = [{ value: '跟随系统', label: '跟随系统' }, ...models]
  const moduleOpts = [{ value: '跟随全局', label: '跟随全局' }, ...models]
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/20" onClick={() => setPanel(null)}>
      <div
        className="pop thin-scroll max-h-[86vh] w-[560px] max-w-[96vw] overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex h-14 items-center bg-white px-6">
          <span className="text-[16px] font-semibold">设置</span>
          <span className="ml-2 text-[11px] text-[var(--ink-4)]">全局默认</span>
          <span className="ml-auto" />
          <IconBtn title="关闭" onClick={() => setPanel(null)}>
            <X className="size-4" />
          </IconBtn>
        </div>
        <div className="space-y-7 px-6 pb-7">
          <Group title="模型">
            <div className="flex items-center gap-3 py-2 text-[12px] text-[var(--ink-3)]">
              <span role="status">{catalogStatus || '来自 DSH · 模型可能远程处理内容，请仅使用获授权的材料'}</span>
              <button className="ml-auto shrink-0 text-[var(--accent-ink)]" onClick={refreshModels}>
                刷新模型
              </button>
            </div>
            <Row label="全局默认">
              <Menu
                size="md"
                align="right"
                value={s.models.global}
                fallbackLabel={fallback(s.models.global)}
                options={globalOpts}
                onChange={(v) => setModel('global', v)}
              />
            </Row>
            {effortRow('global')}
            {(
              [
                ['write', '撰写'],
                ['review', '审核'],
                ['style', '风格'],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <Row label={l}>
                  <Menu
                    size="md"
                    align="right"
                    value={s.models[k]}
                    fallbackLabel={fallback(s.models[k])}
                    options={moduleOpts}
                    onChange={(v) => setModel(k, v)}
                  />
                </Row>
                {effortRow(k)}
              </div>
            ))}
          </Group>
          <Group title="写作偏好">
            <Row label="默认语言">
              <Menu
                size="md"
                align="right"
                value={s.lang}
                options={LANG_OPTS}
                onChange={(v) => set({ lang: v })}
              />
            </Row>
            <Row label="默认风格">
              <Menu
                size="md"
                align="right"
                value={s.style}
                options={styleOpts(styles)}
                onChange={(v) => set({ style: v })}
              />
            </Row>
            <div className="py-3">
              <div className="text-[13px]">术语与表达约定</div>
              <div className="mt-0.5 text-[12px] text-[var(--ink-3)]">撰写与审核共用</div>
              <AutoText
                value={s.glossary}
                onChange={(v) => set({ glossary: v })}
                minRows={3}
                placeholder={'例如：\nPO 保留英文不翻译\n“交付”统一译为 delivery，不用 handover'}
                className="mt-2 rounded-lg border border-[var(--line)] px-3 py-2 text-[13px] leading-6"
              />
            </div>
          </Group>
          <Group title="工作流">
            <Row label="最大并发">
              <Menu
                size="md"
                align="right"
                value={String(s.limit)}
                options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) }))}
                onChange={(v) => set({ limit: Number(v) })}
              />
            </Row>
            <div className="flex items-start gap-4 py-3">
              <div className="flex-1">
                <div className="text-[13px]">生成后自动审核</div>
                <div className="mt-0.5 text-[12px] leading-5 text-[var(--ink-3)]">
                  仅在首次成稿与整封重写后自动触发
                </div>
              </div>
              <Toggle on={s.autoReview} onChange={(v) => set({ autoReview: v })} />
            </div>
          </Group>
        </div>
      </div>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium text-[var(--ink-3)]">{title}</div>
      <div className="divide-y divide-[var(--line)]">{children}</div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-12 items-center">
      <span className="text-[13px]">{label}</span>
      <span className="ml-auto">{children}</span>
    </div>
  )
}

function Effort({
  model,
  refresh,
  value,
  onChange,
}: {
  model: string
  refresh: unknown
  value: string
  onChange: (v: string) => void
}) {
  const [options, setOptions] = useState<{ value: string; label: string }[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    setError(false)
    setOptions([])
    rpc('reasoning', { model })
      .then((list) => {
        if (active) setOptions(list)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [model, refresh])
  if (!options.length && !value)
    return error ? <p className="text-xs text-[var(--ink-3)]">无法读取思考模式，使用默认档位</p> : null
  return (
    <Row label="思考模式">
      <Menu
        size="md"
        align="right"
        value={value}
        fallbackLabel={value + '（请重新选择）'}
        options={[{ value: '', label: model === '跟随系统' ? '系统默认' : '模型默认' }, ...options]}
        onChange={onChange}
      />
    </Row>
  )
}
