import { describe, expect, it } from 'vitest'
import { buildBrowserLaunchArgs, parseChromiumLocalState } from '../../src/main/browsers'

describe('browsers', () => {
  it('parses Chromium Local State profiles and sorts Default first then numerically', () => {
    const raw = JSON.stringify({
      profile: {
        info_cache: {
          'Profile 10': { name: '小号10' },
          'Profile 2': { name: '矩阵号', user_name: 'matrix@example.com' },
          Default: { name: '主号', gaia_name: 'Main User' },
          'System Profile': { name: 'System' },
        },
      },
    })

    const profiles = parseChromiumLocalState(raw)
    expect(profiles.map((p) => p.directory)).toEqual(['Default', 'Profile 2', 'Profile 10'])
    expect(profiles[1].name).toBe('矩阵号')
    expect(profiles[1].userName).toBe('matrix@example.com')
  })

  it('builds safe launch arguments and rejects unsafe URLs or profile names', () => {
    expect(buildBrowserLaunchArgs('https://mp.weixin.qq.com/', 'chrome', 'Profile 2')).toEqual([
      '--new-window',
      '--profile-directory=Profile 2',
      'https://mp.weixin.qq.com/',
    ])
    expect(() => buildBrowserLaunchArgs('file:///etc/passwd', 'chrome', 'Default')).toThrow()
    expect(() => buildBrowserLaunchArgs('https://mp.weixin.qq.com/', 'edge', 'Default --no-sandbox')).toThrow()
  })
})
