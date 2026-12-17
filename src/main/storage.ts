import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { OrphanCleanupResult, StorageStats } from '@shared/types'
import { isSafeMediaId } from '@shared/validation'

const MAX_MEDIA_BYTES = 15 * 1024 * 1024
const DEFAULT_BACKUP_MIN_INTERVAL_MS = 60_000

export interface ReadResult<T> {
  data: T
  recovered: boolean
  error?: string
}

export class StorageManager {
  public readonly dataDir: string
  public readonly mediaDir: string
  private readonly defaultBackupMinIntervalMs: number

  constructor(dataDir: string, defaultBackupMinIntervalMs = DEFAULT_BACKUP_MIN_INTERVAL_MS) {
    this.dataDir = dataDir
    this.mediaDir = path.join(dataDir, 'media')
    this.defaultBackupMinIntervalMs = defaultBackupMinIntervalMs
    fs.mkdirSync(this.dataDir, { recursive: true })
    fs.mkdirSync(this.mediaDir, { recursive: true })
  }

  public filePath(filename: string): string {
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
      throw new Error(`Unsafe filename: ${filename}`)
    }
    return path.join(this.dataDir, filename)
  }

  public readJsonSafe<T>(filename: string, fallback: () => T, validator?: (value: unknown) => value is T): ReadResult<T> {
    const target = this.filePath(filename)
    if (!fs.existsSync(target)) {
      return { data: fallback(), recovered: false }
    }

    const tryParse = (filePath: string): T | null => {
      try {
        const raw = fs.readFileSync(filePath, 'utf8')
        const parsed: unknown = JSON.parse(raw)
        if (validator && !validator(parsed)) return null
        return parsed as T
      } catch {
        return null
      }
    }

    const primary = tryParse(target)
    if (primary !== null) {
      return { data: primary, recovered: false }
    }

    const corruptCopy = path.join(this.dataDir, `${filename}.corrupt.${Date.now()}`)
    try {
      fs.copyFileSync(target, corruptCopy)
    } catch {
      // Ignore copy failure if unreadable
    }

    for (let i = 1; i <= 3; i++) {
      const bak = `${target}.bak.${i}`
      if (fs.existsSync(bak)) {
        const recovered = tryParse(bak)
        if (recovered !== null) {
          this.writeAtomicJson(filename, recovered, { backupMinIntervalMs: 0 })
          return {
            data: recovered,
            recovered: true,
            error: `检测到 ${filename} 损坏，已自动从备份 .bak.${i} 恢复。原损坏文件已保留在数据目录。`,
          }
        }
      }
    }

    return {
      data: fallback(),
      recovered: true,
      error: `无法读取 ${filename}，已使用默认空数据启动。损坏文件已保留在：${corruptCopy}`,
    }
  }

  public writeAtomicJson(
    filename: string,
    data: unknown,
    options?: { backupMinIntervalMs?: number },
  ): void {
    const target = this.filePath(filename)
    const serialized = JSON.stringify(data, null, 2)
    const minInterval = options?.backupMinIntervalMs ?? this.defaultBackupMinIntervalMs

    // Rotate .bak.1 .. .bak.3 if target already exists, is valid JSON, and throttle window elapsed
    if (fs.existsSync(target)) {
      try {
        const bak1 = `${target}.bak.1`
        const shouldRotate =
          !fs.existsSync(bak1) || minInterval <= 0 || Date.now() - fs.statSync(bak1).mtimeMs >= minInterval
        if (shouldRotate) {
          JSON.parse(fs.readFileSync(target, 'utf8'))
          const bak3 = `${target}.bak.3`
          const bak2 = `${target}.bak.2`
          if (fs.existsSync(bak2)) fs.copyFileSync(bak2, bak3)
          if (fs.existsSync(bak1)) fs.copyFileSync(bak1, bak2)
          fs.copyFileSync(target, bak1)
        }
      } catch {
        // Do not overwrite good backups with a corrupt file
      }
    }

    const tempPath = path.join(this.dataDir, `.${filename}.tmp.${process.pid}.${Date.now()}`)
    fs.writeFileSync(tempPath, serialized, 'utf8')
    fs.renameSync(tempPath, target)
  }

  public saveMedia(buffer: Buffer, mimeType: string): string {
    if (buffer.byteLength === 0) throw new Error('图片文件为空。')
    if (buffer.byteLength > MAX_MEDIA_BYTES) {
      throw new Error('图片超过 15 MB 限制，请压缩后再试。')
    }
    const ext = mimeToExt(mimeType)
    if (!ext) throw new Error('仅支持 PNG、JPG、WebP 格式图片。')
    const mediaId = `${crypto.randomUUID()}.${ext}`
    const target = path.join(this.mediaDir, mediaId)
    const temp = path.join(this.mediaDir, `.${mediaId}.tmp`)
    fs.writeFileSync(temp, buffer)
    fs.renameSync(temp, target)
    return mediaId
  }

  public saveMediaWithId(mediaId: string, buffer: Buffer): string {
    if (!isSafeMediaId(mediaId)) throw new Error(`Invalid mediaId: ${mediaId}`)
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_MEDIA_BYTES) {
      throw new Error('媒体文件大小超出限制。')
    }
    const target = path.join(this.mediaDir, mediaId)
    fs.writeFileSync(target, buffer)
    return mediaId
  }

  public readMediaPath(mediaId: string): string | null {
    if (!isSafeMediaId(mediaId)) return null
    const resolved = path.resolve(this.mediaDir, mediaId)
    if (!resolved.startsWith(path.resolve(this.mediaDir) + path.sep)) return null
    if (!fs.existsSync(resolved)) return null
    return resolved
  }

  public deleteMedia(mediaId: string): void {
    const resolved = this.readMediaPath(mediaId)
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved)
    }
  }

  public listMediaIds(): string[] {
    if (!fs.existsSync(this.mediaDir)) return []
    return fs.readdirSync(this.mediaDir).filter((name) => isSafeMediaId(name))
  }

  public getStorageStats(): StorageStats {
    let totalBytes = 0
    if (fs.existsSync(this.dataDir)) {
      for (const entry of fs.readdirSync(this.dataDir, { withFileTypes: true })) {
        if (entry.isFile()) {
          totalBytes += fs.statSync(path.join(this.dataDir, entry.name)).size
        }
      }
    }

    let mediaBytes = 0
    const mediaIds = this.listMediaIds()
    for (const id of mediaIds) {
      const p = this.readMediaPath(id)
      if (p) mediaBytes += fs.statSync(p).size
    }

    return {
      totalBytes: totalBytes + mediaBytes,
      mediaBytes,
      mediaCount: mediaIds.length,
      dataDir: this.dataDir,
    }
  }

  public cleanupOrphanMedia(referencedIds: Set<string>): OrphanCleanupResult {
    let removedCount = 0
    let freedBytes = 0
    for (const id of this.listMediaIds()) {
      if (referencedIds.has(id)) continue
      const p = this.readMediaPath(id)
      if (p) {
        freedBytes += fs.statSync(p).size
        fs.unlinkSync(p)
        removedCount += 1
      }
    }
    return { removedCount, freedBytes }
  }
}

function mimeToExt(mimeType: string): string | null {
  const normalized = mimeType.toLowerCase().split(';')[0].trim()
  if (normalized === 'image/png') return 'png'
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'jpg'
  if (normalized === 'image/webp') return 'webp'
  return null
}
