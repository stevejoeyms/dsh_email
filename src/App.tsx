import { StoreProvider, useStore } from './mail/store'
import PluginHeader from './mail/PluginHeader'
import Home from './mail/Home'
import Workspace from './mail/Workspace'
import StylePage from './mail/StylePage'
import History from './mail/History'
import SettingsModal from './mail/Settings'

function Shell() {
  const { view, toastMsg, tasks } = useStore()
  const task = view.name === 'task' ? tasks.find((t) => t.id === view.id) : undefined
  return (
    <div className="flex h-full w-full min-w-[760px] overflow-hidden bg-white text-[var(--ink)]">
      <main className="relative flex min-w-0 flex-1 flex-col">
        <PluginHeader task={task} />
        <div className="relative min-h-0 flex-1">
          {view.name === 'home' && <Home key={view.preset?.key ?? 0} preset={view.preset} />}
          {view.name === 'task' && task && <Workspace key={task.id} task={task} />}
          {view.name === 'style' && <StylePage focus={view.focus} />}
          <History />
        </div>
        <SettingsModal />
        {toastMsg && (
          <div className="rise pointer-events-none absolute bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1f2329] px-4 py-1.5 text-[12px] text-white shadow-lg">
            {toastMsg}
          </div>
        )}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
