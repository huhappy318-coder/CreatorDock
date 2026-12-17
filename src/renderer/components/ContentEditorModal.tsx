import { useEffect, useState } from 'react'
import { Calendar, Trash2, Upload } from 'lucide-react'
import { formatBrowserLabel, L } from '@shared/i18n'
import { countTextStats } from '@shared/markdown'
import type { Distribution, DistributionTarget } from '@shared/types'
import { useApp } from '@renderer/store/useAppStore'
import { Modal } from './Modal'
import { PlatformIcon } from './PlatformIcon'

export function ContentEditorModal() {
  const {
    config,
    detectedBrowsers,
    editorOpen,
    editingDistribution,
    initialEditorDraft,
    closeDistributionEditor,
    saveDistribution,
    pushToast,
  } = useApp()

  const lang = config.language
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [scheduledFor, setScheduledFor] = useState('')
  const [coverMediaId, setCoverMediaId] = useState<string | undefined>()
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [syncUncustomized, setSyncUncustomized] = useState(true)
  const [saving, setSaving] = useState(false)
  const [draggingCover, setDraggingCover] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!editorOpen) return
    setError('')
    if (editingDistribution) {
      setTitle(editingDistribution.title)
      setBody(editingDistribution.body)
      setTagsInput(editingDistribution.tags.join(', '))
      setScheduledFor(editingDistribution.scheduledFor ?? '')
      setCoverMediaId(editingDistribution.coverMediaId)
      setSelectedAccountIds(editingDistribution.targets.map((t) => t.accountId))
      setSyncUncustomized(true)
    } else if (initialEditorDraft) {
      setTitle(initialEditorDraft.title)
      setBody(initialEditorDraft.body)
      setTagsInput((initialEditorDraft.tags ?? []).join(', '))
      setScheduledFor('')
      setCoverMediaId(undefined)
      setSelectedAccountIds(config.accounts.slice(0, 3).map((a) => a.id))
      setSyncUncustomized(true)
    } else {
      setTitle('')
      setBody('')
      setTagsInput('')
      setScheduledFor('')
      setCoverMediaId(undefined)
      setSelectedAccountIds(config.accounts.slice(0, 3).map((a) => a.id))
      setSyncUncustomized(true)
    }
  }, [editorOpen, editingDistribution, initialEditorDraft, config.accounts])

  const stats = countTextStats(body)

  const toggleAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handlePickCover = async () => {
    const res = await window.creatorDock.pickAndSaveMedia()
    if (res.canceled) return
    if (res.error) {
      pushToast({ message: res.error, tone: 'error' })
      return
    }
    if (res.mediaId) setCoverMediaId(res.mediaId)
  }

  const handleDropCoverFile = (file: File) => {
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      pushToast({ message: L(lang, '仅支持 PNG、JPG、WebP 图片', 'Only PNG, JPG, WebP supported'), tone: 'error' })
      return
    }
    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return
      const res = await window.creatorDock.saveMediaDataUrl(reader.result)
      if (res.error || !res.mediaId) {
        pushToast({ message: res.error ?? L(lang, '保存封面失败', 'Failed to save cover'), tone: 'error' })
      } else {
        setCoverMediaId(res.mediaId)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSave = async () => {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError(L(lang, '请填写内容标题。', 'Title is required.'))
      return
    }
    if (selectedAccountIds.length === 0) {
      setError(L(lang, '请至少选择一个目标发布平台。', 'Select at least one target platform.'))
      return
    }

    const parsedTags = tagsInput
      .split(/[,，\n#]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15)

    const now = new Date().toISOString()
    const existingByAcc = new Map((editingDistribution?.targets ?? []).map((t) => [t.accountId, t]))
    const accountById = new Map(config.accounts.map((a) => [a.id, a]))

    const targets: DistributionTarget[] = []
    for (const accId of selectedAccountIds) {
      const existing = existingByAcc.get(accId)
      const acc = accountById.get(accId)
      if (!acc && !existing) continue

      const snapshot = acc
        ? {
            displayName: acc.displayName,
            platformPresetId: acc.platformPresetId,
            destinationUrl: acc.destinationUrl,
            browserTarget: acc.browserTarget,
            profileDirectoryName: acc.profileDirectoryName,
          }
        : existing!.accountSnapshot

      if (existing) {
        const shouldSync = syncUncustomized && !existing.customized
        targets.push({
          ...existing,
          accountSnapshot: snapshot,
          title: shouldSync ? cleanTitle : existing.title,
          body: shouldSync ? body : existing.body,
          tags: shouldSync ? parsedTags : existing.tags,
        })
      } else {
        targets.push({
          accountId: accId,
          accountSnapshot: snapshot,
          title: cleanTitle,
          body,
          tags: parsedTags,
          status: 'pending',
          customized: false,
        })
      }
    }

    if (targets.length === 0) {
      setError(L(lang, '选中的平台账号无效，请重新选择。', 'Selected accounts are invalid.'))
      return
    }

    setSaving(true)
    const nextDist: Distribution = {
      id: editingDistribution?.id ?? `dist-${crypto.randomUUID()}`,
      title: cleanTitle,
      body,
      tags: parsedTags,
      ...(coverMediaId ? { coverMediaId } : {}),
      ...(scheduledFor.trim() ? { scheduledFor: scheduledFor.trim() } : {}),
      targets,
      createdAt: editingDistribution?.createdAt ?? now,
      updatedAt: now,
      archived: editingDistribution?.archived ?? false,
    }

    const ok = await saveDistribution(nextDist)
    setSaving(false)
    if (ok) {
      pushToast({
        message: editingDistribution
          ? L(lang, '母稿已更新', 'Master draft updated')
          : L(lang, '已创建新分发任务', 'New dispatch created'),
        tone: 'success',
      })
      closeDistributionEditor()
    }
  }

  return (
    <Modal
      open={editorOpen}
      onClose={closeDistributionEditor}
      title={editingDistribution ? L(lang, '编辑分发母稿', 'Edit Master Draft') : L(lang, '新建分发内容', 'New Dispatch')}
      subtitle={L(lang, '撰写一次母稿与封面，再按各平台习惯分别微调并逐一发布。', 'Write once, attach a cover, and tailor for each platform.')}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <span className="mr-auto text-[11px] text-[var(--ink-faint)]">⌘/Ctrl + Enter {L(lang, '快速保存', 'Save')}</span>
          <button
            type="button"
            onClick={closeDistributionEditor}
            className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
          >
            {L(lang, '取消', 'Cancel')}
          </button>
          <button
            type="button"
            data-testid="editor-save-btn"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold"
          >
            {saving ? L(lang, '保存中…', 'Saving…') : editingDistribution ? L(lang, '保存修改', 'Save Changes') : L(lang, '创建分发', 'Create Dispatch')}
          </button>
        </>
      }
    >
      <div
        className="space-y-4"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            void handleSave()
          }
        }}
      >
        {error && (
          <div className="px-3 py-2 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5" htmlFor="dist-title-input">
            {L(lang, '母稿标题', 'Master Title')}
          </label>
          <input
            id="dist-title-input"
            data-testid="editor-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={L(lang, '例如：为什么我把工作流迁到了本地桌面端', 'e.g. Moving my publishing workflow to a native desktop app')}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-[var(--ink-muted)]" htmlFor="dist-body-input">
              {L(lang, '母稿正文（支持 Markdown）', 'Master Body (Markdown supported)')}
            </label>
            <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
              {stats.chars} {L(lang, '字符', 'chars')} · {L(lang, `约 ${stats.readingMinutes} 分钟阅读`, `~${stats.readingMinutes} min read`)}
            </span>
          </div>
          <textarea
            id="dist-body-input"
            data-testid="editor-body-input"
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={L(
              lang,
              '写下你的核心内容。复制富文本时会自动转换成适合公众号、知乎的干净排版；复制纯文本时会自动去除 Markdown 符号。',
              'Draft your core content. Rich copy renders inline styles for WeChat/Zhihu; plain copy strips Markdown cleanly.',
            )}
            className="w-full px-3 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-[13px] leading-relaxed text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] resize-y"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5" htmlFor="dist-tags-input">
              {L(lang, '话题标签（逗号分隔）', 'Tags (comma separated)')}
            </label>
            <input
              id="dist-tags-input"
              data-testid="editor-tags-input"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder={L(lang, '效率工具, 独立开发', 'productivity, indie')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)] mb-1.5" htmlFor="dist-schedule-input">
              <Calendar className="w-3.5 h-3.5" />
              <span>{L(lang, '计划发布时间（可选）', 'Schedule (optional)')}</span>
            </label>
            <input
              id="dist-schedule-input"
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '封面图片（支持拖拽）', 'Cover (drag & drop)')}</span>
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDraggingCover(true)
              }}
              onDragLeave={() => setDraggingCover(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDraggingCover(false)
                const file = e.dataTransfer.files?.[0]
                if (file) handleDropCoverFile(file)
              }}
              className={`flex items-center gap-2 rounded-lg transition-colors ${draggingCover ? 'ring-2 ring-[var(--accent)]' : ''}`}
            >
              {coverMediaId ? (
                <>
                  <img
                    src={`cd-media://${coverMediaId}`}
                    alt=""
                    className="w-11 h-9 rounded-md object-cover border border-[var(--border)]"
                  />
                  <button
                    type="button"
                    onClick={() => void handlePickCover()}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                  >
                    {L(lang, '更换', 'Replace')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoverMediaId(undefined)}
                    className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    title={L(lang, '移除封面', 'Remove cover')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handlePickCover()}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed border-[var(--border)] hover:border-[var(--accent)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{L(lang, '上传 / 拖入图片', 'Upload / Drop')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              {L(lang, `目标发布平台（已选 ${selectedAccountIds.length} 个）`, `Target Platforms (${selectedAccountIds.length} selected)`)}
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setSelectedAccountIds(config.accounts.map((a) => a.id))}
                className="text-[var(--accent)] hover:underline"
              >
                {L(lang, '全选', 'Select all')}
              </button>
              <span className="text-[var(--border)]">|</span>
              <button
                type="button"
                onClick={() => setSelectedAccountIds([])}
                className="text-[var(--ink-muted)] hover:underline"
              >
                {L(lang, '清空', 'Clear')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
            {config.accounts.map((acc) => {
              const checked = selectedAccountIds.includes(acc.id)
              return (
                <label
                  key={acc.id}
                  data-testid={`editor-account-${acc.id}`}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                      : 'border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAccount(acc.id)}
                    className="accent-[var(--accent)] shrink-0"
                  />
                  <PlatformIcon presetId={acc.platformPresetId} size={18} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{acc.displayName}</div>
                    {acc.browserTarget !== 'default' && (
                      <div className="text-[10px] text-[var(--ink-faint)] truncate">
                        {formatBrowserLabel(acc.browserTarget, acc.profileDirectoryName, detectedBrowsers, lang)}
                      </div>
                    )}
                  </div>
                </label>
              )
            })}
          </div>
        </div>

        {editingDistribution && (
          <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={syncUncustomized}
              onChange={(e) => setSyncUncustomized(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>
              {L(
                lang,
                '同步更新尚未单独修改过的平台文案（已独立微调的平台保留原样）',
                'Sync updates to uncustomized platforms (customized variants stay untouched)',
              )}
            </span>
          </label>
        )}
      </div>
    </Modal>
  )
}
