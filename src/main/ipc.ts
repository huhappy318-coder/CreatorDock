import fs from 'node:fs'
import path from 'node:path'
import { app, clipboard, dialog, ipcMain, nativeImage, nativeTheme, shell } from 'electron'
import { createDefaultAiConfig } from '@shared/aiPrompt'
import { createDefaultConfig } from '@shared/catalog'
import { distributionToMarkdown } from '@shared/markdown'
import type {
  AiConfig,
  AiHistory,
  AiStreamStartRequest,
  AppConfig,
  AppInfo,
  BrowserTarget,
  CompanionEdge,
  Distribution,
  WindowMode,
} from '@shared/types'
import { isSafeHttpUrl, isValidAppConfig, isValidDistribution, isValidDistributionList, parseDataUrlImage } from '@shared/validation'
import { cancelAiStream, discoverProviderModels, generateCoverImage, startAiStream, testAiConnection } from './aiProxy'
import { exportBackupZip, importBackupZip, importLegacyJsonString } from './backup'
import { detectInstalledBrowsers, launchBrowserEntry } from './browsers'
import type { SecretsVault } from './secrets'
import type { StorageManager } from './storage'
import type { WindowManager } from './windowManager'

const CONFIG_FILE = 'config.json'
const DISTRIBUTIONS_FILE = 'distributions.json'
const AI_CONFIG_FILE = 'ai-config.json'
const AI_HISTORY_FILE = 'ai-history.json'

function createDefaultHistory(): AiHistory {
  return { schemaVersion: 1, turns: [], packages: [], draftBrief: '' }
}

