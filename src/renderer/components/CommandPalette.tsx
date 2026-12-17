import { useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, Moon, PanelRightClose, Plus, Search, Sun } from 'lucide-react'
import { formatBrowserLabel, L, t } from '@shared/i18n'
import { useApp, type NavView } from '@renderer/store/useAppStore'
import { PlatformIcon } from './PlatformIcon'

interface PaletteItem {
  id: string
  group: string
  label: string
  hint?: string
  presetId?: string
  onSelect: () => void
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    config,
    distributions,
    detectedBrowsers,
    setActiveView,
    setSelectedDistributionId,
    openNewDistributionEditor,
    toggleCompanionMode,
    launchAccount,
    updateConfig,
    isDark,
  } = useApp()

  const lang = config.language
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('')
      setActiveIndex(0)
      setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [commandPaletteOpen])

  const items = useMemo<PaletteItem[]>(() => {
    const close = () => setCommandPaletteOpen(false)
    const navGroup = L(lang, '页面导航', 'Navigation')
    const actGroup = L(lang, '常用操作', 'Actions')
    const accGroup = L(lang, '快速打开平台后台', 'Open Studio')
    const distGroup = L(lang, '分发任务', 'Dispatches')

    const list: PaletteItem[] = [
      {
        id: 'act-new',
        group: actGroup,
        label: t(lang, 'newContent'),
        hint: '⌘N / Ctrl+N',
        onSelect: () => {
          close()
          openNewDistributionEditor()
        },
      },
      {
        id: 'act-companion',
        group: actGroup,
        label: L(lang, '切换悬浮伴侣模式', 'Toggle Companion Mode'),
        hint: '⌘⇧D / Ctrl+Shift+D',
        onSelect: () => {
          close()
          void toggleCompanionMode()
        },
      },
      {
        id: 'act-theme',
        group: actGroup,
        label: isDark ? L(lang, '切换为浅色主题', 'Switch to Light Mode') : L(lang, '切换为深色主题', 'Switch to Dark Mode'),
        onSelect: () => {
          close()
          void updateConfig({ ...config, theme: isDark ? 'light' : 'dark' })
        },
      },
      ...(['dispatch', 'library', 'ai', 'cover', 'platforms', 'settings'] as NavView[]).map((view) => ({
        id: `nav-${view}`,
        group: navGroup,
        label:
          view === 'dispatch'
            ? t(lang, 'navDispatch')
            : view === 'library'
              ? t(lang, 'navLibrary')
              : view === 'ai'
                ? t(lang, 'navAi')
                : view === 'cover'
                  ? t(lang, 'navCover')
                  : view === 'platforms'
                    ? t(lang, 'navPlatforms')
                    : t(lang, 'navSettings'),
        onSelect: () => {
          close()
          setActiveView(view)
        },
      })),
      ...config.accounts.map((acc) => ({
        id: `acc-${acc.id}`,
        group: accGroup,
        label: acc.displayName,
        hint: formatBrowserLabel(acc.browserTarget, acc.profileDirectoryName, detectedBrowsers, lang),
        presetId: acc.platformPresetId,
        onSelect: () => {
          close()
          void launchAccount(acc)
        },
      })),
      ...distributions
        .filter((d) => !d.archived)
        .slice(0, 15)
        .map((dist) => ({
          id: `dist-${dist.id}`,
          group: distGroup,
          label: dist.title,
          hint: `${dist.targets.filter((x) => x.status === 'published').length}/${dist.targets.length}`,
          onSelect: () => {
            close()
            setSelectedDistributionId(dist.id)
            setActiveView('dispatch')
          },
        })),
    ]

    const q = query.trim().toLowerCase()
    if (!q) return list.slice(0, 14)
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q)
        || item.group.toLowerCase().includes(q)
        || (item.hint?.toLowerCase().includes(q) ?? false),
    )
  }, [
    commandPaletteOpen,
    config,
    detectedBrowsers,
    distributions,
    isDark,
    lang,
    launchAccount,
    openNewDistributionEditor,
    query,
    setActiveView,
    setCommandPaletteOpen,
    setSelectedDistributionId,
    toggleCompanionMode,
    updateConfig,
  ])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!commandPaletteOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/35 backdrop-blur-[2px] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false)
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] overflow-hidden">
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[var(--border)]">
          <Search className="w-4 h-4 text-[var(--ink-faint)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCommandPaletteOpen(false)
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => Math.min(items.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter' && items[activeIndex]) {
                e.preventDefault()
                items[activeIndex].onSelect()
              }
            }}
            placeholder={L(lang, '搜索平台账号、分发任务、导航或动作…', 'Search accounts, dispatches, views, or actions…')}
            className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--ink-faint)]">{L(lang, '没有找到匹配项', 'No matches found')}</div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={item.onSelect}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-[13px] transition-colors ${
                  idx === activeIndex ? 'bg-[var(--bg-subtle)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.presetId ? (
                    <PlatformIcon presetId={item.presetId} size={18} />
                  ) : item.id === 'act-new' ? (
                    <Plus className="w-4 h-4 text-[var(--accent)]" />
                  ) : item.id === 'act-companion' ? (
                    <PanelRightClose className="w-4 h-4 text-[var(--accent)]" />
                  ) : item.id === 'act-theme' ? (
                    isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />
                  ) : (
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--ink-faint)]" />
                  )}
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] text-[var(--ink-faint)] shrink-0">
                    {item.group}
                  </span>
                </span>
                {item.hint && (
                  <span className="text-[11px] text-[var(--ink-faint)] shrink-0 font-mono truncate max-w-[170px]">{item.hint}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
