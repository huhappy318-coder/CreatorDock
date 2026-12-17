import { useMemo, useState } from 'react'
import { Archive, CopyPlus, Download, ExternalLink, RotateCcw, Search, Trash2 } from 'lucide-react'
import { L, t } from '@shared/i18n'
import type { Distribution } from '@shared/types'
import { computeDistributionStatus, formatRelativeTime } from '@shared/validation'
import { PlatformIcon } from '@renderer/components/PlatformIcon'
import { useApp } from '@renderer/store/useAppStore'

type FilterKind = 'all' | 'pending' | 'progress' | 'complete' | 'archived'

export function LibraryView() {
  const {
    appInfo,
    config,
    distributions,
    setSelectedDistributionId,
    setActiveView,
    saveDistribution,
    deleteDistribution,
    pushToast,
  } = useApp()

  const lang = config.language
  const [filter, setFilter] = useState<FilterKind>('all')
  const [platformFilter, setPlatformFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'updated' | 'created'>('updated')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = distributions.filter((d) => {
      if (filter === 'archived') {
        if (!d.archived) return false
      } else {
        if (d.archived) return false
        if (filter !== 'all' && computeDistributionStatus(d) !== filter) return false
      }

      if (platformFilter !== 'all' && !d.targets.some((x) => x.accountId === platformFilter)) {
        return false
      }

      if (!q) return true
      const hay = `${d.title} ${d.body} ${d.tags.join(' ')} ${d.targets.map((x) => x.accountSnapshot.displayName).join(' ')}`.toLowerCase()
      return hay.includes(q)
    })

    return list.sort((a, b) => {
      const key = sortBy === 'created' ? 'createdAt' : 'updatedAt'
      return Date.parse(b[key]) - Date.parse(a[key])
    })
  }, [distributions, filter, platformFilter, search, sortBy])

  const duplicateAsNew = async (item: Distribution) => {
    const now = new Date().toISOString()
    const copy: Distribution = {
      ...item,
      id: `dist-${crypto.randomUUID()}`,
      title: `${item.title} (${L(lang, '副本', 'Copy')})`,
      archived: false,
      createdAt: now,
      updatedAt: now,
      targets: item.targets.map((x) => ({
        ...x,
        status: 'pending',
        publishedAt: undefined,
        publishedUrl: undefined,
      })),
    }
    const ok = await saveDistribution(copy)
    if (ok) {
      pushToast({ message: L(lang, '已复制为新分发任务', 'Duplicated as new dispatch'), tone: 'success' })
      setSelectedDistributionId(copy.id)
      setActiveView('dispatch')
    }
  }

  const isMac = appInfo?.platform === 'macos'
  const isWin = appInfo?.platform === 'windows'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-4 border-b border-[var(--border)] bg-[var(--bg-surface)] ${isMac ? 'pt-7' : isWin ? 'pt-10' : 'pt-4'}`}>
        <div className="flex items-center justify-between gap-4 app-no-drag mb-3">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">{t(lang, 'navLibrary')}</h1>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {L(lang, '检索全部已发、待发和归档稿件，支持复制复用或导出归档。', 'Search active, completed, and archived dispatches.')}
            </p>
          </div>
          <span className="text-xs text-[var(--ink-faint)] tabular-nums">
            {L(lang, `共 ${distributions.length} 篇`, `${distributions.length} total`)}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap app-no-drag">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--ink-faint)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] text-xs">
            {(
              [
                ['all', L(lang, '全部', 'All')],
                ['pending', t(lang, 'tabPending')],
                ['progress', t(lang, 'tabProgress')],
                ['complete', t(lang, 'tabComplete')],
                ['archived', L(lang, '已归档', 'Archived')],
              ] as Array<[FilterKind, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  filter === id ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label={L(lang, '按平台筛选', 'Filter by platform')}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)]"
          >
            <option value="all">{L(lang, '全部平台', 'All platforms')}</option>
            {config.accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.displayName}
              </option>
            ))}
          </select>

          <select
            aria-label={L(lang, '排序方式', 'Sort by')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'created')}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)]"
          >
            <option value="updated">{L(lang, '最近更新', 'Recently updated')}</option>
            <option value="created">{L(lang, '最近创建', 'Recently created')}</option>
          </select>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--ink-faint)]">
            {L(lang, '没有符合条件的内容记录', 'No matching dispatches')}
          </div>
        ) : (
          <div className="space-y-2.5 max-w-5xl mx-auto">
            {filtered.map((item) => {
              const status = computeDistributionStatus(item)
              const publishedCount = item.targets.filter((x) => x.status === 'published').length
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--ink-faint)]/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {item.coverMediaId && (
                      <img
                        src={`cd-media://${item.coverMediaId}`}
                        alt=""
                        className="w-12 h-12 rounded-lg object-cover border border-[var(--border)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--ink)] truncate">{item.title}</h3>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                            item.archived
                              ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                              : status === 'complete'
                                ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                : status === 'progress'
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {item.archived
                            ? L(lang, '已归档', 'Archived')
                            : status === 'complete'
                              ? t(lang, 'tabComplete')
                              : status === 'progress'
                                ? t(lang, 'tabProgress')
                                : t(lang, 'tabPending')}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[var(--ink-faint)]">
                        <div className="flex items-center gap-1">
                          {item.targets.slice(0, 6).map((x) => (
                            <PlatformIcon key={x.accountId} presetId={x.accountSnapshot.platformPresetId} size={15} />
                          ))}
                        </div>
                        <span className="tabular-nums">
                          {publishedCount}/{item.targets.length} {L(lang, '平台', 'targets')}
                        </span>
                        <span>{formatRelativeTime(item.updatedAt, lang)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!item.archived && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDistributionId(item.id)
                          setActiveView('dispatch')
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-xs font-medium text-[var(--ink)]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{L(lang, '打开', 'Open')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void duplicateAsNew(item)}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                      title={L(lang, '复制为新分发', 'Duplicate')}
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void window.creatorDock.exportDistributionMarkdown(item)}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                      title={t(lang, 'exportMarkdown')}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveDistribution({ ...item, archived: !item.archived, updatedAt: new Date().toISOString() })}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                      title={item.archived ? t(lang, 'unarchive') : t(lang, 'archive')}
                    >
                      {item.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteDistribution(item.id)}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--danger-soft)] text-[var(--ink-muted)] hover:text-[var(--danger)]"
                      title={t(lang, 'delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
