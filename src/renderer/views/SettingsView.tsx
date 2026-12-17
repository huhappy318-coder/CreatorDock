import { useState } from 'react'
import {
  Archive,
  CheckCircle2,
  FolderOpen,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { MODEL_PRESETS, PROVIDER_OPTIONS, createModelProfileFromPreset } from '@shared/aiPrompt'
import type { CoverProfile, ModelProfile, ProviderKind } from '@shared/types'
import { isSafeHttpUrl } from '@shared/validation'
import { useApp } from '@renderer/store/useAppStore'

export function SettingsView() {
  const {
    appInfo,
    config,
    aiConfig,
    updateConfig,
    updateAiConfig,
    refreshAllData,
    pushToast,
  } = useApp()

  // New model form
  const [presetId, setPresetId] = useState(MODEL_PRESETS[0].id)
  const [provider, setProvider] = useState<ProviderKind>(MODEL_PRESETS[0].provider)
  const [modelName, setModelName] = useState(MODEL_PRESETS[0].label)
  const [baseUrl, setBaseUrl] = useState(MODEL_PRESETS[0].baseUrl)
  const [modelId, setModelId] = useState(MODEL_PRESETS[0].model)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [testingId, setTestingId] = useState<string | null>(null)
  const [discoveredModels, setDiscoveredModels] = useState<Array<{ id: string; label: string }>>([])

  // New cover profile form
  const [coverName, setCoverName] = useState('OpenAI 图像生成')
  const [coverEndpoint, setCoverEndpoint] = useState('https://api.openai.com/v1/images/generations')
  const [coverModel, setCoverModel] = useState('gpt-image-1')
  const [coverApiKey, setCoverApiKey] = useState('')

  const handlePresetChange = (id: string) => {
    setPresetId(id)
    const preset = MODEL_PRESETS.find((p) => p.id === id)
    if (preset) {
      setProvider(preset.provider)
      setModelName(preset.label)
      setBaseUrl(preset.baseUrl)
      setModelId(preset.model)
    }
  }

  const handleAddModel = async () => {
    if (!modelName.trim() || !modelId.trim() || !isSafeHttpUrl(baseUrl)) {
      pushToast({ message: '请检查模型名称、Model ID 与有效的 Base URL', tone: 'error' })
      return
    }
    const id = `model-${crypto.randomUUID().slice(0, 8)}`
    const profile: ModelProfile = {
      ...createModelProfileFromPreset(
        { id: presetId, label: modelName.trim(), provider, baseUrl: baseUrl.trim(), model: modelId.trim() },
        id,
      ),
    }

    if (apiKeyInput.trim()) {
      const secretRes = await window.creatorDock.setAiSecret(`model:${id}`, apiKeyInput.trim())
      profile.hasApiKey = true
      profile.apiKeyPreview = secretRes.preview
    }

    await updateAiConfig({
      ...aiConfig,
      models: [...aiConfig.models, profile],
    })
    setApiKeyInput('')
    pushToast({ message: '模型配置已保存（密钥已存入系统保险库）', tone: 'success' })
  }

  const handleAddCoverProfile = async () => {
    if (!coverName.trim() || !coverModel.trim() || !isSafeHttpUrl(coverEndpoint)) {
      pushToast({ message: '请检查生图接口 URL 与模型名称', tone: 'error' })
      return
    }
    const id = `cover-${crypto.randomUUID().slice(0, 8)}`
    const profile: CoverProfile = {
      id,
      name: coverName.trim(),
      endpoint: coverEndpoint.trim(),
      model: coverModel.trim(),
      defaultSize: '1024x1024',
      enabled: true,
    }
    if (coverApiKey.trim()) {
      const sec = await window.creatorDock.setAiSecret(`cover:${id}`, coverApiKey.trim())
      profile.hasApiKey = true
      profile.apiKeyPreview = sec.preview
    }
    await updateAiConfig({ ...aiConfig, covers: [...aiConfig.covers, profile] })
    setCoverApiKey('')
    pushToast({ message: '生图配置已保存', tone: 'success' })
  }

  const handleTestModel = async (id: string) => {
    setTestingId(id)
    const res = await window.creatorDock.testAiConnection(id)
    setTestingId(null)
    if (res.ok) {
      pushToast({ message: `连接成功 (${res.latencyMs ?? 0}ms)`, tone: 'success' })
    } else {
      pushToast({ message: res.error ?? '连接失败', tone: 'error' })
    }
  }

  const handleDiscoverModels = async (id: string) => {
    const res = await window.creatorDock.discoverModels(id)
    if (!res.ok) {
      pushToast({ message: res.error ?? '拉取模型列表失败', tone: 'error' })
      return
    }
    setDiscoveredModels(res.models.slice(0, 40))
    pushToast({ message: `拉取到 ${res.models.length} 个可用模型`, tone: 'success' })
  }

  const isMac = appInfo?.platform === 'macos'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-4 border-b border-[var(--border)] bg-[var(--bg-surface)] ${isMac ? 'pt-7' : 'pt-4'}`}>
        <div className="app-no-drag">
          <h1 className="text-base font-semibold text-[var(--ink)]">设置与数据管理</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            桌面端外观、伴侣窗位置、系统钥匙串密钥管理与完整 ZIP 备份。
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Appearance & Behavior */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <h2 className="text-sm font-semibold">外观与工作流偏好</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">界面主题</label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] text-xs">
                  {(
                    [
                      ['system', '跟随系统'],
                      ['light', '浅色'],
                      ['dark', '深色'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      data-testid={`theme-btn-${val}`}
                      onClick={() => void updateConfig({ ...config, theme: val })}
                      className={`py-1.5 rounded-md font-medium ${
                        config.theme === val ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">界面语言</label>
                <select
                  value={config.language}
                  onChange={(e) => void updateConfig({ ...config, language: e.target.value as 'zh-CN' | 'en' })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="zh-CN">简体中文</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">悬浮伴侣停靠边</label>
                <select
                  value={config.companionEdge}
                  onChange={(e) => void updateConfig({ ...config, companionEdge: e.target.value as 'left' | 'right' })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="right">屏幕右侧（推荐）</option>
                  <option value="left">屏幕左侧</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1 text-xs text-[var(--ink-muted)]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoNextAfterPublish}
                  onChange={(e) => void updateConfig({ ...config, autoNextAfterPublish: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>标记已发布后自动切换到下一个待发平台</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoCopyOnLaunch}
                  onChange={(e) => void updateConfig({ ...config, autoCopyOnLaunch: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>点「打开发布后台」时自动复制当前平台标题</span>
              </label>
            </div>
          </section>

          {/* AI Models & Keychain */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold">AI 文本模型（自带 Key，可选）</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  在主进程发起直连请求（无浏览器跨域限制），API Key 使用系统级加密存储，导出备份时自动剥离。
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--success-soft)] text-[var(--success)] text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {appInfo?.encryptionAvailable
                    ? appInfo.platform === 'macos'
                      ? 'macOS 钥匙串加密已就绪'
                      : 'Windows DPAPI 加密已就绪'
                    : '本地密钥存储已就绪'}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border)]">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">快捷预设</label>
                <select
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs"
                >
                  {MODEL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">协议类型</label>
                <select
                  value={provider}
                  onChange={(e) => {
                    const next = e.target.value as ProviderKind
                    setProvider(next)
                    const opt = PROVIDER_OPTIONS.find((o) => o.id === next)
                    if (opt) setBaseUrl(opt.defaultBaseUrl)
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs"
                >
                  {PROVIDER_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">显示名称</label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">Model ID</label>
                <input
                  type="text"
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">Base URL</label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                  API Key（Ollama 本地可留空）
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs font-mono"
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleAddModel()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加模型配置</span>
                </button>
              </div>
            </div>

            {aiConfig.models.length > 0 && (
              <div className="space-y-2">
                {aiConfig.models.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">{m.name}</span>
                        <span className="text-[11px] font-mono text-[var(--ink-faint)]">{m.model}</span>
                        {m.hasApiKey && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-mono">
                            <KeyRound className="w-3 h-3" />
                            {m.apiKeyPreview}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--ink-faint)] truncate">{m.baseUrl}</div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDiscoverModels(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>拉取模型</span>
                      </button>
                      <button
                        type="button"
                        disabled={testingId === m.id}
                        onClick={() => void handleTestModel(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{testingId === m.id ? '测试中…' : '测试连接'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await window.creatorDock.deleteAiSecret(`model:${m.id}`)
                          await updateAiConfig({
                            ...aiConfig,
                            models: aiConfig.models.filter((x) => x.id !== m.id),
                          })
                        }}
                        className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {discoveredModels.length > 0 && (
              <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]">
                <div className="text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">点击填入 Model ID：</div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {discoveredModels.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setModelId(item.id)}
                      className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[11px] font-mono hover:border-[var(--accent)]"
                    >
                      {item.id}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* AI Cover Profile */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
            <h2 className="text-sm font-semibold">AI 封面生图接口（可选）</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={coverName}
                onChange={(e) => setCoverName(e.target.value)}
                placeholder="名称"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
              <input
                type="url"
                value={coverEndpoint}
                onChange={(e) => setCoverEndpoint(e.target.value)}
                placeholder="Images Endpoint"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs font-mono"
              />
              <input
                type="text"
                value={coverModel}
                onChange={(e) => setCoverModel(e.target.value)}
                placeholder="Model (gpt-image-1)"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs font-mono"
              />
              <input
                type="password"
                value={coverApiKey}
                onChange={(e) => setCoverApiKey(e.target.value)}
                placeholder="API Key"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleAddCoverProfile()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>保存生图配置</span>
            </button>
            {aiConfig.covers.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs">
                <span>{c.name} · {c.model}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await window.creatorDock.deleteAiSecret(`cover:${c.id}`)
                    await updateAiConfig({ ...aiConfig, covers: aiConfig.covers.filter((x) => x.id !== c.id) })
                  }}
                  className="text-[var(--danger)]"
                >
                  删除
                </button>
              </div>
            ))}
          </section>

          {/* Local Data & Backup */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold">本机数据目录与完整备份</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-mono truncate max-w-xl">
                  {appInfo?.dataDir ?? ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void window.creatorDock.openDataDir()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>打开数据文件夹</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                data-testid="btn-export-zip"
                onClick={async () => {
                  const res = await window.creatorDock.exportBackupZip()
                  if (res.ok) pushToast({ message: '完整备份 (.zip) 导出成功，不含 API 密钥', tone: 'success' })
                  else if (res.error) pushToast({ message: res.error, tone: 'error' })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>导出完整备份 (.zip)</span>
              </button>

              <button
                type="button"
                data-testid="btn-import-zip"
                onClick={async () => {
                  const res = await window.creatorDock.importBackupZip()
                  if (res.canceled) return
                  if (!res.ok || !res.result) {
                    pushToast({ message: res.error ?? '导入失败', tone: 'error' })
                    return
                  }
                  await refreshAllData()
                  pushToast({
                    message: `已合并：新增 ${res.result.distributionsAdded} 篇分发、${res.result.accountsAdded} 个账号、${res.result.mediaImported} 张封面`,
                    tone: 'success',
                  })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>导入备份 (.zip)</span>
              </button>

              <button
                type="button"
                data-testid="btn-import-legacy"
                onClick={async () => {
                  const res = await window.creatorDock.importLegacyJson()
                  if (res.canceled) return
                  if (!res.ok || !res.result) {
                    pushToast({ message: res.error ?? '导入旧版 JSON 失败', tone: 'error' })
                    return
                  }
                  await refreshAllData()
                  pushToast({
                    message: `已从旧版导入：${res.result.distributionsAdded + res.result.distributionsUpdated} 篇分发，${res.result.accountsAdded + res.result.accountsUpdated} 个账号`,
                    tone: 'success',
                  })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>迁移旧版 CreatorDock JSON</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
