import fs from 'node:fs'
import path from 'node:path'

export interface SafeStorageAdapter {
  isEncryptionAvailable(): boolean
  encryptString(plainText: string): Buffer
  decryptString(encrypted: Buffer): string
}

interface StoredSecretEntry {
  mode: 'safeStorage' | 'plain'
  value: string
}

export class SecretsVault {
  private readonly filePath: string
  private readonly adapter: SafeStorageAdapter
  private entries: Record<string, StoredSecretEntry> = {}

  constructor(filePath: string, adapter: SafeStorageAdapter) {
    this.filePath = filePath
    this.adapter = adapter
    this.load()
  }

  public isEncryptionAvailable(): boolean {
    try {
      return this.adapter.isEncryptionAvailable()
    } catch {
      return false
    }
  }

  public setSecret(id: string, plaintext: string): { preview: string; encryptionAvailable: boolean } {
    const trimmed = plaintext.trim()
    if (!trimmed) {
      this.deleteSecret(id)
      return { preview: '', encryptionAvailable: this.isEncryptionAvailable() }
    }

    const canEncrypt = this.isEncryptionAvailable()
    if (canEncrypt) {
      const encrypted = this.adapter.encryptString(trimmed)
      this.entries[id] = { mode: 'safeStorage', value: encrypted.toString('base64') }
    } else {
      this.entries[id] = { mode: 'plain', value: Buffer.from(trimmed, 'utf8').toString('base64') }
    }
    this.persist()
    return { preview: maskSecret(trimmed), encryptionAvailable: canEncrypt }
  }

  public getSecret(id: string): string | undefined {
    const entry = this.entries[id]
    if (!entry) return undefined
    try {
      if (entry.mode === 'safeStorage') {
        if (!this.isEncryptionAvailable()) return undefined
        return this.adapter.decryptString(Buffer.from(entry.value, 'base64'))
      }
      return Buffer.from(entry.value, 'base64').toString('utf8')
    } catch {
      return undefined
    }
  }

  public hasSecret(id: string): boolean {
    return Boolean(this.entries[id])
  }

  public getMaskedPreview(id: string): string | undefined {
    const secret = this.getSecret(id)
    if (!secret) return this.hasSecret(id) ? '••••••' : undefined
    return maskSecret(secret)
  }

  public deleteSecret(id: string): void {
    if (id in this.entries) {
      delete this.entries[id]
      this.persist()
    }
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.entries = {}
      return
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'))
      if (raw && typeof raw === 'object') {
        this.entries = raw as Record<string, StoredSecretEntry>
      }
    } catch {
      this.entries = {}
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
    const temp = `${this.filePath}.tmp.${process.pid}`
    fs.writeFileSync(temp, JSON.stringify(this.entries, null, 2), { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(temp, this.filePath)
  }
}

export function maskSecret(secret: string): string {
  const s = secret.trim()
  if (s.length <= 6) return '••••••'
  return `${s.slice(0, 3)}•••${s.slice(-4)}`
}
