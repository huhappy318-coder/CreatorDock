import { useEffect, useMemo, useState } from 'react'
import DOMPurify from 'dompurify'
import {
  Archive,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  PanelRightClose,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react'
import { getPlatformPreset } from '@shared/catalog'
import { t } from '@shared/i18n'
import { countTextStats, markdownToPlainText, markdownToRichHtml } from '@shared/markdown'
import type { Distribution, DistributionStatus, DistributionTarget } from '@shared/types'
import { computeDistributionStatus, formatRelativeTime, validatePublishedUrl } from '@shared/validation'
import { PlatformIcon } from '@renderer/components/PlatformIcon'
import { useApp } from '@renderer/store/useAppStore'

export function DispatchView() {
  const {
    appInfo,
    config,
    distributions,
    selectedDistributionId,
    setSelectedDistributionId,
    openNewDistributionEditor,
    openEditDistributionEditor,
    openAiAdaptForDistribution,
    saveDistribution,
    deleteDistribution,
    toggleCompanionMode,
    launchAccount,
    copyText,
    copyRichMarkdown,
    copyCoverMedia,
    setActiveView,
    pushToast,
  } = useApp()

  const lang = config.language
  const [statusTab, setStatusTab] = useState<DistributionStatus>('pending')
  const [search, setSearch] = useState('')
  const [activeAccountId, setActiveAccountId] = useState<string>('')
  const [previewMode, setPreviewMode] = useState<'write' | 'preview'>('write')
  const [publishedUrlInput, setPublishedUrlInput] = useState('')
  const [urlError, setUrlError] = useState('')
  const [showAddTargetPopover, setShowAddTargetPopover] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const activeDists = useMemo(
    () => distributions.filter((d) => !d.archived),
    [distributions],
  )

  const counts = useMemo(() => {
    const map = { pending: 0, progress: 0, complete: 0 }
    for (const d of activeDists) {
      map[computeDistributionStatus(d)] += 1
    }
    return map
  }, [activeDists])

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeDists.filter((d) => {
      if (computeDistributionStatus(d) !== statusTab) return false
      if (!q) return true
      const haystack = `${d.title} ${d.body} ${d.tags.join(' ')} ${d.targets.map((x) => x.accountSnapshot.displayName).join(' ')}`.toLowerCase()
      return haystack.includes(q)
    })
  }, [activeDists, search, statusTab])

  const selected = useMemo(
    () => filteredQueue.find((d) => d.id === selectedDistributionId)
      ?? activeDists.find((d) => d.id === selectedDistributionId && computeDistributionStatus(d) === statusTab)
      ?? filteredQueue[0],
    [filteredQueue, activeDists, selectedDistributionId, statusTab],
  )

  // Auto-switch tab if user selects a distribution from CommandPalette/Library in another status
  useEffect(() => {
    if (!selectedDistributionId) return
    const targetDist = activeDists.find((d) => d.id === selectedDistributionId)
    if (targetDist) {
      const s = computeDistributionStatus(targetDist)
      if (s !== statusTab && filteredQueue.length === 0) {
        setStatusTab(s)
      }
    }
  }, [selectedDistributionId])

  useEffect(() => {
    setConfirmDelete(false)
    setShowAddTargetPopover(false)
    if (!selected) return
    const firstPending = selected.targets.find((item) => item.status === 'pending')
    setActiveAccountId(firstPending?.accountId ?? selected.targets[0]?.accountId ?? '')
  }, [selected?.id])

  const target: DistributionTarget | undefined =
    selected?.targets.find((item) => item.accountId === activeAccountId) ?? selected?.targets[0]

  useEffect(() => {
    setPublishedUrlInput(target?.publishedUrl ?? '')
    setUrlError('')
  }, [selected?.id, target?.accountId, target?.publishedUrl])

  const patchTarget = async (updater: (t: DistributionTarget) => DistributionTarget, toastMsg?: string) => {
    if (!selected || !target) return
    const nextTargets = selected.targets.map((item) =>
      item.accountId === target.accountId ? updater(item) : item,
    )
    const nextDist: Distribution = {
      ...selected,
      targets: nextTargets,
      updatedAt: new Date().toISOString(),
    }
    const ok = await saveDistribution(nextDist)
    if (ok && toastMsg) pushToast({ message: toastMsg, tone: 'success' })
  }

  const handleMarkStatus = async (status: 'published' | 'pending' | 'skipped') => {
    if (!selected || !target) return
    if (status === 'published' && !validatePublishedUrl(publishedUrlInput)) {
      setUrlError('链接格式无效，请输入 http(s):// 开头的完整网址或留空')
      return
    }
    const previous = selected
    const nextTargets = selected.targets.map((item) => {
      if (item.accountId !== target.accountId) return item
      return {
        ...item,
        status,
        publishedAt: status === 'published' ? new Date().toISOString() : undefined,
        publishedUrl: status === 'published' && publishedUrlInput.trim() ? publishedUrlInput.trim() : undefined,
      }
    })
    const nextDist: Distribution = {
      ...selected,
      targets: nextTargets,
      updatedAt: new Date().toISOString(),
    }
    const ok = await saveDistribution(nextDist)
    if (!ok) return

    const newDistStatus = computeDistributionStatus(nextDist)
    if (newDistStatus !== statusTab) {
      setStatusTab(newDistStatus)
    }

    if (status === 'published') {
      pushToast({
        message: `已标记「${target.accountSnapshot.displayName}」为已发布`,
        tone: 'success',
        onUndo: () => {
          void saveDistribution(previous)
          setStatusTab(computeDistributionStatus(previous))
        },
      })
      if (config.autoNextAfterPublish) {
        const nextPending = nextTargets.find((item) => item.status === 'pending')
        if (nextPending) setActiveAccountId(nextPending.accountId)
      }
    } else if (status === 'skipped') {
      pushToast({
        message: `已跳过「${target.accountSnapshot.displayName}」`,
        onUndo: () => void saveDistribution(previous),
      })
    }
  }

  const handleAddTargetToDist = async (accountId: string) => {
    if (!selected) return
    const acc = config.accounts.find((a) => a.id === accountId)
    if (!acc) return
    const newTarget: DistributionTarget = {
      accountId: acc.id,
      accountSnapshot: {
        displayName: acc.displayName,
        platformPresetId: acc.platformPresetId,
        destinationUrl: acc.destinationUrl,
        browserTarget: acc.browserTarget,
        profileDirectoryName: acc.profileDirectoryName,
      },
      title: selected.title,
      body: selected.body,
      tags: selected.tags,
      status: 'pending',
      customized: false,
    }
    const nextDist: Distribution = {
      ...selected,
      targets: [...selected.targets, newTarget],
      updatedAt: new Date().toISOString(),
    }
    await saveDistribution(nextDist)
    setActiveAccountId(acc.id)
    setShowAddTargetPopover(false)
  }

  const handleUploadCoverInline = async () => {
    if (!selected) return
    const res = await window.creatorDock.pickAndSaveMedia()
    if (res.canceled || !res.mediaId) {
      if (res.error) pushToast({ message: res.error, tone: 'error' })
      return
    }
    await saveDistribution({ ...selected, coverMediaId: res.mediaId, updatedAt: new Date().toISOString() })
    pushToast({ message: '封面已更新', tone: 'success' })
  }

  const preset = getPlatformPreset(target?.accountSnapshot.platformPresetId)
  const stats = countTextStats(target?.body ?? '')
  const sanitizedHtml = useMemo(
    () => (previewMode === 'preview' && target ? DOMPurify.sanitize(markdownToRichHtml(target.body)) : ''),
    [previewMode, target?.body],
  )

  const unusedAccounts = useMemo(() => {
    if (!selected) return []
    const used = new Set(selected.targets.map((x) => x.accountId))
    return config.accounts.filter((a) => !used.has(a.id))
  }, [selected, config.accounts])

  const isMac = appInfo?.platform === 'macos'

  return (
    <div className="flex-1 h-full flex min-w-0">
      {/* Left Queue Column */}
      <section className="w-[292px] shrink-0 h-full flex flex-col border-r border-[var(--border)] bg-[var(--bg-canvas)]">
        <div className={`app-drag px-3.5 pb-3 border-b border-[var(--border)] space-y-2.5 ${isMac ? 'pt-8' : 'pt-3.5'}`}>
          <div className="flex items-center justify-between gap-2 app-no-drag">
            <h1 className="text-[15px] font-semibold text-[var(--ink)]">{t(lang, 'navDispatch')}</h1>
            <button
              type="button"
              data-testid="btn-new-content"
              onClick={openNewDistributionEditor}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'newContent')}</span>
            </button>
          </div>

          {/* Segmented Status Tabs */}
          <div
            role="tablist"
            aria-label="分发状态筛选"
            className="app-no-drag grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-subtle)]"
          >
            {(
              [
                { id: 'pending', label: t(lang, 'tabPending'), count: counts.pending },
                { id: 'progress', label: t(lang, 'tabProgress'), count: counts.progress },
                { id: 'complete', label: t(lang, 'tabComplete'), count: counts.complete },
              ] as const
            ).map((tab) => {
              const active = statusTab === tab.id
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  data-testid={`status-tab-${tab.id}`}
                  type="button"
                  onClick={() => setStatusTab(tab.id)}
                  className={`py-1.5 px-1 rounded-md text-[11px] font-medium transition-all tabular-nums ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label} {tab.count}
                </button>
              )
            })}
          </div>

          {/* Search */}
          <div className="relative app-no-drag">
            <Search className="w-3.5 h-3.5 text-[var(--ink-faint)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchPlaceholder')}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {/* Queue List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {filteredQueue.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-[var(--ink-faint)]">
              当前「{statusTab === 'pending' ? '待分发' : statusTab === 'progress' ? '进行中' : '已完成'}」列表暂无内容
            </div>
          ) : (
            filteredQueue.map((item) => {
              const isSelected = selected?.id === item.id
              const done = item.targets.filter((x) => x.status === 'published').length
              const total = item.targets.length
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`queue-card-${item.id}`}
                  onClick={() => setSelectedDistributionId(item.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {item.coverMediaId && (
                      <img
                        src={`cd-media://${item.coverMediaId}`}
                        alt=""
                        className="w-11 h-11 rounded-lg object-cover border border-[var(--border)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-[var(--ink)] line-clamp-2 leading-snug">
                        {item.title}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <div className="flex items-center -space-x-1">
                          {item.targets.slice(0, 5).map((x) => (
                            <span
                              key={x.accountId}
                              className={`relative rounded-md ring-1 ${
                                x.status === 'published' ? 'ring-[var(--success)]' : 'ring-[var(--bg-surface)]'
                              }`}
                            >
                              <PlatformIcon presetId={x.accountSnapshot.platformPresetId} size={16} />
                            </span>
                          ))}
                          {item.targets.length > 5 && (
                            <span className="text-[10px] text-[var(--ink-faint)] pl-2">
                              +{item.targets.length - 5}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[var(--ink-faint)] tabular-nums shrink-0">
                          {done}/{total} · {formatRelativeTime(item.updatedAt, lang)}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </section>

      {/* Right Stage */}
      <section className="flex-1 min-w-0 h-full flex flex-col bg-[var(--bg-canvas)]">
        {!selected || !target ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-[var(--ink)] mb-2">{t(lang, 'emptyDispatchTitle')}</h2>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-6 text-balance">{t(lang, 'emptyDispatchDesc')}</p>

            <div className="grid grid-cols-3 gap-3 w-full text-left mb-6">
              <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="text-xs font-semibold mb-1">1. 写母稿 & 封面</div>
                <div className="text-[11px] text-[var(--ink-muted)] leading-relaxed">本地保存，支持 Markdown 与富文本复制</div>
              </div>
              <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="text-xs font-semibold mb-1">2. 浏览器多账号隔离</div>
                <div className="text-[11px] text-[var(--ink-muted)] leading-relaxed">用指定 Chrome/Edge 配置打开后台</div>
              </div>
              <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="text-xs font-semibold mb-1">3. 置顶悬浮伴侣</div>
                <div className="text-[11px] text-[var(--ink-muted)] leading-relaxed">一键缩窄贴边，边发边复制与记录</div>
              </div>
            </div>

            <button
              type="button"
              data-testid="empty-create-btn"
              onClick={openNewDistributionEditor}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13px] font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'createFirstDispatch')}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Top Stage Header */}
            <header className={`app-drag flex items-center justify-between gap-3 px-6 pb-3.5 border-b border-[var(--border)] bg-[var(--bg-surface)] ${isMac ? 'pt-7' : 'pt-4'}`}>
              <div className="min-w-0 app-no-drag">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--ink)] truncate">{selected.title}</h2>
                  <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)] tabular-nums">
                    {selected.targets.filter((x) => x.status === 'published').length}/{selected.targets.length} 已发布
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 app-no-drag">
                <button
                  type="button"
                  onClick={() => openEditDistributionEditor(selected)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'editMaster')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAiAdaptForDistribution(selected.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--accent)]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t(lang, 'aiAdapt')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleCompanionMode()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <PanelRightClose className="w-3.5 h-3.5" />
                  <span>悬浮伴侣</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await window.creatorDock.exportDistributionMarkdown(selected)
                    if (res.ok) pushToast({ message: '已导出 Markdown 文稿', tone: 'success' })
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                  title="导出 Markdown"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const prev = selected
                    await saveDistribution({ ...selected, archived: true, updatedAt: new Date().toISOString() })
                    pushToast({
                      message: `已归档「${selected.title}」`,
                      onUndo: () => void saveDistribution(prev),
                    })
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                  title="归档"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                {confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => void deleteDistribution(selected.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold"
                  >
                    确认删除
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--danger-soft)] text-[var(--ink-muted)] hover:text-[var(--danger)]"
                    title="删除"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </header>

            {/* Target Platform Selector Strip */}
            <div className="px-6 py-2.5 border-b border-[var(--border)] bg-[var(--bg-surface)]/70 flex items-center gap-1.5 flex-wrap relative">
              {selected.targets.map((item) => {
                const isActive = item.accountId === target.accountId
                return (
                  <button
                    key={item.accountId}
                    type="button"
                    data-testid={`target-pill-${item.accountId}`}
                    onClick={() => setActiveAccountId(item.accountId)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs'
                        : 'border-[var(--border)] bg-[var(--bg-canvas)]/70 text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <PlatformIcon presetId={item.accountSnapshot.platformPresetId} size={16} />
                    <span>{item.accountSnapshot.displayName}</span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        item.status === 'published'
                          ? 'bg-[var(--success)]'
                          : item.status === 'skipped'
                            ? 'bg-[var(--ink-faint)]'
                            : 'bg-[var(--warning)]'
                      }`}
                    />
                  </button>
                )
              })}

              {unusedAccounts.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowAddTargetPopover((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-dashed border-[var(--border)] hover:border-[var(--accent)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>添加平台</span>
                  </button>
                  {showAddTargetPopover && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-52 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] p-1.5 max-h-60 overflow-y-auto">
                      {unusedAccounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => void handleAddTargetToDist(acc.id)}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-xs text-left"
                        >
                          <PlatformIcon presetId={acc.platformPresetId} size={16} />
                          <span className="truncate">{acc.displayName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Target Workspace */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {/* Launch & Browser Bar */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="flex items-center gap-3 min-w-0">
                  <PlatformIcon presetId={target.accountSnapshot.platformPresetId} size={28} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--ink)] truncate">
                        {target.accountSnapshot.displayName}
                      </span>
                      {target.customized && (
                        <span
                          data-testid="customized-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium"
                        >
                          <span>{t(lang, 'customizedBadge')}</span>
                          <button
                            type="button"
                            onClick={() =>
                              void patchTarget(
                                (item) => ({
                                  ...item,
                                  title: selected.title,
                                  body: selected.body,
                                  tags: selected.tags,
                                  customized: false,
                                }),
                                '已恢复为母稿内容',
                              )
                            }
                            className="hover:underline inline-flex items-center gap-0.5 ml-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t(lang, 'resetToMaster')}</span>
                          </button>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--ink-faint)] truncate">
                      {target.accountSnapshot.browserTarget === 'default'
                        ? '使用系统默认浏览器'
                        : `独立浏览器：${target.accountSnapshot.browserTarget}${target.accountSnapshot.profileDirectoryName ? ` (${target.accountSnapshot.profileDirectoryName})` : ''}`}
                      {preset?.limits.recommendedCoverRatio ? ` · 建议封面 ${preset.limits.recommendedCoverRatio}` : ''}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="btn-launch-backend"
                  onClick={() => void launchAccount(target.accountSnapshot, target.title)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t(lang, 'openBackend')}</span>
                </button>
              </div>

              {/* Target Title */}
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[var(--ink-muted)]" htmlFor="target-title-field">
                    平台标题
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] tabular-nums ${
                        preset?.limits.titleMax && target.title.length > preset.limits.titleMax
                          ? 'text-[var(--warning)] font-semibold'
                          : 'text-[var(--ink-faint)]'
                      }`}
                    >
                      {target.title.length}
                      {preset?.limits.titleMax ? ` / ${preset.limits.titleMax} 字` : ' 字'}
                    </span>
                    <button
                      type="button"
                      data-testid="btn-copy-title"
                      onClick={() => void copyText(target.title, '标题')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink)]"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t(lang, 'copyTitle')}</span>
                    </button>
                  </div>
                </div>
                <input
                  id="target-title-field"
                  data-testid="target-title-input"
                  type="text"
                  value={target.title}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    void patchTarget((item) => ({
                      ...item,
                      title: nextVal,
                      customized: nextVal !== selected.title || item.body !== selected.body,
                    }))
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-sm font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              {/* Target Body */}
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">平台正文</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('write')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium ${
                          previewMode === 'write' ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <FileText className="w-3 h-3" />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('preview')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium ${
                          previewMode === 'preview' ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        <span>排版预览</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] tabular-nums ${
                        preset?.limits.bodyMax && stats.chars > preset.limits.bodyMax
                          ? 'text-[var(--warning)] font-semibold'
                          : 'text-[var(--ink-faint)]'
                      }`}
                    >
                      {stats.chars} 字{preset?.limits.bodyMax ? ` / 建议 ${preset.limits.bodyMax}` : ''}
                    </span>
                    <button
                      type="button"
                      data-testid="btn-copy-plain"
                      onClick={() => void copyText(markdownToPlainText(target.body), '纯文本正文')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink)]"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t(lang, 'copyPlain')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-copy-rich"
                      onClick={() => void copyRichMarkdown(target.body)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)]/60 hover:bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)]"
                      title="复制带排版样式的 HTML，可直接粘贴到公众号、知乎、头条"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{t(lang, 'copyRich')}</span>
                    </button>
                  </div>
                </div>

                {previewMode === 'write' ? (
                  <textarea
                    aria-label="平台正文"
                    data-testid="target-body-input"
                    rows={10}
                    value={target.body}
                    onChange={(e) => {
                      const nextVal = e.target.value
                      void patchTarget((item) => ({
                        ...item,
                        body: nextVal,
                        customized: item.title !== selected.title || nextVal !== selected.body,
                      }))
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-[13px] leading-relaxed text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] resize-y"
                  />
                ) : (
                  <div
                    className="rich-preview p-4 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] min-h-[200px] max-h-[380px] overflow-y-auto text-sm selectable"
                    dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
                  />
                )}
              </div>

              {/* Tags + Cover Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">话题标签</span>
                    <button
                      type="button"
                      disabled={target.tags.length === 0}
                      onClick={() => void copyText(target.tags.map((tag) => `#${tag}`).join(' '), '标签')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 text-[11px] font-medium"
                    >
                      <Tag className="w-3 h-3" />
                      <span>{t(lang, 'copyTags')}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={target.tags.join(', ')}
                    onChange={(e) => {
                      const tags = e.target.value
                        .split(/[,，#]+/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                      void patchTarget((item) => ({ ...item, tags, customized: true }))
                    }}
                    placeholder="逗号分隔标签，如：效率, 创作"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)]"
                  />
                </div>

                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
                  {selected.coverMediaId ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={`cd-media://${selected.coverMediaId}`}
                          alt="分发封面"
                          className="w-16 h-12 rounded-lg object-cover border border-[var(--border)] shrink-0"
                        />
                        <div className="text-xs text-[var(--ink-muted)]">
                          <div className="font-semibold text-[var(--ink)]">已关联封面</div>
                          <div className="text-[11px] text-[var(--ink-faint)]">可直接复制图片粘贴到平台</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid="btn-copy-cover"
                          onClick={() => void copyCoverMedia(selected.coverMediaId!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{t(lang, 'copyCover')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void window.creatorDock.saveMediaToDisk(selected.coverMediaId!, selected.title)}
                          className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                          title={t(lang, 'saveImage')}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex items-center justify-between">
                      <span className="text-xs text-[var(--ink-muted)]">暂未设置封面图</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleUploadCoverInline()}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
                        >
                          上传图片
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveView('cover')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium"
                        >
                          去封面工坊制作
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Publish Action Bar */}
            <footer className="px-6 py-3 border-t border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex-1 min-w-[240px]">
                <input
                  type="url"
                  data-testid="published-url-input"
                  value={publishedUrlInput}
                  onChange={(e) => {
                    setPublishedUrlInput(e.target.value)
                    setUrlError('')
                  }}
                  placeholder={t(lang, 'publishedUrlPlaceholder')}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--accent)]"
                />
                {urlError && <p className="text-[11px] text-[var(--danger)] mt-1">{urlError}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleMarkStatus(target.status === 'skipped' ? 'pending' : 'skipped')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-muted)]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>{target.status === 'skipped' ? t(lang, 'restoreSkipped') : t(lang, 'skipTarget')}</span>
                </button>

                {target.status === 'published' ? (
                  <button
                    type="button"
                    data-testid="btn-mark-published"
                    onClick={() => void handleMarkStatus('pending')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)] text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t(lang, 'publishedUndo')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-mark-published"
                    onClick={() => void handleMarkStatus('published')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-semibold shadow-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t(lang, 'markPublished')}</span>
                  </button>
                )}
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  )
}
