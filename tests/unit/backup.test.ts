import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@shared/catalog'
import { createDefaultAiConfig } from '@shared/aiPrompt'
import { exportBackupZip, importBackupZip, importLegacyJsonString } from '../../src/main/backup'
import { StorageManager } from '../../src/main/storage'

const tempDirs: string[] = []
function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatordock-backup-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('backup & legacy migration', () => {
  it('exports a complete ZIP without secrets and restores into a fresh StorageManager', () => {
    const dirA = makeTempDir()
    const storageA = new StorageManager(dirA)
    const cfg = createDefaultConfig('2026-12-17T00:00:00.000Z')
    storageA.writeAtomicJson('config.json', cfg)

    const mediaId = storageA.saveMedia(Buffer.from('fake-png-content'), 'image/png')
    storageA.writeAtomicJson('distributions.json', [
      {
        id: 'd-1',
        title: '测试文章',
        body: '正文内容',
        tags: ['效率'],
        coverMediaId: mediaId,
        createdAt: '2026-12-17T00:00:00.000Z',
        updatedAt: '2026-12-17T00:00:00.000Z',
        targets: [
          {
            accountId: cfg.accounts[0].id,
            accountSnapshot: {
              displayName: cfg.accounts[0].displayName,
              destinationUrl: cfg.accounts[0].destinationUrl,
              browserTarget: 'default',
            },
            title: '测试文章',
            body: '正文内容',
            tags: ['效率'],
            status: 'pending',
          },
        ],
      },
    ])

    const aiCfg = createDefaultAiConfig()
    aiCfg.models.push({
      id: 'm1',
      name: 'DeepSeek',
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      streaming: true,
      enabled: true,
      hasApiKey: true,
      apiKeyPreview: 'sk-•••1234',
    })
    storageA.writeAtomicJson('ai-config.json', aiCfg)

    const zipPath = path.join(dirA, 'backup.zip')
    exportBackupZip(storageA, zipPath)
    expect(fs.existsSync(zipPath)).toBe(true)

    const dirB = makeTempDir()
    const storageB = new StorageManager(dirB)
    const result = importBackupZip(storageB, zipPath)

    expect(result.distributionsAdded).toBe(1)
    expect(result.mediaImported).toBe(1)
    expect(storageB.readMediaPath(mediaId)).not.toBeNull()

    const restoredAi = storageB.readJsonSafe('ai-config.json', createDefaultAiConfig).data
    expect(restoredAi.models[0].hasApiKey).toBeUndefined()
  })

  it('migrates legacy 2026-10-03 distribution JSON including inline cover image', () => {
    const dir = makeTempDir()
    const storage = new StorageManager(dir)
    const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

    const raw = JSON.stringify({
      schemaVersion: 1,
      records: [
        {
          id: 'legacy-1',
          title: '老版本文章',
          body: '老版本正文',
          cover: `data:image/png;base64,${tinyPng}`,
          createdAt: '2026-10-03T10:00:00.000Z',
          updatedAt: '2026-10-03T10:00:00.000Z',
          targets: [
            {
              entry: {
                id: 'e1',
                displayName: '知乎',
                destinationUrl: 'https://www.zhihu.com/creator',
                browserTarget: 'default',
                createShortcut: false,
                platformPresetId: 'zhihu',
              },
              title: '老版本文章',
              body: '老版本正文',
            },
          ],
        },
      ],
    })

    const res = importLegacyJsonString(storage, raw)
    expect(res.distributionsAdded).toBe(1)
    expect(res.mediaImported).toBe(1)
    const dists = storage.readJsonSafe<Array<{ coverMediaId?: string }>>('distributions.json', () => []).data
    expect(dists).toHaveLength(1)
    expect(dists[0].coverMediaId).toBeDefined()
    expect(storage.readMediaPath(dists[0].coverMediaId!)).not.toBeNull()
  })
})
