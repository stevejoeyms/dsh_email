import { createRoot } from 'react-dom/client'
import App from './App'
import { connect } from './rpc'
declare const MAIL_CSS: string
const id = 'dsh-email-copilot'
;(window as any).__ModuleLoader__.load({
  id,
  factory(require: (id: string) => typeof import('react')) {
    const { createElement: h, useRef, useEffect } = require('react')
    function Panel() {
      const ref = useRef<HTMLDivElement>(null)
      useEffect(() => {
        const el = ref.current!
        const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' })
        const style = document.createElement('style')
        style.textContent = MAIL_CSS
        const container = document.createElement('div')
        container.style.height = '100%'
        shadow.replaceChildren(style, container)
        const root = createRoot(container)
        root.render(<App />)
        return () => queueMicrotask(() => root.unmount())
      }, [])
      return h('div', {
        ref,
        style: { height: '100%', width: '100%', minWidth: 0, overflow: 'auto', isolation: 'isolate' },
      })
    }
    return {
      inject: ['slots', 'connection', 'layout'],
      apply(ctx: any) {
        connect(ctx.connection.rpc)
        for (const [slot, component] of [
          [{ name: 'main', key: id }, () => h(Panel)],
          [
            { name: 'sidebar.panellist', id, order: 66, label: () => '邮件助手' },
            () =>
              h(
                'svg',
                {
                  width: 16,
                  height: 16,
                  viewBox: '0 0 24 24',
                  stroke: 'currentColor',
                  fill: 'none',
                  strokeWidth: 1.7,
                },
                h('path', { d: 'M2 5h20v14H2z M2 5l10 8 10-8' }),
              ),
          ],
        ] as const)
          ctx.effect(() => ctx.slots.inject(slot.name, () => ctx.slots.register(slot, component)), id + slot.name)
      },
    }
  },
})
