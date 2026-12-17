import { contextBridge, ipcRenderer } from 'electron'
import type {
  AiChunkEvent,
  AiConfig,
  AiDoneEvent,
  AiErrorEvent,
  AiHistory,
  AiStreamStartRequest,
  AppConfig,
  BrowserTarget,
  CompanionEdge,
  CreatorDockAPI,
  Distribution,
  WindowMode,
} from '@shared/types'

const api: CreatorDockAPI = {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getStorageStats: () => ipcRenderer.invoke('app:storage-stats'),
  openDataDir: () => ipcRenderer.invoke('app:open-data-dir'),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),

  getWindowMode: () => ipcRenderer.invoke('window:get-mode'),
  setWindowMode: (mode: WindowMode, edge?: CompanionEdge) => ipcRenderer.invoke('window:set-mode', mode, edge),
  toggleCompanionMode: () => ipcRenderer.invoke('window:toggle-companion'),
  setTitlebarTheme: (isDark: boolean) => ipcRenderer.invoke('window:set-titlebar-theme', isDark),

  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (config: AppConfig) => ipcRenderer.invoke('config:save', config),

  listDistributions: () => ipcRenderer.invoke('distributions:list'),
  saveDistribution: (dist: Distribution) => ipcRenderer.invoke('distributions:save', dist),
  deleteDistribution: (id: string) => ipcRenderer.invoke('distributions:delete', id),
  exportDistributionMarkdown: (dist: Distribution) => ipcRenderer.invoke('distributions:export-markdown', dist),

  pickAndSaveMedia: () => ipcRenderer.invoke('media:pick-and-save'),
  saveMediaDataUrl: (dataUrl: string) => ipcRenderer.invoke('media:save-data-url', dataUrl),
  saveMediaToDisk: (mediaId: string, suggestedName?: string) => ipcRenderer.invoke('media:save-to-disk', mediaId, suggestedName),
  deleteMedia: (mediaId: string) => ipcRenderer.invoke('media:delete', mediaId),
  cleanupOrphanMedia: () => ipcRenderer.invoke('media:cleanup-orphans'),

  writeClipboardText: (text: string) => ipcRenderer.invoke('clipboard:write-text', text),
  writeClipboardHtml: (text: string, html: string) => ipcRenderer.invoke('clipboard:write-html', text, html),
  writeClipboardMedia: (mediaId: string) => ipcRenderer.invoke('clipboard:write-media', mediaId),

  detectBrowsers: () => ipcRenderer.invoke('browsers:detect'),
  launchBrowserEntry: (url: string, browserTarget: BrowserTarget, profileDirectoryName?: string) =>
    ipcRenderer.invoke('browsers:launch', url, browserTarget, profileDirectoryName),

  exportBackupZip: () => ipcRenderer.invoke('backup:export-zip'),
  importBackupZip: () => ipcRenderer.invoke('backup:import-zip'),
  importLegacyJson: () => ipcRenderer.invoke('backup:import-legacy'),
  importLegacyJsonString: (rawJson: string) => ipcRenderer.invoke('backup:import-legacy-string', rawJson),

  getAiConfig: () => ipcRenderer.invoke('ai:config-get'),
  saveAiConfig: (config: AiConfig) => ipcRenderer.invoke('ai:config-save', config),
  setAiSecret: (secretId: string, plaintext: string) => ipcRenderer.invoke('ai:secret-set', secretId, plaintext),
  deleteAiSecret: (secretId: string) => ipcRenderer.invoke('ai:secret-delete', secretId),

  getAiHistory: () => ipcRenderer.invoke('ai:history-get'),
  saveAiHistory: (history: AiHistory) => ipcRenderer.invoke('ai:history-save', history),

  startAiStream: (req: AiStreamStartRequest) => ipcRenderer.invoke('ai:stream-start', req),
  cancelAiStream: (requestId: string) => ipcRenderer.invoke('ai:stream-cancel', requestId),
  testAiConnection: (profileId: string) => ipcRenderer.invoke('ai:test-connection', profileId),
  discoverModels: (profileId: string) => ipcRenderer.invoke('ai:discover-models', profileId),
  generateCover: (profileId: string, prompt: string, size: string) => ipcRenderer.invoke('ai:generate-cover', profileId, prompt, size),

  onWindowModeChanged: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, mode: WindowMode) => cb(mode)
    ipcRenderer.on('window:mode-changed', handler)
    return () => ipcRenderer.removeListener('window:mode-changed', handler)
  },
  onAppCommand: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, command: string) => cb(command)
    ipcRenderer.on('app:command', handler)
    return () => ipcRenderer.removeListener('app:command', handler)
  },
  onAiChunk: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, event: AiChunkEvent) => cb(event)
    ipcRenderer.on('ai:chunk', handler)
    return () => ipcRenderer.removeListener('ai:chunk', handler)
  },
  onAiDone: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, event: AiDoneEvent) => cb(event)
    ipcRenderer.on('ai:done', handler)
    return () => ipcRenderer.removeListener('ai:done', handler)
  },
  onAiError: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, event: AiErrorEvent) => cb(event)
    ipcRenderer.on('ai:error', handler)
    return () => ipcRenderer.removeListener('ai:error', handler)
  },
}

contextBridge.exposeInMainWorld('creatorDock', api)
