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
    const storage = new StorageManager(dir)

    storage.writeAtomicJson('config.json', { v: 1 })
    storage.writeAtomicJson('config.json', { v: 2 })
    expect(fs.existsSync(path.join(dir, 'config.json.bak.1'))).toBe(true)

    // Corrupt primary file
    fs.writeFileSync(path.join(dir, 'config.json'), '{broken json', 'utf8')
    const res = storage.readJsonSafe('config.json', () => ({ v: 0 }))
    expect(res.recovered).toBe(true)
    expect(res.data).toEqual({ v: 1 })
    const files = fs.readdirSync(dir)
    expect(files.some((f) => f.startsWith('config.json.corrupt.'))).toBe(true)
  })

  it('saves, resolves, and rejects traversal for media files', () => {
    const dir = makeTempDir()
    const storage = new StorageManager(dir)
    const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
    const mediaId = storage.saveMedia(pngHeader, 'image/png')
    expect(mediaId.endsWith('.png')).toBe(true)
    expect(storage.readMediaPath(mediaId)).toBe(path.join(dir, 'media', mediaId))
    expect(storage.readMediaPath('../config.json')).toBeNull()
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

    // Ensure disk file does not contain plaintext key
    const raw = fs.readFileSync(path.join(dir, 'secrets.json'), 'utf8')
    expect(raw).not.toContain('sk-1234567890abcdef')
  })
})
