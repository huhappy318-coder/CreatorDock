import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { platformPresets } from '@shared/catalog'
import type { BrowserTarget, PlatformAccount } from '@shared/types'
import { isSafeHttpUrl, isSafeProfileDirectory } from '@shared/validation'
import { Modal } from '@renderer/components/Modal'
import { PlatformIcon } from '@renderer/components/PlatformIcon'
import { useApp } from '@renderer/store/useAppStore'

export function PlatformsView() {
  const {
    appInfo,
    config,
    detectedBrowsers,
    refreshBrowsers,
    updateConfig,
    launchAccount,
    pushToast,
  } = useApp()

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PlatformAccount | null>(null)

  const [presetFilter, setPresetFilter] = useState('')
  const [platformPresetId, setPlatformPresetId] = useState<string | undefined>('xiaohongshu')
  const [displayName, setDisplayName] = useState('')
  const [destinationUrl, setDestinationUrl] = useState('')
  const [browserTarget, setBrowserTarget] = useState<BrowserTarget>('default')
  const [profileDirectoryName, setProfileDirectoryName] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')

  const openAddModal = (presetId?: string) => {
    const preset = platformPresets.find((p) => p.id === (presetId ?? 'xiaohongshu'))
    setEditing(null)
    setPresetFilter('')
    setPlatformPresetId(preset?.id)
    setDisplayName(preset ? preset.nameZh : '')
    setDestinationUrl(preset ? preset.url : 'https://')
    setBrowserTarget('default')
    setProfileDirectoryName('')
    setNotes('')
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (account: PlatformAccount) => {
    setEditing(account)
    setPresetFilter('')
    setPlatformPresetId(account.platformPresetId)
    setDisplayName(account.displayName)
    setDestinationUrl(account.destinationUrl)
    setBrowserTarget(account.browserTarget)
    setProfileDirectoryName(account.profileDirectoryName ?? '')
    setNotes(account.notes ?? '')
    setFormError('')
    setModalOpen(true)
  }

  const selectedBrowserInfo = useMemo(
    () => detectedBrowsers.find((b) => b.id === browserTarget),
    [detectedBrowsers, browserTarget],
  )

  const handleSaveAccount = async () => {
    const cleanName = displayName.trim()
    const cleanUrl = destinationUrl.trim()
    const cleanProfile = profileDirectoryName.trim() || undefined

    if (!cleanName) {
      setFormError('请填写账号显示名称。')
      return
    }
    if (!isSafeHttpUrl(cleanUrl)) {
      setFormError('请输入有效的 http:// 或 https:// 网址。')
      return
    }
    if (!isSafeProfileDirectory(cleanProfile)) {
      setFormError('配置文件目录名称须为 Default 或 Profile N（如 Profile 2）。')
      return
    }

    const now = new Date().toISOString()
    let nextAccounts: PlatformAccount[]
    if (editing) {
      nextAccounts = config.accounts.map((acc) =>
        acc.id === editing.id
          ? {
              ...acc,
              displayName: cleanName,
              destinationUrl: cleanUrl,
              browserTarget,
              ...(cleanProfile ? { profileDirectoryName: cleanProfile } : { profileDirectoryName: undefined }),
              platformPresetId,
              notes: notes.trim() || undefined,
            }
          : acc,
      )
    } else {
      const created: PlatformAccount = {
        id: `acc-${crypto.randomUUID().slice(0, 8)}`,
        displayName: cleanName,
        destinationUrl: cleanUrl,
        browserTarget,
        ...(cleanProfile ? { profileDirectoryName: cleanProfile } : {}),
        platformPresetId,
        notes: notes.trim() || undefined,
        order: config.accounts.length,
        createdAt: now,
      }
      nextAccounts = [...config.accounts, created]
    }

    const ok = await updateConfig({ ...config, accounts: nextAccounts })
    if (ok) {
      pushToast({ message: editing ? '账号入口已更新' : '已添加平台账号', tone: 'success' })
      setModalOpen(false)
    }
  }

  const moveAccount = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta
    if (targetIdx < 0 || targetIdx >= config.accounts.length) return
    const copy = [...config.accounts]
    const [item] = copy.splice(index, 1)
    copy.splice(targetIdx, 0, item)
    const reordered = copy.map((acc, idx) => ({ ...acc, order: idx }))
    await updateConfig({ ...config, accounts: reordered })
  }

  const duplicateAccount = async (account: PlatformAccount) => {
    const copy: PlatformAccount = {
      ...account,
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      displayName: `${account.displayName} (副本)`,
      order: config.accounts.length,
      createdAt: new Date().toISOString(),
    }
    const ok = await updateConfig({ ...config, accounts: [...config.accounts, copy] })
    if (ok) pushToast({ message: `已复制「${account.displayName}」`, tone: 'success' })
  }

  const deleteAccount = async (id: string) => {
    const next = config.accounts.filter((a) => a.id !== id).map((a, order) => ({ ...a, order }))
    await updateConfig({ ...config, accounts: next })
    pushToast({ message: '已移除平台入口' })
  }

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return config.accounts
    return config.accounts.filter((acc) =>
      `${acc.displayName} ${acc.destinationUrl} ${acc.profileDirectoryName ?? ''}`.toLowerCase().includes(q),
    )
  }, [config.accounts, search])

  const filteredPresets = useMemo(() => {
    const q = presetFilter.trim().toLowerCase()
    if (!q) return platformPresets
    return platformPresets.filter((p) =>
      `${p.name} ${p.nameZh} ${p.searchTerms.join(' ')}`.toLowerCase().includes(q),
    )
  }, [presetFilter])

  const isMac = appInfo?.platform === 'macos'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-4 border-b border-[var(--border)] bg-[var(--bg-surface)] ${isMac ? 'pt-7' : 'pt-4'}`}>
        <div className="flex items-center justify-between gap-4 app-no-drag mb-3">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">平台与多账号隔离</h1>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              同一平台可添加多个账号，并直接绑定本机 Chrome / Edge 配置文件实现登录会话隔离。
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await refreshBrowsers()
                pushToast({ message: '已重新扫描本机浏览器与配置文件', tone: 'success' })
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-muted)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>刷新浏览器配置</span>
            </button>
            <button
              type="button"
              data-testid="btn-add-account"
              onClick={() => openAddModal('xiaohongshu')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>添加账号</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap app-no-drag">
          <div className="relative w-72">
            <Search className="w-3.5 h-3.5 text-[var(--ink-faint)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索已配置账号或域名…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink)]"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            <span className="text-[var(--ink-faint)]">本机已检测：</span>
            {detectedBrowsers.length === 0 ? (
              <span className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)]">仅系统默认浏览器</span>
            ) : (
              detectedBrowsers.map((b) => (
                <span
                  key={b.id}
                  data-testid={`detected-browser-${b.id}`}
                  className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-medium"
                >
                  {b.label} ({b.profiles.length || 1} 配置)
                </span>
              ))
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {/* Account Grid */}
        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredAccounts.map((acc, idx) => {
              let host = acc.destinationUrl
              try {
                host = new URL(acc.destinationUrl).hostname
              } catch {
                // Keep raw
              }
              return (
                <div
                  key={acc.id}
                  data-testid={`account-card-${acc.id}`}
                  className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] flex flex-col justify-between gap-3 hover:border-[var(--ink-faint)]/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlatformIcon presetId={acc.platformPresetId} size={36} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--ink)] truncate">{acc.displayName}</div>
                        <div className="text-[11px] text-[var(--ink-faint)] truncate">{host}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void launchAccount(acc)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent)] text-[var(--accent)] hover:text-white text-xs font-semibold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>打开</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)] truncate">
                      {acc.browserTarget === 'default'
                        ? '默认浏览器'
                        : `${acc.browserTarget}${acc.profileDirectoryName ? ` · ${acc.profileDirectoryName}` : ''}`}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void moveAccount(idx, -1)}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 text-[var(--ink-muted)]"
                        title="前移"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.accounts.length - 1}
                        onClick={() => void moveAccount(idx, 1)}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 text-[var(--ink-muted)]"
                        title="后移"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(acc)}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                        title="编辑"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void duplicateAccount(acc)}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                        title="复制为同平台第二个账号"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAccount(acc.id)}
                        className="p-1 rounded hover:bg-[var(--danger-soft)] text-[var(--ink-muted)] hover:text-[var(--danger)]"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Quick Catalog */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
              内置 34+ 平台快捷目录（点击添加）
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {platformPresets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openAddModal(p.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
              >
                <PlatformIcon presetId={p.id} size={16} />
                <span>{p.nameZh}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Add / Edit Account Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? '编辑平台账号' : '添加平台账号'}
        subtitle="支持同一个平台绑定不同的 Chrome / Edge 配置文件（如工作号、个人号）。"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink-muted)]"
            >
              取消
            </button>
            <button
              type="button"
              data-testid="account-modal-save"
              onClick={() => void handleSaveAccount()}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              保存账号
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium">
              {formError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">选择平台预设（或自定义）</span>
              <input
                type="text"
                value={presetFilter}
                onChange={(e) => setPresetFilter(e.target.value)}
                placeholder="筛选平台…"
                className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[11px]"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-h-32 overflow-y-auto p-1 border border-[var(--border)] rounded-lg bg-[var(--bg-canvas)]">
              <button
                type="button"
                onClick={() => {
                  setPlatformPresetId(undefined)
                  if (!editing) {
                    setDisplayName('')
                    setDestinationUrl('https://')
                  }
                }}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-left ${
                  !platformPresetId ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold' : 'hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span className="truncate">自定义链接</span>
              </button>
              {filteredPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPlatformPresetId(p.id)
                    if (!editing) {
                      setDisplayName(p.nameZh)
                      setDestinationUrl(p.url)
                    }
                  }}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-left ${
                    platformPresetId === p.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <PlatformIcon presetId={p.id} size={16} />
                  <span className="truncate">{p.nameZh}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">账号显示名称</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：公众号 · 科技号"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">发布后台网址</label>
              <input
                type="url"
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">打开使用的浏览器</label>
              <select
                value={browserTarget}
                onChange={(e) => {
                  const next = e.target.value as BrowserTarget
                  setBrowserTarget(next)
                  if (next === 'default' || next === 'arc') setProfileDirectoryName('')
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="default">系统默认浏览器</option>
                <option value="chrome">Google Chrome {detectedBrowsers.some((b) => b.id === 'chrome') ? '(已安装)' : ''}</option>
                <option value="edge">Microsoft Edge {detectedBrowsers.some((b) => b.id === 'edge') ? '(已安装)' : ''}</option>
                <option value="brave">Brave {detectedBrowsers.some((b) => b.id === 'brave') ? '(已安装)' : ''}</option>
                <option value="arc">Arc {detectedBrowsers.some((b) => b.id === 'arc') ? '(已安装)' : ''}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">浏览器配置文件 (Profile)</label>
              {browserTarget === 'default' || browserTarget === 'arc' ? (
                <input
                  type="text"
                  disabled
                  value="无需指定配置文件"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-faint)]"
                />
              ) : selectedBrowserInfo && selectedBrowserInfo.profiles.length > 0 ? (
                <select
                  value={profileDirectoryName}
                  onChange={(e) => setProfileDirectoryName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="">不指定（使用上次活跃窗口）</option>
                  {selectedBrowserInfo.profiles.map((prof) => (
                    <option key={prof.directory} value={prof.directory}>
                      {prof.name} ({prof.directory})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={profileDirectoryName}
                  onChange={(e) => setProfileDirectoryName(e.target.value)}
                  placeholder="可选：Default 或 Profile 1"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                />
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
