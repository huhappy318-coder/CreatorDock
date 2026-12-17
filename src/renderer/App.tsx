import { CommandPalette } from '@renderer/components/CommandPalette'
import { CompanionView } from '@renderer/components/CompanionView'
import { ContentEditorModal } from '@renderer/components/ContentEditorModal'
import { ErrorBoundary } from '@renderer/components/ErrorBoundary'
import { Sidebar } from '@renderer/components/Sidebar'
import { ToastContainer } from '@renderer/components/Toast'
import { AppProvider, useApp } from '@renderer/store/useAppStore'
import { AiStudioView } from '@renderer/views/AiStudioView'
import { CoverStudioView } from '@renderer/views/CoverStudioView'
import { DispatchView } from '@renderer/views/DispatchView'
import { LibraryView } from '@renderer/views/LibraryView'
import { PlatformsView } from '@renderer/views/PlatformsView'
import { SettingsView } from '@renderer/views/SettingsView'

function AppShell() {
  const { ready, windowMode, activeView, config } = useApp()

  if (!ready) {
    return (
      <div className="h-full flex items-center justify-center bg-[var(--bg-canvas)] text-xs text-[var(--ink-muted)]">
        {config.language === 'en' ? 'Loading CreatorDock workspace…' : '正在加载 CreatorDock 工作台…'}
      </div>
    )
  }

  return (
    <div className="h-full w-full flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink)]">
      {windowMode === 'companion' ? (
        <CompanionView />
      ) : (
        <>
          <Sidebar />
          <main className="flex-1 min-w-0 h-full flex overflow-hidden">
            {activeView === 'dispatch' && <DispatchView />}
            {activeView === 'library' && <LibraryView />}
            {activeView === 'ai' && <AiStudioView />}
            {activeView === 'cover' && <CoverStudioView />}
            {activeView === 'platforms' && <PlatformsView />}
            {activeView === 'settings' && <SettingsView />}
          </main>
        </>
      )}

      <ContentEditorModal />
      <CommandPalette />
      <ToastContainer />
    </div>
  )
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  )
}
