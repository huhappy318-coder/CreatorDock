import path from 'node:path'
import { BrowserWindow, screen } from 'electron'
import type { CompanionEdge, WindowMode } from '@shared/types'
import type { StorageManager } from './storage'

interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

interface StoredWindowState {
  mode: WindowMode
  normalBounds: Bounds
  companionEdge: CompanionEdge
}

const WINDOW_STATE_FILE = 'window-state.json'
const NORMAL_MIN_WIDTH = 960
const NORMAL_MIN_HEIGHT = 620
const COMPANION_WIDTH = 380
const COMPANION_MIN_WIDTH = 340
const COMPANION_MIN_HEIGHT = 520

export class WindowManager {
  private win: BrowserWindow | null = null
  private state: StoredWindowState
  private readonly storage: StorageManager
  private readonly onModeChange: (mode: WindowMode) => void
  private saveTimer: NodeJS.Timeout | null = null

  constructor(storage: StorageManager, onModeChange: (mode: WindowMode) => void) {
    this.storage = storage
    this.onModeChange = onModeChange
    this.state = this.loadState()
  }

  public getWindow(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null
  }

  public getMode(): WindowMode {
    return this.state.mode
  }

  public createWindow(preloadPath: string, devUrl?: string, prodHtmlPath?: string): BrowserWindow {
    const workArea = screen.getPrimaryDisplay().workArea
    const initialBounds = this.state.mode === 'companion'
      ? this.computeCompanionBounds(workArea, this.state.companionEdge)
      : this.clampBounds(this.state.normalBounds, workArea, NORMAL_MIN_WIDTH, NORMAL_MIN_HEIGHT)

    const isMac = process.platform === 'darwin'
    const isCompanion = this.state.mode === 'companion'

    this.win = new BrowserWindow({
      x: initialBounds.x,
      y: initialBounds.y,
      width: initialBounds.width,
      height: initialBounds.height,
      minWidth: isCompanion ? COMPANION_MIN_WIDTH : NORMAL_MIN_WIDTH,
      minHeight: isCompanion ? COMPANION_MIN_HEIGHT : NORMAL_MIN_HEIGHT,
      show: false,
      title: 'CreatorDock',
      backgroundColor: '#F5F3EE',
      ...(isMac
        ? {
            titleBarStyle: 'hiddenInset' as const,
            trafficLightPosition: { x: 14, y: 14 },
          }
        : {
            titleBarStyle: 'hidden' as const,
            titleBarOverlay: {
              color: '#F5F3EE',
              symbolColor: '#1C1917',
              height: 38,
            },
          }),
      webPreferences: {
        preload: preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    })

    if (isCompanion) {
      this.applyAlwaysOnTop(true)
    }

    this.win.once('ready-to-show', () => {
      this.win?.show()
    })

    const scheduleSave = () => {
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => this.persistCurrentBounds(), 300)
    }

    this.win.on('resize', scheduleSave)
    this.win.on('move', scheduleSave)
    this.win.on('closed', () => {
      this.win = null
    })

    if (devUrl) {
      void this.win.loadURL(devUrl)
    } else if (prodHtmlPath) {
      void this.win.loadFile(prodHtmlPath)
    }

    return this.win
  }

  public setTitlebarTheme(isDark: boolean): void {
    const win = this.getWindow()
    if (!win) return
    win.setBackgroundColor(isDark ? '#141311' : '#F5F3EE')
    if (process.platform === 'win32') {
      win.setTitleBarOverlay({
        color: isDark ? '#141311' : '#F5F3EE',
        symbolColor: isDark ? '#F2EFE9' : '#1C1917',
        height: 38,
      })
    }
  }

