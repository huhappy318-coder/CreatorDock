import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createDefaultAiConfig } from '@shared/aiPrompt'
import { createDefaultConfig } from '@shared/catalog'
import { L } from '@shared/i18n'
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

export interface InitialEditorDraft {
  title: string
  body: string
  tags?: string[]
}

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
  initialEditorDraft: InitialEditorDraft | null
  aiImportDistributionId?: string
  commandPaletteOpen: boolean
  toasts: ToastItem[]
  isDark: boolean

  setActiveView: (view: NavView) => void
  setSelectedDistributionId: (id: string | undefined) => void
  openNewDistributionEditor: () => void
  openNewDistributionWithDraft: (draft: InitialEditorDraft) => void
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

  launchAccount: (
    account: Pick<PlatformAccount, 'displayName' | 'destinationUrl' | 'browserTarget' | 'profileDirectoryName'>,
    autoCopyTitle?: string,
  ) => Promise<void>
  copyText: (text: string, label?: string) => Promise<void>
  copyRichMarkdown: (markdown: string, label?: string) => Promise<void>
  copyCoverMedia: (mediaId: string) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

const SHORTCUT_VIEWS: readonly NavView[] = ['dispatch', 'library', 'ai', 'cover', 'platforms', 'settings']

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
  const [initialEditorDraft, setInitialEditorDraft] = useState<InitialEditorDraft | null>(null)
  const [aiImportDistributionId, setAiImportDistributionId] = useState<string | undefined>()
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)

  const saveQueueRef = useRef<Promise<boolean>>(Promise.resolve(true))
  const langRef = useRef(config.language)
  langRef.current = config.language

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
    setSelectedDistributionId((prev) => (prev && distRes.records.some((r) => r.id === prev) ? prev : distRes.records[0]?.id))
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
        setInitialEditorDraft(null)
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
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'k') {
        event.preventDefault()
        setCommandPaletteOpen((open) => !open)
      } else if (key === 'n') {
        event.preventDefault()
        setEditingDistribution(null)
        setInitialEditorDraft(null)
        setEditorOpen(true)
      } else if (!event.shiftKey && ['1', '2', '3', '4', '5', '6'].includes(key)) {
        const targetView = SHORTCUT_VIEWS[Number(key) - 1]
        if (targetView) {
          event.preventDefault()
          setActiveView(targetView)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateConfig = useCallback(
    async (next: AppConfig) => {
      setConfig(next)
      const res = await window.creatorDock.saveConfig(next)
      if (!res.ok) {
        pushToast({ message: res.error ?? L(langRef.current, '保存配置失败', 'Failed to save config'), tone: 'error' })
        return false
      }
      return true
    },
    [pushToast],
  )

  // Serialize distribution saves to guarantee strict ordering under rapid edits
  const saveDistribution = useCallback(
    (dist: Distribution): Promise<boolean> => {
      const task = saveQueueRef.current.then(async () => {
        const res = await window.creatorDock.saveDistribution(dist)
        if (!res.ok) {
          pushToast({
            message: res.error ?? L(langRef.current, '保存分发记录失败', 'Failed to save distribution'),
            tone: 'error',
          })
          return false
        }
        setDistributions(res.records)
        setSelectedDistributionId(dist.id)
        return true
      })
      saveQueueRef.current = task.catch(() => false)
      return task
    },
    [pushToast],
  )

  const deleteDistribution = useCallback(
    async (id: string) => {
      const res = await window.creatorDock.deleteDistribution(id)
      if (!res.ok) {
        pushToast({ message: res.error ?? L(langRef.current, '删除失败', 'Delete failed'), tone: 'error' })
        return false
      }
      setDistributions(res.records)
      setSelectedDistributionId((prev) => (prev === id ? res.records[0]?.id : prev))
      return true
    },
    [pushToast],
  )

  const updateAiConfig = useCallback(
    async (next: AiConfig) => {
      setAiConfig(next)
      const res = await window.creatorDock.saveAiConfig(next)
      if (!res.ok) {
        pushToast({ message: res.error ?? L(langRef.current, '保存 AI 配置失败', 'Failed to save AI config'), tone: 'error' })
        return false
      }
      return true
    },
    [pushToast],
  )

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

  const launchAccount = useCallback(
    async (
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
      const lang = langRef.current
      if (!res.ok) {
        pushToast({ message: res.error ?? L(lang, `无法打开 ${account.displayName}`, `Failed to open ${account.displayName}`), tone: 'error' })
      } else {
        pushToast({
          message:
            config.autoCopyOnLaunch && autoCopyTitle
              ? L(lang, `已打开 ${account.displayName} 并自动复制标题`, `Opened ${account.displayName} and copied title`)
              : L(lang, `已打开 ${account.displayName}`, `Opened ${account.displayName}`),
          tone: 'success',
        })
      }
    },
    [config.autoCopyOnLaunch, pushToast],
  )

  const copyText = useCallback(
    async (text: string, label?: string) => {
      await window.creatorDock.writeClipboardText(text)
      const lang = langRef.current
      const targetLabel = label ?? L(lang, '内容', 'Content')
      pushToast({
        message: L(lang, `${targetLabel}已复制到剪贴板`, `${targetLabel} copied to clipboard`),
        tone: 'success',
      })
    },
    [pushToast],
  )

  const copyRichMarkdown = useCallback(
    async (markdown: string, label?: string) => {
      const plain = markdownToPlainText(markdown)
      const html = markdownToRichHtml(markdown)
      await window.creatorDock.writeClipboardHtml(plain, html)
      const lang = langRef.current
      const targetLabel = label ?? L(lang, '富文本排版', 'Rich HTML')
      pushToast({
        message: L(lang, `${targetLabel}已复制（可直接粘贴到公众号/知乎）`, `${targetLabel} copied (ready to paste)`),
        tone: 'success',
      })
    },
    [pushToast],
  )

  const copyCoverMedia = useCallback(
    async (mediaId: string) => {
      const res = await window.creatorDock.writeClipboardMedia(mediaId)
      const lang = langRef.current
      if (!res.ok) {
        pushToast({ message: res.error ?? L(lang, '复制图片失败', 'Failed to copy image'), tone: 'error' })
      } else {
        pushToast({ message: L(lang, '封面图片已复制到剪贴板', 'Cover image copied to clipboard'), tone: 'success' })
      }
    },
    [pushToast],
  )

  const value = useMemo<AppContextValue>(
    () => ({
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
      initialEditorDraft,
      aiImportDistributionId,
      commandPaletteOpen,
      toasts,
      isDark,

      setActiveView,
      setSelectedDistributionId,
      openNewDistributionEditor: () => {
        setEditingDistribution(null)
        setInitialEditorDraft(null)
        setEditorOpen(true)
      },
      openNewDistributionWithDraft: (draft) => {
        setEditingDistribution(null)
        setInitialEditorDraft(draft)
        setEditorOpen(true)
      },
      openEditDistributionEditor: (dist: Distribution) => {
        setEditingDistribution(dist)
        setInitialEditorDraft(null)
        setEditorOpen(true)
      },
      closeDistributionEditor: () => {
        setEditorOpen(false)
        setEditingDistribution(null)
        setInitialEditorDraft(null)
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
    }),
    [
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
      initialEditorDraft,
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
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
