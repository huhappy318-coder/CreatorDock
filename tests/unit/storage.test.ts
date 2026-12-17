import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { StorageManager } from '../../src/main/storage'
import { SecretsVault } from '../../src/main/secrets'

const tempDirs: string[] = []
function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatordock-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop()!
    fs.rmSync(d, { recursive: true, force: true })
  }
})

describe('StorageManager & SecretsVault', () => {
  it('writes atomically, rotates .bak backups, and recovers corrupt primary JSON', () => {
    const dir = makeTempDir()
    const storage = new StorageManager(dir, 0)

    storage.writeAtomicJson('config.json', { v: 1 })
    storage.writeAtomicJson('config.json', { v: 2 })
    expect(fs.existsSync(path.join(dir, 'config.json.bak.1'))).toBe(true)

    fs.writeFileSync(path.join(dir, 'config.json'), '{broken json', 'utf8')
    const res = storage.readJsonSafe('config.json', () => ({ v: 0 }))
    expect(res.recovered).toBe(true)
    expect(res.data).toEqual({ v: 1 })
    const files = fs.readdirSync(dir)
    expect(files.some((f) => f.startsWith('config.json.corrupt.'))).toBe(true)
  })

  it('throttles rapid backup rotation so older history is not immediately overwritten', () => {
    const dir = makeTempDir()
    const storage = new StorageManager(dir, 60_000)

    storage.writeAtomicJson('config.json', { v: 1 })
    storage.writeAtomicJson('config.json', { v: 2 }) // creates .bak.1 with v:1
    storage.writeAtomicJson('config.json', { v: 3 }) // within 60s, should NOT flush .bak.1

    const bak1 = JSON.parse(fs.readFileSync(path.join(dir, 'config.json.bak.1'), 'utf8'))
    expect(bak1).toEqual({ v: 1 })
  })

  it('saves, resolves, stats, cleans orphans, and rejects traversal for media files', () => {
    const dir = makeTempDir()
    const storage = new StorageManager(dir)
    const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
    const keepId = storage.saveMedia(pngHeader, 'image/png')
    const orphanId = storage.saveMedia(pngHeader, 'image/png')

    expect(keepId.endsWith('.png')).toBe(true)
    expect(storage.readMediaPath(keepId)).toBe(path.join(dir, 'media', keepId))
    expect(storage.readMediaPath('../config.json')).toBeNull()

    const statsBefore = storage.getStorageStats()
    expect(statsBefore.mediaCount).toBe(2)
    expect(statsBefore.mediaBytes).toBe(pngHeader.byteLength * 2)

    const cleaned = storage.cleanupOrphanMedia(new Set([keepId]))
    expect(cleaned.removedCount).toBe(1)
    expect(cleaned.freedBytes).toBe(pngHeader.byteLength)
    expect(storage.readMediaPath(orphanId)).toBeNull()
    expect(storage.readMediaPath(keepId)).not.toBeNull()
  })

  it('encrypts and masks secrets via SecretsVault adapter', () => {
    const dir = makeTempDir()
    const vault = new SecretsVault(path.join(dir, 'secrets.json'), {
      isEncryptionAvailable: () => true,
      encryptString: (plain) => Buffer.from(`ENC:${plain}`, 'utf8'),
      decryptString: (buf) => buf.toString('utf8').replace(/^ENC:/, ''),
    })

    const saved = vault.setSecret('model:m1', 'sk-1234567890abcdef')
    expect(saved.encryptionAvailable).toBe(true)
    expect(saved.preview).toBe('sk-•••cdef')
    expect(vault.getSecret('model:m1')).toBe('sk-1234567890abcdef')

    const raw = fs.readFileSync(path.join(dir, 'secrets.json'), 'utf8')
    expect(raw).not.toContain('sk-1234567890abcdef')
  })
})
