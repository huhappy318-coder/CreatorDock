import { useEffect, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Maximize2,
  Plus,
  SkipForward,
  Sparkles,
  Tag,
} from 'lucide-react'
import { markdownToPlainText } from '@shared/markdown'
import { computeDistributionStatus, validatePublishedUrl } from '@shared/validation'
import { useApp } from '@renderer/store/useAppStore'
import { PlatformIcon } from './PlatformIcon'

export function CompanionView() {
  const {
    appInfo,
    distributions,
    selectedDistributionId,
    setSelectedDistributionId,
    restoreNormalWindow,
    openNewDistributionEditor,
    saveDistribution,
    launchAccount,
    copyText,
    copyRichMarkdown,
    copyCoverMedia,
    pushToast,
  } = useApp()

  const activeDists = distributions.filter(
    (d) => !d.archived && computeDistributionStatus(d) !== 'complete',
  )
  const fallbackDist = activeDists[0] ?? distributions.find((d) => !d.archived)
  const currentDist =
    activeDists.find((d) => d.id === selectedDistributionId)
    ?? distributions.find((d) => d.id === selectedDistributionId && !d.archived)
    ?? fallbackDist

  const [targetIndex, setTargetIndex] = useState(0)
  const [urlDraft, setUrlDraft] = useState('')
  const [urlError, setUrlError] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => {
    if (!currentDist) return
    const firstPending = currentDist.targets.findIndex((t) => t.status === 'pending')
    setTargetIndex(firstPending >= 0 ? firstPending : 0)
  }, [currentDist?.id])

  const target = currentDist?.targets[targetIndex] ?? currentDist?.targets[0]

  useEffect(() => {
    setUrlDraft(target?.publishedUrl ?? '')
    setUrlError('')
  }, [currentDist?.id, target?.accountId, target?.publishedUrl])

  const flashCopied = (key: string) => {
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400)
  }

  const isMac = appInfo?.platform === 'macos'

  if (!currentDist || !target) {
    return (
      <div className="h-full flex flex-col bg-[var(--bg-canvas)] text-[var(--ink)]">
        <header className={`app-drag flex items-center justify-between px-3.5 border-b border-[var(--border)] bg-[var(--bg-rail)] ${isMac ? 'pt-9 pb-2.5' : 'py-2.5'}`}>
          <span className="text-xs font-semibold text-[var(--ink-muted)] app-no-drag">CreatorDock · 悬浮伴侣</span>
          <button
            type="button"
            data-testid="companion-restore"
            onClick={() => void restoreNormalWindow()}
            className="app-no-drag inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border)] hover:bg-[var(--bg-subtle)]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>还原</span>
          </button>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <p className="text-sm font-medium mb-1">暂无待分发内容</p>
          <p className="text-xs text-[var(--ink-muted)] mb-4">还原窗口或新建一份分发内容即可开始。</p>
          <button
            type="button"
            onClick={async () => {
              await restoreNormalWindow()
              openNewDistributionEditor()
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建内容</span>
          </button>
        </div>
      </div>
    )
  }

  const publishedCount = currentDist.targets.filter((t) => t.status === 'published').length
  const totalCount = currentDist.targets.length

  const updateTargetStatus = async (status: 'published' | 'pending' | 'skipped', advance: boolean) => {
    if (status === 'published' && !validatePublishedUrl(urlDraft)) {
      setUrlError('请输入有效的 HTTP(S) 链接或留空')
      return
    }
    const previous = currentDist
    const nextTargets = currentDist.targets.map((item, idx) => {
      if (idx !== targetIndex) return item
      return {
        ...item,
        status,
        publishedAt: status === 'published' ? new Date().toISOString() : undefined,
        publishedUrl: status === 'published' && urlDraft.trim() ? urlDraft.trim() : undefined,
      }
    })
    const nextDist = { ...currentDist, targets: nextTargets, updatedAt: new Date().toISOString() }
    const ok = await saveDistribution(nextDist)
    if (!ok) return

    if (status === 'published') {
      pushToast({
        message: `已标记「${target.accountSnapshot.displayName}」为已发布`,
        tone: 'success',
        onUndo: () => void saveDistribution(previous),
      })
    }

    if (advance) {
      const nextPending = nextTargets.findIndex((t, idx) => idx > targetIndex && t.status === 'pending')
      if (nextPending >= 0) {
        setTargetIndex(nextPending)
      } else {
        const anyPending = nextTargets.findIndex((t) => t.status === 'pending')
        if (anyPending >= 0) setTargetIndex(anyPending)
      }
    }
  }

  return (
    <div data-testid="companion-view" className="h-full flex flex-col bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Header */}
      <header className={`app-drag flex items-center justify-between gap-2 px-3.5 border-b border-[var(--border)] bg-[var(--bg-rail)] ${isMac ? 'pt-9 pb-2.5' : 'py-2.5'}`}>
        <select
          aria-label="选择分发任务"
          value={currentDist.id}
          onChange={(e) => setSelectedDistributionId(e.target.value)}
          className="app-no-drag flex-1 min-w-0 px-2 py-1 rounded-md text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--ink)] truncate"
        >
          {distributions
            .filter((d) => !d.archived)
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
        </select>

        <button
          type="button"
          data-testid="companion-restore"
          onClick={() => void restoreNormalWindow()}
          className="app-no-drag shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border)] hover:bg-[var(--bg-subtle)]"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>还原</span>
        </button>
      </header>

      {/* Progress & Platform Switcher */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] mb-1.5">
          <span className="tabular-nums">平台 {targetIndex + 1} / {totalCount}</span>
          <span className="tabular-nums">已完成 {publishedCount} / {totalCount}</span>
        </div>
        <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden mb-2.5">
          <div
            className="h-full bg-[var(--success)] transition-all"
            style={{ width: `${totalCount > 0 ? Math.round((publishedCount / totalCount) * 100) : 0}%` }}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={targetIndex <= 0}
            onClick={() => setTargetIndex((i) => Math.max(0, i - 1))}
            className="p-1.5 rounded-lg border border-[var(--border)] disabled:opacity-35 hover:bg-[var(--bg-subtle)]"
            aria-label="上一个平台"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)]">
            <PlatformIcon presetId={target.accountSnapshot.platformPresetId} size={20} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">{target.accountSnapshot.displayName}</div>
              <div className="text-[10px] text-[var(--ink-faint)] truncate">
                {target.accountSnapshot.browserTarget === 'default'
                  ? '系统默认浏览器'
                  : `${target.accountSnapshot.browserTarget}${target.accountSnapshot.profileDirectoryName ? ` · ${target.accountSnapshot.profileDirectoryName}` : ''}`}
              </div>
            </div>
            {target.status === 'published' && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--success-soft)] text-[var(--success)]">
                已发
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={targetIndex >= totalCount - 1}
            onClick={() => setTargetIndex((i) => Math.min(totalCount - 1, i + 1))}
            className="p-1.5 rounded-lg border border-[var(--border)] disabled:opacity-35 hover:bg-[var(--bg-subtle)]"
            aria-label="下一个平台"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tactile Action Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        <button
          type="button"
          onClick={() => void launchAccount(target.accountSnapshot, target.title)}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13px] font-semibold transition-colors shadow-xs"
        >
          <ExternalLink className="w-4 h-4" />
          <span>打开 {target.accountSnapshot.displayName} 后台</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              await copyText(target.title, '标题')
              flashCopied('title')
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-medium transition-colors"
          >
            {copiedKey === 'title' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
            <span>{copiedKey === 'title' ? '已复制标题' : '复制标题'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await copyText(markdownToPlainText(target.body), '纯文本正文')
              flashCopied('plain')
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-medium transition-colors"
          >
            {copiedKey === 'plain' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
            <span>{copiedKey === 'plain' ? '已复制纯文本' : '复制纯文本'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await copyRichMarkdown(target.body)
              flashCopied('rich')
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-medium transition-colors"
          >
            {copiedKey === 'rich' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
            <span>{copiedKey === 'rich' ? '已复制富文本' : '复制富文本'}</span>
          </button>

          <button
            type="button"
            disabled={target.tags.length === 0}
            onClick={async () => {
              await copyText(target.tags.map((t) => `#${t}`).join(' '), '标签')
              flashCopied('tags')
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 text-xs font-medium transition-colors"
          >
            {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Tag className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
            <span>{copiedKey === 'tags' ? '已复制标签' : `复制标签 (${target.tags.length})`}</span>
          </button>
        </div>

        {currentDist.coverMediaId && (
          <div className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
            <img
              src={`cd-media://${currentDist.coverMediaId}`}
              alt="封面预览"
              className="w-12 h-12 rounded-lg object-cover border border-[var(--border)] shrink-0"
            />
            <button
              type="button"
              onClick={async () => {
                await copyCoverMedia(currentDist.coverMediaId!)
                flashCopied('cover')
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-xs font-medium transition-colors"
            >
              {copiedKey === 'cover' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <ImageIcon className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'cover' ? '图片已复制' : '复制封面图'}</span>
            </button>
          </div>
        )}

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]"
          >
            <span className="truncate pr-2">{target.title}</span>
            <span className="shrink-0 text-[var(--accent)]">{showPreview ? '收起' : '展开正文'}</span>
          </button>
          {showPreview && (
            <pre className="mt-2 pt-2 border-t border-[var(--border)] text-xs text-[var(--ink-muted)] whitespace-pre-wrap font-sans max-h-48 overflow-y-auto selectable">
              {target.body}
            </pre>
          )}
        </div>
      </div>

      {/* Bottom Publish Recorder */}
      <footer className="p-3.5 border-t border-[var(--border)] bg-[var(--bg-surface)] space-y-2">
        <input
          type="url"
          value={urlDraft}
          onChange={(e) => {
            setUrlDraft(e.target.value)
            setUrlError('')
          }}
          placeholder="可选：粘贴已发布链接 (https://...)"
          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)]"
        />
        {urlError && <p className="text-[11px] text-[var(--danger)]">{urlError}</p>}

        <div className="flex items-center gap-2">
          {target.status === 'published' ? (
            <button
              type="button"
              onClick={() => void updateTargetStatus('pending', false)}
              className="flex-1 py-2 px-3 rounded-lg border border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)] text-xs font-semibold"
            >
              已发布 · 撤销
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void updateTargetStatus('published', true)}
              className="flex-1 py-2 px-3 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-semibold"
            >
              标记已发布并下一个 →
            </button>
          )}

          <button
            type="button"
            onClick={() => void updateTargetStatus(target.status === 'skipped' ? 'pending' : 'skipped', true)}
            className="p-2 rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] text-xs"
            title="跳过此平台"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  )
}
