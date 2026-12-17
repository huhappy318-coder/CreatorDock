import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, globalShortcut, Menu, nativeImage, nativeTheme, protocol, safeStorage, session, shell, Tray } from 'electron'
import { createDefaultConfig } from '@shared/catalog'
import type { AppConfig, WindowMode } from '@shared/types'
import { isSafeHttpUrl, isValidAppConfig } from '@shared/validation'
import { detectInstalledBrowsers, launchBrowserEntry } from './browsers'
import { registerIpcHandlers } from './ipc'
import { SecretsVault } from './secrets'
import { StorageManager } from './storage'
import { resolveRendererHtmlPath, WindowManager } from './windowManager'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'cd-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
])

const isSingleInstance = app.requestSingleInstanceLock()
if (!isSingleInstance) {
  app.quit()
}

let tray: Tray | null = null
let windowManager: WindowManager | null = null

app.on('second-instance', () => {
  windowManager?.showAndFocus()
})

app.whenReady().then(() => {
  const dataDir = path.join(app.getPath('userData'), 'creatordock-data')
  const storage = new StorageManager(dataDir)
  const secrets = new SecretsVault(path.join(dataDir, 'secrets.json'), safeStorage)

  const initialConfig = storage.readJsonSafe<AppConfig>('config.json', () => createDefaultConfig(), isValidAppConfig).data
  nativeTheme.themeSource = initialConfig.theme

  // Custom protocol for locally stored cover images
  protocol.handle('cd-media', (request) => {
    try {
      const parsed = new URL(request.url)
      const mediaId = parsed.hostname || parsed.pathname.replace(/^\/+/, '')
      const resolved = storage.readMediaPath(mediaId)
      if (!resolved) {
        return new Response('Not Found', { status: 404 })
      }
      const ext = path.extname(resolved).toLowerCase()
      const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
      const buffer = fs.readFileSync(resolved)
      return new Response(buffer, {
        status: 200,
        headers: {
          'content-type': contentType,
          'cache-control': 'public, max-age=31536000, immutable',
        },
      })
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
  })

  // Content Security Policy in packaged production mode
  const isDev = Boolean(process.env.ELECTRON_RENDERER_URL)
  if (!isDev) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      if (details.url.startsWith('file://')) {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              "default-src 'self'; img-src 'self' cd-media: data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self' data:; connect-src 'self';",
            ],
          },
        })
        return
      }
      callback({ responseHeaders: details.responseHeaders })
    })
  }

  windowManager = new WindowManager(storage, (mode: WindowMode) => {
    windowManager?.getWindow()?.webContents.send('window:mode-changed', mode)
  })

  const buildTrayMenu = (config: AppConfig) => {
    if (!tray) return
    const detected = detectInstalledBrowsers()
    const quickLaunchItems = config.accounts.slice(0, 6).map((account) => ({
      label: account.displayName,
      click: () => {
        void launchBrowserEntry(
          account.destinationUrl,
          account.browserTarget,
          account.profileDirectoryName,
          (u) => shell.openExternal(u),
          detected,
        )
      },
    }))

    const menu = Menu.buildFromTemplate([
      { label: '显示 CreatorDock', click: () => windowManager?.showAndFocus() },
      { label: '切换悬浮伴侣模式', click: () => windowManager?.toggleCompanionMode() },
      { type: 'separator' },
      ...quickLaunchItems,
      { type: 'separator' },
      { label: '退出 CreatorDock', click: () => app.quit() },
    ])
    tray.setContextMenu(menu)
  }

  registerIpcHandlers({
    storage,
    secrets,
    windowManager,
    onConfigUpdated: (nextConfig) => {
      buildTrayMenu(nextConfig)
    },
  })

  const preloadPath = path.join(__dirname, '../preload/index.js')
  const devUrl = process.env.ELECTRON_RENDERER_URL
  const prodHtml = resolveRendererHtmlPath(__dirname)

  const mainWin = windowManager.createWindow(preloadPath, devUrl, prodHtml)

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeHttpUrl(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // Application Menu
  const sendCommand = (cmd: string) => {
    windowManager?.getWindow()?.webContents.send('app:command', cmd)
  }

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin'
      ? [{
          label: 'CreatorDock',
          submenu: [
            { role: 'about' as const },
            { type: 'separator' as const },
            { label: '设置', accelerator: 'CmdOrCtrl+,', click: () => sendCommand('open-settings') },
            { type: 'separator' as const },
            { role: 'hide' as const },
            { role: 'hideOthers' as const },
            { role: 'unhide' as const },
            { type: 'separator' as const },
            { role: 'quit' as const },
          ],
        }]
      : []),
    {
      label: '文件',
      submenu: [
        { label: '新建分发内容', accelerator: 'CmdOrCtrl+N', click: () => sendCommand('new-content') },
        { label: '快速启动面板', accelerator: 'CmdOrCtrl+K', click: () => sendCommand('open-command-palette') },
        { type: 'separator' },
        ...(process.platform === 'darwin' ? [{ role: 'close' as const }] : [{ role: 'quit' as const }]),
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: '视图',
      submenu: [
        {
          label: '切换悬浮伴侣模式',
          accelerator: 'CmdOrCtrl+Shift+D',
          click: () => windowManager?.toggleCompanionMode(),
        },
        ...(isDev ? [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }] : []),
      ],
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))

  // System Tray / Menu Bar quick launcher
  try {
    const iconCandidate = isDev
      ? path.join(app.getAppPath(), 'public/icons/platforms/creator-dock.png')
      : path.join(__dirname, '../renderer/icons/platforms/creator-dock.png')
    if (fs.existsSync(iconCandidate)) {
      const trayIcon = nativeImage.createFromPath(iconCandidate).resize({ width: 18, height: 18 })
      tray = new Tray(trayIcon)
      tray.setToolTip('CreatorDock')
      buildTrayMenu(initialConfig)
      tray.on('double-click', () => windowManager?.showAndFocus())
    }
  } catch {
    // Tray is optional on headless environments
  }

  try {
    globalShortcut.register('CommandOrControl+Shift+D', () => {
      if (!windowManager) return
      windowManager.showAndFocus()
      windowManager.toggleCompanionMode()
    })
  } catch {
    // Ignore shortcut registration conflict
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager?.createWindow(preloadPath, devUrl, prodHtml)
    } else {
      windowManager?.showAndFocus()
    }
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
