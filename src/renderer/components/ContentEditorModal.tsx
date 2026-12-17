import { useEffect, useState } from 'react'
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react'
import { countTextStats } from '@shared/markdown'
import type { Distribution, DistributionTarget } from '@shared/types'
import { useApp } from '@renderer/store/useAppStore'
import { Modal } from './Modal'
import { PlatformIcon } from './PlatformIcon'

export function ContentEditorModal() {
  const {
    config,
    editorOpen,
    editingDistribution,
    closeDistributionEditor,
    saveDistribution,
    pushToast,
  } = useApp()

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [coverMediaId, setCoverMediaId] = useState<string | undefined>()
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [syncUncustomized, setSyncUncustomized] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!editorOpen) return
    setError('')
    if (editingDistribution) {
      setTitle(editingDistribution.title)
      setBody(editingDistribution.body)
      setTagsInput(editingDistribution.tags.join(', '))
      setCoverMediaId(editingDistribution.coverMediaId)
      setSelectedAccountIds(editingDistribution.targets.map((t) => t.accountId))
      setSyncUncustomized(true)
    } else {
      setTitle('')
      setBody('')
      setTagsInput('')
      setCoverMediaId(undefined)
      setSelectedAccountIds(config.accounts.slice(0, 3).map((a) => a.id))
      setSyncUncustomized(true)
    }
  }, [editorOpen, editingDistribution, config.accounts])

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

  const handleSave = async () => {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('请填写内容标题。')
      return
    }
    if (selectedAccountIds.length === 0) {
      setError('请至少选择一个目标发布平台。')
      return
    }

    const parsedTags = tagsInput
      .split(/[,，\n#]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15)

    const now = new Date().toISOString()
    const existingByAcc = new Map(
      (editingDistribution?.targets ?? []).map((t) => [t.accountId, t]),
    )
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
      setError('选中的平台账号无效，请重新选择。')
      return
    }

    setSaving(true)
    const nextDist: Distribution = {
      id: editingDistribution?.id ?? `dist-${crypto.randomUUID()}`,
      title: cleanTitle,
      body,
      tags: parsedTags,
      ...(coverMediaId ? { coverMediaId } : {}),
      targets,
      createdAt: editingDistribution?.createdAt ?? now,
      updatedAt: now,
      archived: editingDistribution?.archived ?? false,
    }

    const ok = await saveDistribution(nextDist)
    setSaving(false)
    if (ok) {
      pushToast({ message: editingDistribution ? '母稿已更新' : '已创建新分发任务', tone: 'success' })
      closeDistributionEditor()
    }
  }

  return (
    <Modal
      open={editorOpen}
      onClose={closeDistributionEditor}
      title={editingDistribution ? '编辑分发母稿' : '新建分发内容'}
      subtitle="撰写一次母稿与封面，再按各平台习惯分别微调并逐一发布。"
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={closeDistributionEditor}
            className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
          >
            取消
          </button>
          <button
            type="button"
            data-testid="editor-save-btn"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold"
          >
            {saving ? '保存中…' : editingDistribution ? '保存修改' : '创建分发'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="px-3 py-2 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5" htmlFor="dist-title-input">
            母稿标题
          </label>
          <input
            id="dist-title-input"
            data-testid="editor-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：为什么我把工作流迁到了本地桌面端"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-[var(--ink-muted)]" htmlFor="dist-body-input">
              母稿正文（支持 Markdown）
            </label>
            <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
              {stats.chars} 字符 · 约 {stats.readingMinutes} 分钟阅读
            </span>
          </div>
          <textarea
            id="dist-body-input"
            data-testid="editor-body-input"
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="写下你的核心内容。复制富文本时会自动转换成适合公众号、知乎的干净排版；复制纯文本时会自动去除 Markdown 符号。"
            className="w-full px-3 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-[13px] leading-relaxed text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] resize-y"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5" htmlFor="dist-tags-input">
              话题标签（逗号或空格分隔）
            </label>
            <input
              id="dist-tags-input"
              data-testid="editor-tags-input"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="效率工具, 独立开发, 桌面应用"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">封面图片（本地保存，不占浏览器额度）</span>
            <div className="flex items-center gap-2.5">
              {coverMediaId ? (
                <>
                  <img
                    src={`cd-media://${coverMediaId}`}
                    alt="封面缩略图"
                    className="w-12 h-9 rounded-md object-cover border border-[var(--border)]"
                  />
                  <button
                    type="button"
                    onClick={() => void handlePickCover()}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                  >
                    更换
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoverMediaId(undefined)}
                    className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    title="移除封面"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handlePickCover()}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-dashed border-[var(--border)] hover:border-[var(--accent)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>上传 PNG / JPG / WebP 封面</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              目标发布平台（已选 {selectedAccountIds.length} 个）
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setSelectedAccountIds(config.accounts.map((a) => a.id))}
                className="text-[var(--accent)] hover:underline"
              >
                全选
              </button>
              <span className="text-[var(--border)]">|</span>
              <button
                type="button"
                onClick={() => setSelectedAccountIds([])}
                className="text-[var(--ink-muted)] hover:underline"
              >
                清空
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
                    className="accent-[var(--accent)]"
                  />
                  <PlatformIcon presetId={acc.platformPresetId} size={18} />
                  <span className="text-xs font-medium truncate">{acc.displayName}</span>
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
            <span>同步更新尚未单独修改过的平台文案（已独立微调的平台保留原样）</span>
          </label>
        )}
      </div>
    </Modal>
  )
}
