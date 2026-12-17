import { useEffect, useState } from 'react'
import {
  Archive,
  CheckCircle2,
  Edit3,
  FolderOpen,
  HardDrive,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { MODEL_PRESETS, PROVIDER_OPTIONS, createModelProfileFromPreset } from '@shared/aiPrompt'
import { formatBytes, L, t } from '@shared/i18n'
import type { CoverProfile, ModelProfile, ProviderKind, StorageStats } from '@shared/types'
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

  const lang = config.language
  const [editingModelId, setEditingModelId] = useState<string | null>(null)
  const [presetId, setPresetId] = useState(MODEL_PRESETS[0].id)
  const [provider, setProvider] = useState<ProviderKind>(MODEL_PRESETS[0].provider)
  const [modelName, setModelName] = useState(MODEL_PRESETS[0].label)
  const [baseUrl, setBaseUrl] = useState(MODEL_PRESETS[0].baseUrl)
  const [modelId, setModelId] = useState(MODEL_PRESETS[0].model)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [testingId, setTestingId] = useState<string | null>(null)
  const [discoveredModels, setDiscoveredModels] = useState<Array<{ id: string; label: string }>>([])

  const [coverName, setCoverName] = useState('OpenAI 图像生成')
  const [coverEndpoint, setCoverEndpoint] = useState('https://api.openai.com/v1/images/generations')
  const [coverModel, setCoverModel] = useState('gpt-image-1')
  const [coverApiKey, setCoverApiKey] = useState('')

  const [storageStats, setStorageStats] = useState<StorageStats | null>(null)
  const [cleaningMedia, setCleaningMedia] = useState(false)

  const loadStats = async () => {
    const stats = await window.creatorDock.getStorageStats()
    setStorageStats(stats)
  }

  useEffect(() => {
    void loadStats()
  }, [])

  const resetModelForm = () => {
    setEditingModelId(null)
    setPresetId(MODEL_PRESETS[0].id)
    setProvider(MODEL_PRESETS[0].provider)
    setModelName(MODEL_PRESETS[0].label)
    setBaseUrl(MODEL_PRESETS[0].baseUrl)
    setModelId(MODEL_PRESETS[0].model)
    setApiKeyInput('')
  }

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

  const handleStartEditModel = (m: ModelProfile) => {
    setEditingModelId(m.id)
    setProvider(m.provider)
    setModelName(m.name)
    setBaseUrl(m.baseUrl)
    setModelId(m.model)
    setApiKeyInput('')
  }

  const handleSaveModel = async () => {
    if (!modelName.trim() || !modelId.trim() || !isSafeHttpUrl(baseUrl)) {
      pushToast({ message: L(lang, '请检查模型名称、Model ID 与有效的 Base URL', 'Check model name, Model ID, and valid Base URL'), tone: 'error' })
      return
    }

    if (editingModelId) {
      const existing = aiConfig.models.find((m) => m.id === editingModelId)
      if (!existing) return
      let hasApiKey = existing.hasApiKey
      let apiKeyPreview = existing.apiKeyPreview
      if (apiKeyInput.trim()) {
        const secretRes = await window.creatorDock.setAiSecret(`model:${editingModelId}`, apiKeyInput.trim())
        hasApiKey = true
        apiKeyPreview = secretRes.preview
      }
      const updated: ModelProfile = {
        ...existing,
        name: modelName.trim(),
        provider,
        baseUrl: baseUrl.trim(),
        model: modelId.trim(),
        hasApiKey,
        apiKeyPreview,
      }
      await updateAiConfig({
        ...aiConfig,
        models: aiConfig.models.map((m) => (m.id === editingModelId ? updated : m)),
      })
      resetModelForm()
      pushToast({ message: L(lang, '模型配置已更新', 'Model profile updated'), tone: 'success' })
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
    resetModelForm()
    pushToast({ message: L(lang, '模型配置已保存（密钥已存入系统保险库）', 'Model saved securely in system vault'), tone: 'success' })
  }

  const handleAddCoverProfile = async () => {
    if (!coverName.trim() || !coverModel.trim() || !isSafeHttpUrl(coverEndpoint)) {
      pushToast({ message: L(lang, '请检查生图接口 URL 与模型名称', 'Check image endpoint URL and model'), tone: 'error' })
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
    pushToast({ message: L(lang, '生图配置已保存', 'Image profile saved'), tone: 'success' })
  }

  const handleTestModel = async (id: string) => {
    setTestingId(id)
    const res = await window.creatorDock.testAiConnection(id)
    setTestingId(null)
    if (res.ok) {
      pushToast({ message: L(lang, `连接成功 (${res.latencyMs ?? 0}ms)`, `Connected (${res.latencyMs ?? 0}ms)`), tone: 'success' })
    } else {
      pushToast({ message: res.error ?? L(lang, '连接失败', 'Connection failed'), tone: 'error' })
    }
  }

  const handleDiscoverModels = async (id: string) => {
    const res = await window.creatorDock.discoverModels(id)
    if (!res.ok) {
      pushToast({ message: res.error ?? L(lang, '拉取模型列表失败', 'Model discovery failed'), tone: 'error' })
      return
    }
    setDiscoveredModels(res.models.slice(0, 40))
    pushToast({ message: L(lang, `拉取到 ${res.models.length} 个可用模型`, `Found ${res.models.length} models`), tone: 'success' })
  }

  const isMac = appInfo?.platform === 'macos'
  const isWin = appInfo?.platform === 'windows'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-4 border-b border-[var(--border)] bg-[var(--bg-surface)] ${isMac ? 'pt-7' : isWin ? 'pt-10' : 'pt-4'}`}>
        <div className="app-no-drag flex items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">{t(lang, 'navSettings')}</h1>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {L(
                lang,
                '桌面端外观、伴侣窗位置、系统钥匙串密钥管理与完整 ZIP 备份。',
                'Desktop preferences, keychain secrets, storage cleanup, and ZIP backups.',
              )}
            </p>
          </div>
          {appInfo && (
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
              v{appInfo.version}
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Appearance & Behavior */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <h2 className="text-sm font-semibold">{L(lang, '外观与工作流偏好', 'Appearance & Workflow')}</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '界面主题', 'Theme')}</label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] text-xs">
                  {(
                    [
                      ['system', L(lang, '跟随系统', 'System')],
                      ['light', L(lang, '浅色', 'Light')],
                      ['dark', L(lang, '深色', 'Dark')],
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
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '界面语言', 'Language')}</label>
                <select
                  data-testid="language-select"
                  value={config.language}
                  onChange={(e) => void updateConfig({ ...config, language: e.target.value as 'zh-CN' | 'en' })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="zh-CN">简体中文</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '悬浮伴侣停靠边', 'Companion Edge')}</label>
                <select
                  value={config.companionEdge}
                  onChange={(e) => void updateConfig({ ...config, companionEdge: e.target.value as 'left' | 'right' })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="right">{L(lang, '屏幕右侧（推荐）', 'Right edge (recommended)')}</option>
                  <option value="left">{L(lang, '屏幕左侧', 'Left edge')}</option>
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
                <span>{L(lang, '标记已发布后自动切换到下一个待发平台', 'Advance to next pending target after publishing')}</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoCopyOnLaunch}
                  onChange={(e) => void updateConfig({ ...config, autoCopyOnLaunch: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>{L(lang, '点「打开发布后台」时自动复制当前平台标题', 'Auto-copy title when launching studio')}</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.launchOnStartup}
                  onChange={(e) => void updateConfig({ ...config, launchOnStartup: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>{L(lang, '开机自启动 CreatorDock', 'Launch CreatorDock at login')}</span>
              </label>
            </div>
          </section>

          {/* AI Models & Keychain */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold">{L(lang, 'AI 文本模型（自带 Key，可选）', 'AI Text Models (Optional BYOK)')}</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {L(
                    lang,
                    '在主进程发起直连请求（无浏览器跨域限制），API Key 使用系统级加密存储，导出备份时自动剥离。',
                    'Requests run from main process (no CORS). API keys stay in OS keychain and are excluded from backups.',
                  )}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--success-soft)] text-[var(--success)] text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {appInfo?.encryptionAvailable
                    ? appInfo.platform === 'macos'
                      ? L(lang, 'macOS 钥匙串加密已就绪', 'macOS Keychain active')
                      : L(lang, 'Windows DPAPI 加密已就绪', 'Windows DPAPI active')
                    : L(lang, '本地密钥存储已就绪', 'Local vault ready')}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border)]">
              {!editingModelId && (
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '快捷预设', 'Preset')}</label>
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
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '协议类型', 'Provider')}</label>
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
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '显示名称', 'Display Name')}</label>
                <input
                  type="text"
                  data-testid="model-name-input"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">Model ID</label>
                <input
                  type="text"
                  data-testid="model-id-input"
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
                  {editingModelId
                    ? L(lang, '新 API Key（留空则保留原密钥）', 'New API Key (leave blank to keep existing)')
                    : L(lang, 'API Key（Ollama 本地可留空）', 'API Key (optional for Ollama)')}
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs font-mono"
                />
              </div>

              <div className="md:col-span-2 flex justify-end gap-2">
                {editingModelId && (
                  <button
                    type="button"
                    onClick={resetModelForm}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink-muted)]"
                  >
                    {L(lang, '取消编辑', 'Cancel')}
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-save-model"
                  onClick={() => void handleSaveModel()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingModelId ? L(lang, '保存模型修改', 'Save Model Changes') : L(lang, '添加模型配置', 'Add Model')}</span>
                </button>
              </div>
            </div>

            {aiConfig.models.length > 0 && (
              <div className="space-y-2">
                {aiConfig.models.map((m) => (
                  <div
                    key={m.id}
                    data-testid={`model-row-${m.id}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]"
                  >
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
                        data-testid={`btn-edit-model-${m.id}`}
                        onClick={() => handleStartEditModel(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{L(lang, '编辑', 'Edit')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDiscoverModels(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{L(lang, '拉取模型', 'Fetch')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={testingId === m.id}
                        onClick={() => void handleTestModel(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{testingId === m.id ? L(lang, '测试中…', 'Testing…') : L(lang, '测试连接', 'Test')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await window.creatorDock.deleteAiSecret(`model:${m.id}`)
                          await updateAiConfig({
                            ...aiConfig,
                            models: aiConfig.models.filter((x) => x.id !== m.id),
                          })
                          if (editingModelId === m.id) resetModelForm()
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
                <div className="text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                  {L(lang, '点击填入 Model ID：', 'Click to use Model ID:')}
                </div>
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
            <h2 className="text-sm font-semibold">{L(lang, 'AI 封面生图接口（可选）', 'AI Cover Image API (Optional)')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={coverName}
                onChange={(e) => setCoverName(e.target.value)}
                placeholder={L(lang, '名称', 'Name')}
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
              <span>{L(lang, '保存生图配置', 'Save Image Profile')}</span>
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
                  {t(lang, 'delete')}
                </button>
              </div>
            ))}
          </section>

          {/* Local Data, Storage Stats & Backup */}
          <section className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold">{L(lang, '本机数据目录与完整备份', 'Local Storage & Backup')}</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-mono truncate max-w-xl">
                  {appInfo?.dataDir ?? ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {storageStats && (
                  <span
                    data-testid="storage-stats-pill"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-[11px] text-[var(--ink-muted)] tabular-nums"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>
                      {formatBytes(storageStats.totalBytes)} · {storageStats.mediaCount} {L(lang, '张封面', 'covers')}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void window.creatorDock.openDataDir()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{L(lang, '打开数据文件夹', 'Open Folder')}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                data-testid="btn-export-zip"
                onClick={async () => {
                  const res = await window.creatorDock.exportBackupZip()
                  if (res.ok) pushToast({ message: L(lang, '完整备份 (.zip) 导出成功，不含 API 密钥', 'ZIP backup exported (secrets excluded)'), tone: 'success' })
                  else if (res.error) pushToast({ message: res.error, tone: 'error' })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{L(lang, '导出完整备份 (.zip)', 'Export ZIP Backup')}</span>
              </button>

              <button
                type="button"
                data-testid="btn-import-zip"
                onClick={async () => {
                  const res = await window.creatorDock.importBackupZip()
                  if (res.canceled) return
                  if (!res.ok || !res.result) {
                    pushToast({ message: res.error ?? L(lang, '导入失败', 'Import failed'), tone: 'error' })
                    return
                  }
                  await refreshAllData()
                  await loadStats()
                  pushToast({
                    message: L(
                      lang,
                      `已合并：新增 ${res.result.distributionsAdded} 篇分发、${res.result.accountsAdded} 个账号、${res.result.mediaImported} 张封面`,
                      `Imported ${res.result.distributionsAdded} dispatches, ${res.result.accountsAdded} accounts, ${res.result.mediaImported} covers`,
                    ),
                    tone: 'success',
                  })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{L(lang, '导入备份 (.zip)', 'Import ZIP')}</span>
              </button>

              <button
                type="button"
                data-testid="btn-import-legacy"
                onClick={async () => {
                  const res = await window.creatorDock.importLegacyJson()
                  if (res.canceled) return
                  if (!res.ok || !res.result) {
                    pushToast({ message: res.error ?? L(lang, '导入旧版 JSON 失败', 'Legacy JSON import failed'), tone: 'error' })
                    return
                  }
                  await refreshAllData()
                  await loadStats()
                  pushToast({
                    message: L(
                      lang,
                      `已从旧版导入：${res.result.distributionsAdded + res.result.distributionsUpdated} 篇分发，${res.result.accountsAdded + res.result.accountsUpdated} 个账号`,
                      `Migrated ${res.result.distributionsAdded + res.result.distributionsUpdated} dispatches, ${res.result.accountsAdded + res.result.accountsUpdated} accounts`,
                    ),
                    tone: 'success',
                  })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{L(lang, '迁移旧版 CreatorDock JSON', 'Migrate Legacy JSON')}</span>
              </button>

              <button
                type="button"
                data-testid="btn-cleanup-orphans"
                disabled={cleaningMedia}
                onClick={async () => {
                  setCleaningMedia(true)
                  const res = await window.creatorDock.cleanupOrphanMedia()
                  setCleaningMedia(false)
                  await loadStats()
                  pushToast({
                    message: res.removedCount > 0
                      ? L(lang, `已清理 ${res.removedCount} 张未引用封面，释放 ${formatBytes(res.freedBytes)}`, `Removed ${res.removedCount} orphan covers (${formatBytes(res.freedBytes)})`)
                      : L(lang, '没有发现未引用的冗余封面', 'No unreferenced covers found'),
                    tone: 'success',
                  })
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 text-xs font-medium"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{L(lang, '清理未引用封面', 'Clean Orphan Covers')}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