  public setMode(mode: WindowMode, edge?: CompanionEdge): WindowMode {
    const win = this.getWindow()
    if (!win) return this.state.mode
    if (edge) this.state.companionEdge = edge

    if (this.state.mode === mode && !edge) {
      return mode
    }

    if (this.state.mode === 'normal' && mode === 'companion') {
      this.state.normalBounds = win.getBounds()
    }

    const display = screen.getDisplayMatching(win.getBounds())
    const workArea = display.workArea

    if (mode === 'companion') {
      if (win.isMaximized()) win.unmaximize()
      win.setMinimumSize(COMPANION_MIN_WIDTH, COMPANION_MIN_HEIGHT)
      const target = this.computeCompanionBounds(workArea, this.state.companionEdge)
      win.setBounds(target, true)
      this.applyAlwaysOnTop(true)
    } else {
      this.applyAlwaysOnTop(false)
      win.setMinimumSize(NORMAL_MIN_WIDTH, NORMAL_MIN_HEIGHT)
      const target = this.clampBounds(this.state.normalBounds, workArea, NORMAL_MIN_WIDTH, NORMAL_MIN_HEIGHT)
      win.setBounds(target, true)
    }

    this.state.mode = mode
    this.saveState()
    this.onModeChange(mode)
    return mode
  }

  public toggleCompanionMode(edge?: CompanionEdge): WindowMode {
    return this.setMode(this.state.mode === 'companion' ? 'normal' : 'companion', edge)
  }

  public showAndFocus(): void {
    const win = this.getWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  private applyAlwaysOnTop(enable: boolean): void {
    const win = this.getWindow()
    if (!win) return
    win.setAlwaysOnTop(enable, 'floating')
    if (process.platform === 'darwin') {
      win.setVisibleOnAllWorkspaces(enable, { visibleOnFullScreen: true })
    }
  }

  private computeCompanionBounds(workArea: Bounds, edge: CompanionEdge): Bounds {
    const margin = 14
    const width = Math.min(COMPANION_WIDTH, workArea.width - margin * 2)
    const height = Math.min(Math.max(600, Math.round(workArea.height * 0.86)), Math.min(880, workArea.height - margin * 2))
    const x = edge === 'left'
      ? workArea.x + margin
      : workArea.x + workArea.width - width - margin
    const y = Math.floor(workArea.y + (workArea.height - height) / 2)
    return { x, y, width, height }
  }

  private clampBounds(bounds: Bounds, workArea: Bounds, minWidth: number, minHeight: number): Bounds {
    const width = Math.min(Math.max(minWidth, bounds.width), workArea.width)
    const height = Math.min(Math.max(minHeight, bounds.height), workArea.height)
    const maxX = workArea.x + workArea.width - width
    const maxY = workArea.y + workArea.height - height
    const x = Math.min(Math.max(workArea.x, bounds.x), maxX)
    const y = Math.min(Math.max(workArea.y, bounds.y), maxY)
    return { x, y, width, height }
  }

  private persistCurrentBounds(): void {
    const win = this.getWindow()
    if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return
    if (this.state.mode === 'normal') {
      this.state.normalBounds = win.getBounds()
    }
    this.saveState()
  }

  private loadState(): StoredWindowState {
    const workArea = screen.getPrimaryDisplay().workArea
    const defaultWidth = Math.min(1260, Math.max(NORMAL_MIN_WIDTH, workArea.width - 80))
    const defaultHeight = Math.min(820, Math.max(NORMAL_MIN_HEIGHT, workArea.height - 80))
    const fallback = (): StoredWindowState => ({
      mode: 'normal',
      companionEdge: 'right',
      normalBounds: {
        x: Math.floor(workArea.x + (workArea.width - defaultWidth) / 2),
        y: Math.floor(workArea.y + (workArea.height - defaultHeight) / 2),
        width: defaultWidth,
        height: defaultHeight,
      },
    })

    const res = this.storage.readJsonSafe<StoredWindowState>(WINDOW_STATE_FILE, fallback)
    return {
      mode: res.data.mode === 'companion' ? 'companion' : 'normal',
      companionEdge: res.data.companionEdge === 'left' ? 'left' : 'right',
      normalBounds: res.data.normalBounds ?? fallback().normalBounds,
    }
  }

  private saveState(): void {
    this.storage.writeAtomicJson(WINDOW_STATE_FILE, this.state)
  }
}

export function resolveRendererHtmlPath(mainDir: string): string {
  return path.join(mainDir, '../renderer/index.html')
}
