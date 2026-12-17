import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createDefaultAiConfig } from '@shared/aiPrompt'
import { createDefaultConfig } from '@shared/catalog'
import { markdownToPlainText, markdownToRichHtml } from '@shared/markdown'
import type {
  AiConfig,
  AiHistory,
  AppConfig,
  AppInfo,
  DetectedBrowser,
  Distribution,
  PlatformAccount,
  WindowMode,
} from '@shared/types'

export type NavView = 'dispatch' | 'library' | 'ai' | 'cover' | 'platforms' | 'settings'

export interface ToastItem {
  id: string
  message: string
  tone?: 'default' | 'success' | 'error'
  undoLabel?: string
  onUndo?: () => void
}

interface AppContextValue {
  ready: boolean
  appInfo: AppInfo | null
  config: AppConfig
  distributions: Distribution[]
  aiConfig: AiConfig
  aiHistory: AiHistory
  detectedBrowsers: DetectedBrowser[]
  windowMode: WindowMode
  activeView: NavView
  selectedDistributionId?: string
  editorOpen: boolean
  editingDistribution: Distribution | null
  aiImportDistributionId?: string
  commandPaletteOpen: boolean
  toasts: ToastItem[]
  isDark: boolean

  setActiveView: (view: NavView) => void
  setSelectedDistributionId: (id: string | undefined) => void
  openNewDistributionEditor: () => void
  openEditDistributionEditor: (dist: Distribution) => void
  closeDistributionEditor: () => void
  openAiAdaptForDistribution: (distId: string) => void
  setCommandPaletteOpen: (open: boolean) => void

  pushToast: (toast: Omit<ToastItem, 'id'>) => void
  dismissToast: (id: string) => void

  updateConfig: (next: AppConfig) => Promise<boolean>
  saveDistribution: (dist: Distribution) => Promise<boolean>
  deleteDistribution: (id: string) => Promise<boolean>
  updateAiConfig: (next: AiConfig) => Promise<boolean>
  updateAiHistory: (next: AiHistory) => Promise<void>
  refreshBrowsers: () => Promise<void>
  refreshAllData: () => Promise<void>

  toggleCompanionMode: () => Promise<void>
  restoreNormalWindow: () => Promise<void>

