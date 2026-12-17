import { describe, expect, it } from 'vitest'
import {
  computeDistributionStatus,
  isSafeHttpUrl,
  isSafeMediaId,
  isSafeProfileDirectory,
  parseLegacyJsonImport,
  validatePublishedUrl,
} from '@shared/validation'

describe('validation', () => {
  it('accepts safe http/https URLs and rejects unsafe schemes or embedded credentials', () => {
    expect(isSafeHttpUrl('https://creator.xiaohongshu.com/')).toBe(true)
    expect(isSafeHttpUrl('http://127.0.0.1:11434/v1')).toBe(true)
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeHttpUrl('file:///etc/passwd')).toBe(false)
    expect(isSafeHttpUrl('https://user:pass@example.com')).toBe(false)
  })

  it('validates Chromium profile directory names strictly', () => {
    expect(isSafeProfileDirectory(undefined)).toBe(true)
    expect(isSafeProfileDirectory('Default')).toBe(true)
    expect(isSafeProfileDirectory('Profile 1')).toBe(true)
    expect(isSafeProfileDirectory('Profile 12')).toBe(true)
    expect(isSafeProfileDirectory('Profile 1 --incognito')).toBe(false)
    expect(isSafeProfileDirectory('../Default')).toBe(false)
  })

  it('validates media IDs and blocks traversal', () => {
    expect(isSafeMediaId('abc-123_def.png')).toBe(true)
    expect(isSafeMediaId('cover_01.webp')).toBe(true)
    expect(isSafeMediaId('../secret.png')).toBe(false)
    expect(isSafeMediaId('bad.svg')).toBe(false)
  })

  it('computes distribution status accurately', () => {
    const baseTarget = {
      accountId: 'a',
      accountSnapshot: { displayName: 'A', destinationUrl: 'https://a.com', browserTarget: 'default' as const },
      title: 'T',
      body: 'B',
      tags: [],
    }
    expect(computeDistributionStatus({ targets: [{ ...baseTarget, status: 'pending' }, { ...baseTarget, accountId: 'b', status: 'pending' }] })).toBe('pending')
    expect(computeDistributionStatus({ targets: [{ ...baseTarget, status: 'published' }, { ...baseTarget, accountId: 'b', status: 'pending' }] })).toBe('progress')
    expect(computeDistributionStatus({ targets: [{ ...baseTarget, status: 'published' }, { ...baseTarget, accountId: 'b', status: 'skipped' }] })).toBe('complete')
  })

  it('validates optional published URLs', () => {
    expect(validatePublishedUrl('')).toBe(true)
    expect(validatePublishedUrl('https://mp.weixin.qq.com/s/abc')).toBe(true)
    expect(validatePublishedUrl('ftp://invalid')).toBe(false)
  })

  it('parses legacy v1 config and 2026-10-03 distributions with inline base64 cover', () => {
    const legacyConfig = JSON.stringify({
      schemaVersion: 2,
      entries: [
        {
          id: 'e1',
          displayName: '我的公众号',
          destinationUrl: 'https://mp.weixin.qq.com/',
          browserTarget: 'chrome',
          profileDirectoryName: 'Profile 2',
          createShortcut: true,
          platformPresetId: 'wechat-official-accounts',
        },
        {
          id: 'e2',
          displayName: '恶意入口',
          destinationUrl: 'javascript:alert(1)',
          browserTarget: 'default',
          createShortcut: false,
        },
      ],
    })

    const cfgPayload = parseLegacyJsonImport(legacyConfig)
    expect(cfgPayload.kind).toBe('config')
    expect(cfgPayload.accounts).toHaveLength(1)
    expect(cfgPayload.accounts[0].profileDirectoryName).toBe('Profile 2')
    expect(cfgPayload.warnings.length).toBe(1)

    const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    const legacyDists = JSON.stringify({
      schemaVersion: 1,
      records: [
        {
          id: 'dist-old-1',
          title: '旧版分发测试',
          body: '母稿正文',
          cover: `data:image/png;base64,${tinyPngBase64}`,
          createdAt: '2026-10-03T10:00:00.000Z',
          updatedAt: '2026-10-03T10:05:00.000Z',
          targets: [
            {
              entry: {
                id: 'acc-1',
                displayName: '小红书',
                destinationUrl: 'https://creator.xiaohongshu.com/',
                browserTarget: 'default',
                createShortcut: false,
                platformPresetId: 'xiaohongshu',
              },
              title: '小红书特调标题',
              body: '母稿正文',
              publishedAt: '2026-10-03T11:00:00.000Z',
              publishedUrl: 'https://www.xiaohongshu.com/explore/123',
            },
          ],
        },
      ],
    })

    const distPayload = parseLegacyJsonImport(legacyDists)
    expect(distPayload.kind).toBe('distributions')
    expect(distPayload.distributions).toHaveLength(1)
    expect(distPayload.distributions[0].targets[0].status).toBe('published')
    expect(distPayload.distributions[0].targets[0].customized).toBe(true)
    expect(distPayload.mediaBlobs).toHaveLength(1)
    expect(distPayload.mediaBlobs[0].mimeType).toBe('image/png')
  })
})
