import type {
  AppConfig,
  BrowserTarget,
  Distribution,
  DistributionStatus,
  DistributionTarget,
  Language,
  LegacyImportPayload,
  PlatformAccount,
} from './types'

export function isSafeHttpUrl(value: string): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  try {
    const url = new URL(trimmed)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && !url.username
      && !url.password
      && Boolean(url.hostname)
  } catch {
    return false
  }
}

export function isSafeProfileDirectory(value: string | undefined): boolean {
  if (value === undefined) return true
  if (value === 'Default') return true
  return /^Profile \d+$/.test(value)
}

export function isSafeMediaId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{4,80}\.(png|jpg|jpeg|webp)$/.test(value)
}

export function validatePublishedUrl(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  return isSafeHttpUrl(trimmed)
}

export function computeDistributionStatus(dist: Pick<Distribution, 'targets'>): DistributionStatus {
  if (!dist.targets.length) return 'pending'
  const publishedCount = dist.targets.filter((t) => t.status === 'published').length
  const pendingCount = dist.targets.filter((t) => t.status === 'pending').length
  if (pendingCount === 0 && publishedCount > 0) return 'complete'
  if (pendingCount === 0 && dist.targets.every((t) => t.status === 'skipped')) return 'complete'
  if (publishedCount > 0) return 'progress'
  return 'pending'
}

export function formatRelativeTime(iso: string, language: Language = 'zh-CN'): string {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000))
  if (diffSec < 60) return language === 'en' ? 'Just now' : '刚刚'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return language === 'en' ? `${diffMin}m ago` : `${diffMin} 分钟前`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return language === 'en' ? `${diffHour}h ago` : `${diffHour} 小时前`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return language === 'en' ? `${diffDay}d ago` : `${diffDay} 天前`
  return new Date(time).toLocaleDateString(language === 'en' ? 'en-US' : 'zh-CN')
}

export function isValidAppConfig(value: unknown): value is AppConfig {
  if (!value || typeof value !== 'object') return false
  const cfg = value as Record<string, unknown>
  if (cfg.schemaVersion !== 3) return false
  if (!Array.isArray(cfg.accounts)) return false
  if (!['light', 'dark', 'system'].includes(String(cfg.theme))) return false
  if (!['zh-CN', 'en'].includes(String(cfg.language))) return false
  return cfg.accounts.every(isValidAccount)
}

function isValidAccount(value: unknown): value is PlatformAccount {
  if (!value || typeof value !== 'object') return false
  const acc = value as Record<string, unknown>
  return typeof acc.id === 'string'
    && acc.id.trim().length > 0
    && typeof acc.displayName === 'string'
    && acc.displayName.trim().length > 0
    && typeof acc.destinationUrl === 'string'
    && isSafeHttpUrl(acc.destinationUrl)
    && ['default', 'chrome', 'edge', 'brave', 'arc'].includes(String(acc.browserTarget))
    && (acc.profileDirectoryName === undefined || isSafeProfileDirectory(String(acc.profileDirectoryName)))
}

export function isValidDistributionList(value: unknown): value is Distribution[] {
  if (!Array.isArray(value)) return false
  return value.every(isValidDistribution)
}

export function isValidDistribution(value: unknown): value is Distribution {
  if (!value || typeof value !== 'object') return false
  const dist = value as Record<string, unknown>
  if (typeof dist.id !== 'string' || !dist.id.trim()) return false
  if (typeof dist.title !== 'string') return false
  if (typeof dist.body !== 'string') return false
  if (!Array.isArray(dist.tags)) return false
  if (!Array.isArray(dist.targets)) return false
  if (dist.coverMediaId !== undefined && (typeof dist.coverMediaId !== 'string' || !isSafeMediaId(dist.coverMediaId))) {
    return false
  }
  return dist.targets.every((t) => {
    if (!t || typeof t !== 'object') return false
    const target = t as Record<string, unknown>
    return typeof target.accountId === 'string'
      && typeof target.title === 'string'
      && typeof target.body === 'string'
      && ['pending', 'published', 'skipped'].includes(String(target.status))
  })
}

export function parseDataUrlImage(dataUrl: string): { bufferBase64: string; mimeType: string; ext: string } | null {
  const match = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim())
  if (!match) return null
  const mimeType = match[1]
  const subtype = match[2]
  const ext = subtype === 'jpeg' ? 'jpg' : subtype
  return { bufferBase64: match[3], mimeType, ext }
}

/**
 * Parses legacy CreatorDock exports:
 * 1. Config export (schemaVersion: 2, entries: LaunchEntry[])
 * 2. Distribution export (schemaVersion: 1, records: LegacyDistribution[])
 */