  launchAccount: (account: Pick<PlatformAccount, 'displayName' | 'destinationUrl' | 'browserTarget' | 'profileDirectoryName'>, autoCopyTitle?: string) => Promise<void>
  copyText: (text: string, label?: string) => Promise<void>
  copyRichMarkdown: (markdown: string, label?: string) => Promise<void>
  copyCoverMedia: (mediaId: string) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [config, setConfig] = useState<AppConfig>(() => createDefaultConfig())
  const [distributions, setDistributions] = useState<Distribution[]>([])
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => createDefaultAiConfig())
  const [aiHistory, setAiHistory] = useState<AiHistory>({ schemaVersion: 1, turns: [], packages: [], draftBrief: '' })
  const [detectedBrowsers, setDetectedBrowsers] = useState<DetectedBrowser[]>([])
  const [windowMode, setWindowMode] = useState<WindowMode>('normal')
  const [activeView, setActiveView] = useState<NavView>('dispatch')
  const [selectedDistributionId, setSelectedDistributionId] = useState<string | undefined>()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingDistribution, setEditingDistribution] = useState<Distribution | null>(null)
  const [aiImportDistributionId, setAiImportDistributionId] = useState<string | undefined>()
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, toast.onUndo ? 5500 : 3200)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const refreshAllData = useCallback(async () => {
    const [info, cfgRes, distRes, aiRes, historyRes, browsers] = await Promise.all([
      window.creatorDock.getAppInfo(),
      window.creatorDock.getConfig(),
      window.creatorDock.listDistributions(),
      window.creatorDock.getAiConfig(),
      window.creatorDock.getAiHistory(),
      window.creatorDock.detectBrowsers(),
    ])
    setAppInfo(info)
    setWindowMode(info.windowMode)
    setConfig(cfgRes.config)
    setDistributions(distRes.records)
    setAiConfig(aiRes.config)
    setAiHistory(historyRes)
    setDetectedBrowsers(browsers)
    setSelectedDistributionId((prev) => prev && distRes.records.some((r) => r.id === prev) ? prev : distRes.records[0]?.id)
    if (cfgRes.error) pushToast({ message: cfgRes.error, tone: 'error' })
    if (distRes.error) pushToast({ message: distRes.error, tone: 'error' })
  }, [pushToast])

  useEffect(() => {
    void refreshAllData().finally(() => setReady(true))
  }, [refreshAllData])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const isDark = config.theme === 'dark' || (config.theme === 'system' && systemDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    void window.creatorDock.setTitlebarTheme(isDark)
  }, [isDark])

  useEffect(() => {
    const unsubMode = window.creatorDock.onWindowModeChanged((mode) => {
      setWindowMode(mode)
    })
    const unsubCmd = window.creatorDock.onAppCommand((cmd) => {
      if (cmd === 'new-content') {
        setEditingDistribution(null)
        setEditorOpen(true)
      } else if (cmd === 'open-command-palette') {
        setCommandPaletteOpen((open) => !open)
      } else if (cmd === 'open-settings') {
        setActiveView('settings')
      }
    })
    return () => {
      unsubMode()
      unsubCmd()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandPaletteOpen((open) => !open)
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setEditingDistribution(null)
        setEditorOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateConfig = useCallback(async (next: AppConfig) => {
    setConfig(next)
    const res = await window.creatorDock.saveConfig(next)
    if (!res.ok) {
      pushToast({ message: res.error ?? '保存配置失败', tone: 'error' })
      return false
    }
    return true
  }, [pushToast])

  const saveDistribution = useCallback(async (dist: Distribution) => {
    const res = await window.creatorDock.saveDistribution(dist)
    if (!res.ok) {
      pushToast({ message: res.error ?? '保存分发记录失败', tone: 'error' })
      return false
    }
    setDistributions(res.records)
    setSelectedDistributionId(dist.id)
    return true
  }, [pushToast])

  const deleteDistribution = useCallback(async (id: string) => {
    const res = await window.creatorDock.deleteDistribution(id)
    if (!res.ok) {
      pushToast({ message: res.error ?? '删除失败', tone: 'error' })
      return false
    }
    setDistributions(res.records)
    setSelectedDistributionId((prev) => (prev === id ? res.records[0]?.id : prev))
    return true
  }, [pushToast])

  const updateAiConfig = useCallback(async (next: AiConfig) => {
    setAiConfig(next)
    const res = await window.creatorDock.saveAiConfig(next)
    if (!res.ok) {
      pushToast({ message: res.error ?? '保存 AI 配置失败', tone: 'error' })
      return false
    }
    return true
  }, [pushToast])

  const updateAiHistory = useCallback(async (next: AiHistory) => {
    setAiHistory(next)
    await window.creatorDock.saveAiHistory(next)
  }, [])

  const refreshBrowsers = useCallback(async () => {
    const list = await window.creatorDock.detectBrowsers()
    setDetectedBrowsers(list)
  }, [])

  const toggleCompanionMode = useCallback(async () => {
    const mode = await window.creatorDock.setWindowMode(
      windowMode === 'companion' ? 'normal' : 'companion',
      config.companionEdge,
    )
    setWindowMode(mode)
  }, [config.companionEdge, windowMode])

  const restoreNormalWindow = useCallback(async () => {
    const mode = await window.creatorDock.setWindowMode('normal')
    setWindowMode(mode)
  }, [])

  const launchAccount = useCallback(async (
    account: Pick<PlatformAccount, 'displayName' | 'destinationUrl' | 'browserTarget' | 'profileDirectoryName'>,
    autoCopyTitle?: string,
  ) => {
    if (config.autoCopyOnLaunch && autoCopyTitle) {
      await window.creatorDock.writeClipboardText(autoCopyTitle)
    }
    const res = await window.creatorDock.launchBrowserEntry(
      account.destinationUrl,
      account.browserTarget,
      account.profileDirectoryName,
    )
    if (!res.ok) {
      pushToast({ message: res.error ?? `无法打开 ${account.displayName}`, tone: 'error' })
    } else {
      pushToast({
        message: config.autoCopyOnLaunch && autoCopyTitle
          ? `已打开 ${account.displayName} 并自动复制标题`
          : `已打开 ${account.displayName}`,
        tone: 'success',
      })
    }
  }, [config.autoCopyOnLaunch, pushToast])

  const copyText = useCallback(async (text: string, label = '内容') => {
    await window.creatorDock.writeClipboardText(text)
    pushToast({ message: `${label}已复制到剪贴板`, tone: 'success' })
  }, [pushToast])

  const copyRichMarkdown = useCallback(async (markdown: string, label = '富文本排版') => {
    const plain = markdownToPlainText(markdown)
    const html = markdownToRichHtml(markdown)
    await window.creatorDock.writeClipboardHtml(plain, html)
    pushToast({ message: `${label}已复制（可直接粘贴到公众号/知乎）`, tone: 'success' })
  }, [pushToast])

  const copyCoverMedia = useCallback(async (mediaId: string) => {
    const res = await window.creatorDock.writeClipboardMedia(mediaId)
    if (!res.ok) {
      pushToast({ message: res.error ?? '复制图片失败', tone: 'error' })
    } else {
      pushToast({ message: '封面图片已复制到剪贴板', tone: 'success' })
    }
  }, [pushToast])

  const value = useMemo<AppContextValue>(() => ({
    ready,
    appInfo,
    config,
    distributions,
    aiConfig,
    aiHistory,
    detectedBrowsers,
    windowMode,
    activeView,
    selectedDistributionId,
    editorOpen,
    editingDistribution,
    aiImportDistributionId,
    commandPaletteOpen,
    toasts,
    isDark,

    setActiveView,
    setSelectedDistributionId,
    openNewDistributionEditor: () => {
      setEditingDistribution(null)
      setEditorOpen(true)
    },
    openEditDistributionEditor: (dist: Distribution) => {
      setEditingDistribution(dist)
      setEditorOpen(true)
    },
    closeDistributionEditor: () => {
      setEditorOpen(false)
      setEditingDistribution(null)
    },
    openAiAdaptForDistribution: (distId: string) => {
      setAiImportDistributionId(distId)
      setActiveView('ai')
    },
    setCommandPaletteOpen,
    pushToast,
    dismissToast,
    updateConfig,
    saveDistribution,
    deleteDistribution,
    updateAiConfig,
    updateAiHistory,
    refreshBrowsers,
    refreshAllData,
    toggleCompanionMode,
    restoreNormalWindow,
    launchAccount,
    copyText,
    copyRichMarkdown,
    copyCoverMedia,
  }), [
    ready,
    appInfo,
    config,
    distributions,
    aiConfig,
    aiHistory,
    detectedBrowsers,
    windowMode,
    activeView,
    selectedDistributionId,
    editorOpen,
    editingDistribution,
    aiImportDistributionId,
    commandPaletteOpen,
    toasts,
    isDark,
    pushToast,
    dismissToast,
    updateConfig,
    saveDistribution,
    deleteDistribution,
    updateAiConfig,
    updateAiHistory,
    refreshBrowsers,
    refreshAllData,
    toggleCompanionMode,
    restoreNormalWindow,
    launchAccount,
    copyText,
    copyRichMarkdown,
    copyCoverMedia,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