export function registerIpcHandlers(deps: {
  storage: StorageManager
  secrets: SecretsVault
  windowManager: WindowManager
  onConfigUpdated: (config: AppConfig) => void
}): void {
  const { storage, secrets, windowManager, onConfigUpdated } = deps

  ipcMain.handle('app:info', (): AppInfo => ({
    version: app.getVersion(),
    platform: process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux',
    dataDir: storage.dataDir,
    encryptionAvailable: secrets.isEncryptionAvailable(),
    windowMode: windowManager.getMode(),
  }))

  ipcMain.handle('app:storage-stats', () => storage.getStorageStats())

  ipcMain.handle('app:open-data-dir', async () => {
    await shell.openPath(storage.dataDir)
  })

  ipcMain.handle('app:open-external', async (_event, url: string) => {
    if (!isSafeHttpUrl(url)) throw new Error('仅支持打开 HTTP(S) 链接。')
    await shell.openExternal(url)
  })

  ipcMain.handle('window:get-mode', () => windowManager.getMode())
  ipcMain.handle('window:set-mode', (_event, mode: WindowMode, edge?: CompanionEdge) => windowManager.setMode(mode, edge))
  ipcMain.handle('window:toggle-companion', () => windowManager.toggleCompanionMode())
  ipcMain.handle('window:set-titlebar-theme', (_event, isDark: boolean) => {
    windowManager.setTitlebarTheme(isDark)
  })

  ipcMain.handle('config:get', () => {
    const res = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig)
    return { config: res.data, recovered: res.recovered, error: res.error }
  })

  const showSave = (options: Electron.SaveDialogOptions) => {
    const win = windowManager.getWindow()
    return win ? dialog.showSaveDialog(win, options) : dialog.showSaveDialog(options)
  }

  const showOpen = (options: Electron.OpenDialogOptions) => {
    const win = windowManager.getWindow()
    return win ? dialog.showOpenDialog(win, options) : dialog.showOpenDialog(options)
  }

  ipcMain.handle('config:save', (_event, config: AppConfig) => {
    if (!isValidAppConfig(config)) {
      return { ok: false, error: '配置格式无效，未写入。' }
    }
    storage.writeAtomicJson(CONFIG_FILE, config)
    nativeTheme.themeSource = config.theme
    if (app.isPackaged) {
      try {
        app.setLoginItemSettings({ openAtLogin: Boolean(config.launchOnStartup) })
      } catch {
        // Ignore unsupported platforms
      }
    }
    onConfigUpdated(config)
    return { ok: true }
  })

  ipcMain.handle('distributions:list', () => {
    const res = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList)
    return { records: res.data, recovered: res.recovered, error: res.error }
  })

  ipcMain.handle('distributions:save', (_event, dist: Distribution) => {
    if (!isValidDistribution(dist)) {
      return { ok: false, records: [], error: '分发内容格式无效。' }
    }
    const current = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
    const idx = current.findIndex((item) => item.id === dist.id)
    const next = idx >= 0 ? current.map((item, i) => (i === idx ? dist : item)) : [dist, ...current]
    storage.writeAtomicJson(DISTRIBUTIONS_FILE, next)
    return { ok: true, records: next }
  })

  ipcMain.handle('distributions:delete', (_event, id: string) => {
    const current = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
    const target = current.find((d) => d.id === id)
    const next = current.filter((d) => d.id !== id)
    storage.writeAtomicJson(DISTRIBUTIONS_FILE, next)
    if (target?.coverMediaId && !next.some((d) => d.coverMediaId === target.coverMediaId)) {
      storage.deleteMedia(target.coverMediaId)
    }
    return { ok: true, records: next }
  })

  ipcMain.handle('distributions:export-markdown', async (_event, dist: Distribution) => {
    const safeName = (dist.title || 'creatordock-export').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60)
    const { canceled, filePath } = await showSave({
      title: '导出 Markdown 文稿',
      defaultPath: `${safeName}.md`,
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    fs.writeFileSync(filePath, distributionToMarkdown(dist), 'utf8')
    return { ok: true, filePath }
  })

  ipcMain.handle('media:pick-and-save', async () => {
    const { canceled, filePaths } = await showOpen({
      title: '选择封面图片',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    })
    if (canceled || filePaths.length === 0) return { canceled: true }
    try {
      const file = filePaths[0]
      const ext = path.extname(file).toLowerCase()
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
      const mediaId = storage.saveMedia(fs.readFileSync(file), mime)
      return { mediaId }
    } catch (error) {
      return { error: error instanceof Error ? error.message : '保存图片失败' }
    }
  })

  ipcMain.handle('media:save-data-url', (_event, dataUrl: string) => {
    const parsed = parseDataUrlImage(dataUrl)
    if (!parsed) return { error: '无效的图片数据格式' }
    try {
      const mediaId = storage.saveMedia(Buffer.from(parsed.bufferBase64, 'base64'), parsed.mimeType)
      return { mediaId }
    } catch (error) {
      return { error: error instanceof Error ? error.message : '保存图片失败' }
    }
  })

  ipcMain.handle('media:save-to-disk', async (_event, mediaId: string, suggestedName?: string) => {
    const source = storage.readMediaPath(mediaId)
    if (!source) return { ok: false, error: '封面图片不存在' }
    const ext = path.extname(mediaId).slice(1) || 'png'
    const base = (suggestedName || 'cover').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 50)
    const { canceled, filePath } = await showSave({
      title: '保存封面图片',
      defaultPath: `${base}.${ext}`,
      filters: [{ name: 'Image', extensions: [ext] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    fs.copyFileSync(source, filePath)
    return { ok: true, filePath }
  })

  ipcMain.handle('media:delete', (_event, mediaId: string) => {
    storage.deleteMedia(mediaId)
  })

  ipcMain.handle('media:cleanup-orphans', () => {
    const dists = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
    const referenced = new Set<string>()
    for (const d of dists) {
      if (d.coverMediaId) referenced.add(d.coverMediaId)
    }
    return storage.cleanupOrphanMedia(referenced)
  })

  ipcMain.handle('clipboard:write-text', (_event, text: string) => {
    clipboard.writeText(text)
  })

  ipcMain.handle('clipboard:write-html', (_event, text: string, html: string) => {
    clipboard.write({ text, html })
  })

  ipcMain.handle('clipboard:write-media', (_event, mediaId: string) => {
    const filePath = storage.readMediaPath(mediaId)
    if (!filePath) return { ok: false, error: '找不到图片文件' }
    const image = nativeImage.createFromPath(filePath)
    if (image.isEmpty()) return { ok: false, error: '无法解码该封面图片' }
    clipboard.writeImage(image)
    return { ok: true }
  })

  ipcMain.handle('browsers:detect', () => detectInstalledBrowsers())

  ipcMain.handle(
    'browsers:launch',
    async (_event, url: string, browserTarget: BrowserTarget, profileDirectoryName?: string) => {
      try {
        await launchBrowserEntry(url, browserTarget, profileDirectoryName, (targetUrl) => shell.openExternal(targetUrl))
        return { ok: true }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : '打开浏览器失败' }
      }
    },
  )

  ipcMain.handle('backup:export-zip', async () => {
    const stamp = new Date().toISOString().slice(0, 10)
    const { canceled, filePath } = await showSave({
      title: '导出 CreatorDock 完整备份',
      defaultPath: `CreatorDock-backup-${stamp}.zip`,
      filters: [{ name: 'CreatorDock Backup ZIP', extensions: ['zip'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    try {
      exportBackupZip(storage, filePath)
      return { ok: true, filePath }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导出备份失败' }
    }
  })

  ipcMain.handle('backup:import-zip', async () => {
    const { canceled, filePaths } = await showOpen({
      title: '导入 CreatorDock 备份 (.zip)',
      properties: ['openFile'],
      filters: [{ name: 'CreatorDock Backup ZIP', extensions: ['zip'] }],
    })
    if (canceled || filePaths.length === 0) return { ok: false, canceled: true }
    try {
      const result = importBackupZip(storage, filePaths[0])
      const cfg = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
      onConfigUpdated(cfg)
      return { ok: true, result }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导入备份失败' }
    }
  })

  ipcMain.handle('backup:import-legacy', async () => {
    const { canceled, filePaths } = await showOpen({
      title: '导入旧版 CreatorDock JSON 数据',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (canceled || filePaths.length === 0) return { ok: false, canceled: true }
    try {
      const raw = fs.readFileSync(filePaths[0], 'utf8')
      const result = importLegacyJsonString(storage, raw)
      const cfg = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
      onConfigUpdated(cfg)
      return { ok: true, result }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导入旧版 JSON 失败' }
    }
  })

  ipcMain.handle('backup:import-legacy-string', (_event, rawJson: string) => {
    try {
      const result = importLegacyJsonString(storage, rawJson)
      const cfg = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
      onConfigUpdated(cfg)
      return { ok: true, result }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导入旧版 JSON 失败' }
    }
  })

  ipcMain.handle('ai:config-get', () => {
    const res = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig())
    const hydrated: AiConfig = {
      ...res.data,
      models: (res.data.models ?? []).map((m) => ({
        ...m,
        hasApiKey: secrets.hasSecret(`model:${m.id}`),
        apiKeyPreview: secrets.getMaskedPreview(`model:${m.id}`),
      })),
      covers: (res.data.covers ?? []).map((c) => ({
        ...c,
        hasApiKey: secrets.hasSecret(`cover:${c.id}`),
        apiKeyPreview: secrets.getMaskedPreview(`cover:${c.id}`),
      })),
    }
    return { config: hydrated, recovered: res.recovered, error: res.error }
  })

  ipcMain.handle('ai:config-save', (_event, config: AiConfig) => {
    const sanitized: AiConfig = {
      ...config,
      models: config.models.map(({ hasApiKey: _h, apiKeyPreview: _p, ...rest }) => rest),
      covers: config.covers.map(({ hasApiKey: _h, apiKeyPreview: _p, ...rest }) => rest),
    }
    storage.writeAtomicJson(AI_CONFIG_FILE, sanitized)
    return { ok: true }
  })

  ipcMain.handle('ai:secret-set', (_event, secretId: string, plaintext: string) => {
    const res = secrets.setSecret(secretId, plaintext)
    return { ok: true, ...res }
  })

  ipcMain.handle('ai:secret-delete', (_event, secretId: string) => {
    secrets.deleteSecret(secretId)
  })

  ipcMain.handle('ai:history-get', () => {
    return storage.readJsonSafe<AiHistory>(AI_HISTORY_FILE, createDefaultHistory).data
  })

  ipcMain.handle('ai:history-save', (_event, history: AiHistory) => {
    storage.writeAtomicJson(AI_HISTORY_FILE, {
      ...history,
      turns: history.turns.slice(0, 40),
      packages: history.packages.slice(0, 20),
    })
  })

  ipcMain.handle('ai:stream-start', async (event, req: AiStreamStartRequest) => {
    const aiCfg = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data
    const profile = aiCfg.models.find((m) => m.id === req.profileId)
    if (!profile) {
      event.sender.send('ai:error', { requestId: req.requestId, message: '未找到选中的模型配置。' })
      return
    }
    const apiKey = secrets.getSecret(`model:${profile.id}`)
    await startAiStream(req.requestId, profile, apiKey, req.system, req.task, event.sender)
  })

  ipcMain.handle('ai:stream-cancel', (_event, requestId: string) => {
    cancelAiStream(requestId)
  })

  ipcMain.handle('ai:test-connection', async (_event, profileId: string) => {
    const aiCfg = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data
    const profile = aiCfg.models.find((m) => m.id === profileId)
    if (!profile) return { ok: false, error: '未找到模型配置。' }
    return testAiConnection(profile, secrets.getSecret(`model:${profile.id}`))
  })

  ipcMain.handle('ai:discover-models', async (_event, profileId: string) => {
    const aiCfg = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data
    const profile = aiCfg.models.find((m) => m.id === profileId)
    if (!profile) return { ok: false, models: [], error: '未找到模型配置。' }
    return discoverProviderModels(profile, secrets.getSecret(`model:${profile.id}`))
  })

  ipcMain.handle('ai:generate-cover', async (_event, profileId: string, prompt: string, size: string) => {
    const aiCfg = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data
    const profile = aiCfg.covers.find((c) => c.id === profileId)
    if (!profile) return { ok: false, error: '未找到生图模型配置。' }
    return generateCoverImage(storage, profile, secrets.getSecret(`cover:${profile.id}`), prompt, size)
  })
}
