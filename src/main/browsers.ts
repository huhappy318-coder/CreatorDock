import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { BrowserTarget, DetectedBrowser, DetectedBrowserProfile } from '@shared/types'
import { isSafeHttpUrl, isSafeProfileDirectory } from '@shared/validation'

interface BrowserSpec {
  id: Exclude<BrowserTarget, 'default'>
  label: string
  executables: string[]
  userDataDirs: string[]
}

export function parseChromiumLocalState(rawJson: string): DetectedBrowserProfile[] {
  try {
    const parsed = JSON.parse(rawJson) as {
      profile?: {
        info_cache?: Record<string, { name?: unknown; gaia_name?: unknown; user_name?: unknown }>
      }
    }
    const cache = parsed?.profile?.info_cache
    if (!cache || typeof cache !== 'object') return []

    const profiles: DetectedBrowserProfile[] = []
    for (const [directory, info] of Object.entries(cache)) {
      if (!isSafeProfileDirectory(directory)) continue
      const displayName = typeof info?.name === 'string' && info.name.trim() ? info.name.trim() : directory
      const userName = typeof info?.user_name === 'string' && info.user_name.trim()
        ? info.user_name.trim()
        : typeof info?.gaia_name === 'string' && info.gaia_name.trim()
          ? info.gaia_name.trim()
          : undefined
      profiles.push({
        directory,
        name: displayName,
        ...(userName ? { userName } : {}),
      })
    }

    return profiles.sort((a, b) => {
      if (a.directory === 'Default') return -1
      if (b.directory === 'Default') return 1
      const numA = Number.parseInt(a.directory.replace('Profile ', ''), 10)
      const numB = Number.parseInt(b.directory.replace('Profile ', ''), 10)
      return numA - numB
    })
  } catch {
    return []
  }
}

export function getBrowserSpecs(
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir(),
  env: NodeJS.ProcessEnv = process.env,
): BrowserSpec[] {
  if (platform === 'darwin') {
    const appSupport = path.join(homeDir, 'Library', 'Application Support')
    return [
      {
        id: 'chrome',
        label: 'Google Chrome',
        executables: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
        userDataDirs: [path.join(appSupport, 'Google', 'Chrome')],
      },
      {
        id: 'edge',
        label: 'Microsoft Edge',
        executables: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
        userDataDirs: [path.join(appSupport, 'Microsoft Edge')],
      },
      {
        id: 'brave',
        label: 'Brave',
        executables: ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'],
        userDataDirs: [path.join(appSupport, 'BraveSoftware', 'Brave-Browser')],
      },
      {
        id: 'arc',
        label: 'Arc',
        executables: ['/Applications/Arc.app/Contents/MacOS/Arc'],
        userDataDirs: [path.join(appSupport, 'Arc', 'User Data')],
      },
    ]
  }

  if (platform === 'win32') {
    const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean) as string[]
    const localAppData = env.LOCALAPPDATA ?? path.join(homeDir, 'AppData', 'Local')
    return [
      {
        id: 'chrome',
        label: 'Google Chrome',
        executables: roots.map((r) => path.join(r, 'Google', 'Chrome', 'Application', 'chrome.exe')),
        userDataDirs: [path.join(localAppData, 'Google', 'Chrome', 'User Data')],
      },
      {
        id: 'edge',
        label: 'Microsoft Edge',
        executables: roots.map((r) => path.join(r, 'Microsoft', 'Edge', 'Application', 'msedge.exe')),
        userDataDirs: [path.join(localAppData, 'Microsoft', 'Edge', 'User Data')],
      },
      {
        id: 'brave',
        label: 'Brave',
        executables: roots.map((r) => path.join(r, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')),
        userDataDirs: [path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data')],
      },
    ]
  }

  return []
}

export function detectInstalledBrowsers(
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir(),
  env: NodeJS.ProcessEnv = process.env,
): DetectedBrowser[] {
  const specs = getBrowserSpecs(platform, homeDir, env)
  const detected: DetectedBrowser[] = []

  for (const spec of specs) {
    const executablePath = spec.executables.find((candidate) => {
      try {
        return fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      } catch {
        return false
      }
    })
    if (!executablePath) continue

    let profiles: DetectedBrowserProfile[] = []
    for (const userDataDir of spec.userDataDirs) {
      const localStatePath = path.join(userDataDir, 'Local State')
      if (fs.existsSync(localStatePath)) {
        try {
          profiles = parseChromiumLocalState(fs.readFileSync(localStatePath, 'utf8'))
          if (profiles.length > 0) break
        } catch {
          // Ignore unreadable Local State
        }
      }
    }

    detected.push({
      id: spec.id,
      label: spec.label,
      executablePath,
      profiles,
    })
  }

  return detected
}

export function buildBrowserLaunchArgs(
  url: string,
  browserTarget: BrowserTarget,
  profileDirectoryName?: string,
): string[] {
  if (!isSafeHttpUrl(url)) {
    throw new Error('仅允许打开 HTTP 或 HTTPS 链接。')
  }
  if (!isSafeProfileDirectory(profileDirectoryName)) {
    throw new Error('浏览器配置文件名称无效（应为 Default 或 Profile N）。')
  }
  const args: string[] = []
  if (browserTarget !== 'arc') {
    args.push('--new-window')
    if (profileDirectoryName) {
      args.push(`--profile-directory=${profileDirectoryName}`)
    }
  }
  args.push(url)
  return args
}

export async function launchBrowserEntry(
  url: string,
  browserTarget: BrowserTarget,
  profileDirectoryName: string | undefined,
  openDefaultExternal: (url: string) => Promise<void>,
  detectedBrowsers: DetectedBrowser[] = detectInstalledBrowsers(),
): Promise<void> {
  if (!isSafeHttpUrl(url)) {
    throw new Error('仅允许打开 HTTP 或 HTTPS 链接。')
  }
  if (!isSafeProfileDirectory(profileDirectoryName)) {
    throw new Error('浏览器配置文件名称无效。')
  }

  if (browserTarget === 'default') {
    await openDefaultExternal(url)
    return
  }

  const browser = detectedBrowsers.find((b) => b.id === browserTarget)
  if (!browser) {
    // Fallback cleanly to system default if target browser is not installed on this device
    await openDefaultExternal(url)
    return
  }

  const args = buildBrowserLaunchArgs(url, browserTarget, profileDirectoryName)
  const child = spawn(browser.executablePath, args, {
    detached: true,
    stdio: 'ignore',
    shell: false,
  })
  child.unref()
}