export function parseLegacyJsonImport(raw: string): LegacyImportPayload {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('JSON 格式无效，无法解析。')
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('备份文件内容无效。')
  }

  const obj = parsed as Record<string, unknown>
  const now = new Date().toISOString()
  const warnings: string[] = []

  // Legacy v1/v2 Config format
  if (obj.schemaVersion === 2 && Array.isArray(obj.entries)) {
    const accounts: PlatformAccount[] = []
    obj.entries.forEach((item, index) => {
      if (!item || typeof item !== 'object') return
      const entry = item as Record<string, unknown>
      if (typeof entry.id !== 'string' || typeof entry.displayName !== 'string' || typeof entry.destinationUrl !== 'string') {
        warnings.push(`跳过第 ${index + 1} 条无效账号配置`)
        return
      }
      if (!isSafeHttpUrl(entry.destinationUrl)) {
        warnings.push(`跳过不安全 URL 的账号：${entry.displayName}`)
        return
      }
      const browserTarget: BrowserTarget = ['default', 'chrome', 'edge'].includes(String(entry.browserTarget))
        ? (entry.browserTarget as BrowserTarget)
        : 'default'
      const profileDir = typeof entry.profileDirectoryName === 'string' && isSafeProfileDirectory(entry.profileDirectoryName)
        ? entry.profileDirectoryName
        : undefined
      accounts.push({
        id: entry.id,
        displayName: entry.displayName.trim(),
        destinationUrl: entry.destinationUrl.trim(),
        browserTarget,
        ...(profileDir ? { profileDirectoryName: profileDir } : {}),
        ...(typeof entry.platformPresetId === 'string' ? { platformPresetId: entry.platformPresetId } : {}),
        order: accounts.length,
        createdAt: now,
      })
    })
    return { kind: 'config', accounts, distributions: [], mediaBlobs: [], warnings }
  }

  // Legacy 2026-10-03 Distribution format
  if (obj.schemaVersion === 1 && Array.isArray(obj.records)) {
    const distributions: Distribution[] = []
    const mediaBlobs: LegacyImportPayload['mediaBlobs'] = []

    obj.records.forEach((item, index) => {
      if (!item || typeof item !== 'object') return
      const rec = item as Record<string, unknown>
      if (typeof rec.id !== 'string' || typeof rec.title !== 'string' || typeof rec.body !== 'string' || !Array.isArray(rec.targets)) {
        warnings.push(`跳过第 ${index + 1} 条无效分发记录`)
        return
      }
      const targets: DistributionTarget[] = []
      for (const rawTarget of rec.targets) {
        if (!rawTarget || typeof rawTarget !== 'object') continue
        const t = rawTarget as Record<string, unknown>
        const entry = t.entry as Record<string, unknown> | undefined
        if (!entry || typeof entry.id !== 'string' || typeof entry.displayName !== 'string' || typeof entry.destinationUrl !== 'string') continue
        if (!isSafeHttpUrl(entry.destinationUrl)) continue

        const publishedAt = typeof t.publishedAt === 'string' && Number.isFinite(Date.parse(t.publishedAt)) ? t.publishedAt : undefined
        const publishedUrl = typeof t.publishedUrl === 'string' && validatePublishedUrl(t.publishedUrl) ? t.publishedUrl : undefined
        const title = typeof t.title === 'string' ? t.title : rec.title
        const body = typeof t.body === 'string' ? t.body : rec.body
        targets.push({
          accountId: entry.id,
          accountSnapshot: {
            displayName: entry.displayName,
            ...(typeof entry.platformPresetId === 'string' ? { platformPresetId: entry.platformPresetId } : {}),
            destinationUrl: entry.destinationUrl,
            browserTarget: ['default', 'chrome', 'edge'].includes(String(entry.browserTarget))
              ? (entry.browserTarget as BrowserTarget)
              : 'default',
            ...(typeof entry.profileDirectoryName === 'string' && isSafeProfileDirectory(entry.profileDirectoryName)
              ? { profileDirectoryName: entry.profileDirectoryName }
              : {}),
          },
          title,
          body,
          tags: [],
          status: publishedAt ? 'published' : 'pending',
          ...(publishedAt ? { publishedAt } : {}),
          ...(publishedUrl ? { publishedUrl } : {}),
          customized: title !== rec.title || body !== rec.body,
        })
      }

      if (targets.length === 0) {
        warnings.push(`分发「${rec.title}」没有有效平台目标，已跳过`)
        return
      }

      if (typeof rec.cover === 'string') {
        const parsedCover = parseDataUrlImage(rec.cover)
        if (parsedCover) {
          mediaBlobs.push({
            distributionId: rec.id,
            bufferBase64: parsedCover.bufferBase64,
            mimeType: parsedCover.mimeType,
          })
        }
      }

      distributions.push({
        id: rec.id,
        title: rec.title,
        body: rec.body,
        tags: [],
        targets,
        createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : now,
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : now,
        archived: Boolean(rec.archived),
      })
    })

    return { kind: 'distributions', accounts: [], distributions, mediaBlobs, warnings }
  }

  throw new Error('未能识别的旧版 CreatorDock 数据格式。请确认导入的是平台配置 JSON 或分发备份 JSON。')
}
