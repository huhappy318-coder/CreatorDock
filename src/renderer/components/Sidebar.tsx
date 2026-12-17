import {
  Send,
  FolderKanban,
  Sparkles,
  Image as ImageIcon,
  LayoutGrid,
  Settings,
  PanelRightClose,
  Search,
} from 'lucide-react'
import { L, t } from '@shared/i18n'
import { computeDistributionStatus } from '@shared/validation'
import { useApp, type NavView } from '@renderer/store/useAppStore'

export function Sidebar() {
  const {
    appInfo,
    config,
    distributions,
    activeView,
    setActiveView,
    toggleCompanionMode,
    setCommandPaletteOpen,
  } = useApp()

  const activeCount = distributions.filter(
    (d) => !d.archived && computeDistributionStatus(d) !== 'complete',
  ).length

  const isMac = appInfo?.platform === 'macos'
  const lang = config.language

  const navItems: Array<{ id: NavView; label: string; icon: typeof Send; badge?: number }> = [
    { id: 'dispatch', label: t(lang, 'navDispatch'), icon: Send, badge: activeCount },
    { id: 'library', label: t(lang, 'navLibrary'), icon: FolderKanban },
    { id: 'ai', label: t(lang, 'navAi'), icon: Sparkles },
    { id: 'cover', label: t(lang, 'navCover'), icon: ImageIcon },
    { id: 'platforms', label: t(lang, 'navPlatforms'), icon: LayoutGrid },
  ]

  return (
    <aside className="w-[216px] shrink-0 h-full flex flex-col border-r border-[var(--border)] bg-[var(--bg-rail)]">
      {/* Top draggable title area — reserves space for macOS traffic lights */}
      <div className={`app-drag flex items-center gap-2.5 px-4 ${isMac ? 'pt-10 pb-3' : 'pt-4 pb-3'}`}>
        <img
          src="icons/platforms/creator-dock.png"
          alt="CreatorDock"
          className="w-7 h-7 rounded-lg shadow-xs app-no-drag"
          draggable={false}
        />
        <div className="min-w-0 app-no-drag">
          <div className="text-[14px] font-semibold tracking-tight text-[var(--ink)] leading-tight">
            CreatorDock
          </div>
          <div className="text-[11px] text-[var(--ink-faint)] leading-tight">
            {L(lang, '创作者分发台', 'Creator Studio')}
          </div>
        </div>
      </div>

      {/* Quick Command Palette Trigger */}
      <div className="px-3 mb-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] text-xs text-[var(--ink-faint)] transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" />
            <span>{L(lang, '快速跳转', 'Quick Jump')}</span>
          </span>
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto" aria-label={L(lang, '主导航', 'Main navigation')}>
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeView === item.id
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-${item.id}`}
              onClick={() => setActiveView(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-[var(--shadow-card)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-surface)]/50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent)]' : 'text-[var(--ink-faint)]'}`} />
                <span>{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom Utility Actions */}
      <div className="p-2.5 border-t border-[var(--border)] space-y-1">
        <button
          type="button"
          data-testid="btn-toggle-companion"
          onClick={() => void toggleCompanionMode()}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-surface)]/60 transition-colors"
          title={L(lang, '切换置顶紧凑悬浮窗 (⌘⇧D / Ctrl+Shift+D)', 'Toggle floating companion (⌘⇧D / Ctrl+Shift+D)')}
        >
          <span className="flex items-center gap-2.5">
            <PanelRightClose className="w-4 h-4 text-[var(--accent)]" />
            <span>{t(lang, 'companionMode')}</span>
          </span>
          <span className="text-[10px] text-[var(--ink-faint)] font-mono">
            {isMac ? '⌘⇧D' : '⇧^D'}
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-settings"
          onClick={() => setActiveView('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
            activeView === 'settings'
              ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-[var(--shadow-card)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-surface)]/50'
          }`}
        >
          <Settings className={`w-4 h-4 ${activeView === 'settings' ? 'text-[var(--accent)]' : 'text-[var(--ink-faint)]'}`} />
          <span>{t(lang, 'navSettings')}</span>
        </button>
      </div>
    </aside>
  )
}
