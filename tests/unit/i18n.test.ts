import { describe, expect, it } from 'vitest'
import { formatBrowserLabel, formatBytes, L } from '@shared/i18n'
import type { DetectedBrowser } from '@shared/types'

describe('i18n & formatting helpers', () => {
  it('picks localized strings cleanly via L()', () => {
    expect(L('zh-CN', '中文', 'English')).toBe('中文')
    expect(L('en', '中文', 'English')).toBe('English')
  })

  it('resolves detected Chromium profile display names via formatBrowserLabel()', () => {
    const detected: DetectedBrowser[] = [
      {
        id: 'chrome',
        label: 'Google Chrome',
        executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        profiles: [
          { directory: 'Default', name: '个人主号' },
          { directory: 'Profile 2', name: '科技矩阵号' },
        ],
      },
    ]

    expect(formatBrowserLabel('default', undefined, detected, 'zh-CN')).toBe('系统默认浏览器')
    expect(formatBrowserLabel('default', undefined, detected, 'en')).toBe('System Default Browser')
    expect(formatBrowserLabel('chrome', 'Profile 2', detected, 'zh-CN')).toBe('Google Chrome · 科技矩阵号 (Profile 2)')
    expect(formatBrowserLabel('edge', 'Profile 1', detected, 'zh-CN')).toBe('Microsoft Edge · Profile 1')
  })

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB')
  })
})
