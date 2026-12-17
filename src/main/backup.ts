import crypto from 'node:crypto'
import fs from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { createDefaultAiConfig } from '@shared/aiPrompt'
import { createDefaultConfig } from '@shared/catalog'
import type { AiConfig, AppConfig, BackupImportResult, Distribution } from '@shared/types'
import { isSafeMediaId, isValidAppConfig, isValidDistributionList, parseLegacyJsonImport } from '@shared/validation'
import type { StorageManager } from './storage'

const CONFIG_FILE = 'config.json'
const DISTRIBUTIONS_FILE = 'distributions.json'
const AI_CONFIG_FILE = 'ai-config.json'

interface BackupManifest {
  app: 'CreatorDock'
  schemaVersion: 3
  exportedAt: string
  includesSecrets: false
}

export function exportBackupZip(storage: StorageManager, targetFilePath: string): void {
  const config = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
  const distributions = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
  const aiConfig = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data

  const sanitizedAiConfig: AiConfig = {
    ...aiConfig,
    models: aiConfig.models.map(({ hasApiKey: _h, apiKeyPreview: _p, ...rest }) => rest),
    covers: aiConfig.covers.map(({ hasApiKey: _h, apiKeyPreview: _p, ...rest }) => rest),
  }

  const manifest: BackupManifest = {
    app: 'CreatorDock',
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    includesSecrets: false,
  }

  const files: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'config.json': strToU8(JSON.stringify(config, null, 2)),
    'distributions.json': strToU8(JSON.stringify(distributions, null, 2)),
    'ai-config.json': strToU8(JSON.stringify(sanitizedAiConfig, null, 2)),
  }

  for (const mediaId of storage.listMediaIds()) {
    const mediaPath = storage.readMediaPath(mediaId)
    if (mediaPath) {
      files[`media/${mediaId}`] = new Uint8Array(fs.readFileSync(mediaPath))
    }
  }

  const zipped = zipSync(files, { level: 6 })
  const tempPath = `${targetFilePath}.tmp.${process.pid}`
  fs.writeFileSync(tempPath, Buffer.from(zipped))
  fs.renameSync(tempPath, targetFilePath)
}

export function importBackupZip(storage: StorageManager, filePath: string): BackupImportResult {
  const rawBytes = new Uint8Array(fs.readFileSync(filePath))
  const entries = unzipSync(rawBytes)

  // Validate against path traversal
  for (const name of Object.keys(entries)) {
    if (name.includes('..') || name.startsWith('/')) {
      throw new Error('备份包内包含不安全路径，已中止导入。')
    }
  }

  const manifestRaw = entries['manifest.json']
  if (!manifestRaw) {
    throw new Error('备份包缺少 manifest.json，无法确认格式。')
  }
  const manifest = JSON.parse(strFromU8(manifestRaw)) as Partial<BackupManifest>
  if (manifest.app !== 'CreatorDock') {
    throw new Error('这不是有效的 CreatorDock 备份文件。')
  }

  const warnings: string[] = []
  let accountsAdded = 0
  let accountsUpdated = 0
  let distributionsAdded = 0
  let distributionsUpdated = 0
  let mediaImported = 0

  // 1. Media
  for (const [entryName, bytes] of Object.entries(entries)) {
    if (!entryName.startsWith('media/')) continue
    const mediaId = entryName.slice('media/'.length)
    if (!isSafeMediaId(mediaId)) {
      warnings.push(`跳过无效媒体文件名：${mediaId}`)
      continue
    }
    if (!storage.readMediaPath(mediaId)) {
      storage.saveMediaWithId(mediaId, Buffer.from(bytes))
      mediaImported += 1
    }
  }

  // 2. Accounts config merge
  if (entries['config.json']) {
    const importedConfig: unknown = JSON.parse(strFromU8(entries['config.json']))
    if (isValidAppConfig(importedConfig)) {
      const current = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
      const existingById = new Map(current.accounts.map((a) => [a.id, a]))
      for (const acc of importedConfig.accounts) {
        if (existingById.has(acc.id)) {
          existingById.set(acc.id, acc)
          accountsUpdated += 1
        } else {
          existingById.set(acc.id, acc)
          accountsAdded += 1
        }
      }
      const mergedAccounts = Array.from(existingById.values()).map((acc, idx) => ({ ...acc, order: idx }))
      storage.writeAtomicJson(CONFIG_FILE, { ...current, accounts: mergedAccounts })
    } else {
      warnings.push('备份中的 config.json 格式无效，已跳过账号合并。')
    }
  }

  // 3. Distributions merge
  if (entries['distributions.json']) {
    const importedDists: unknown = JSON.parse(strFromU8(entries['distributions.json']))
    if (isValidDistributionList(importedDists)) {
      const current = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
      const byId = new Map(current.map((d) => [d.id, d]))
      for (const dist of importedDists) {
        const existing = byId.get(dist.id)
        if (!existing) {
          byId.set(dist.id, dist)
          distributionsAdded += 1
        } else if (JSON.stringify(existing) !== JSON.stringify(dist)) {
          const existingTime = Date.parse(existing.updatedAt) || 0
          const importedTime = Date.parse(dist.updatedAt) || 0
          if (importedTime >= existingTime) {
            byId.set(dist.id, dist)
            distributionsUpdated += 1
          } else {
            const copyId = `${dist.id}-import-${crypto.randomUUID().slice(0, 6)}`
            byId.set(copyId, { ...dist, id: copyId, title: `${dist.title}（导入副本）` })
            distributionsAdded += 1
          }
        }
      }
      storage.writeAtomicJson(DISTRIBUTIONS_FILE, Array.from(byId.values()))
    } else {
      warnings.push('备份中的 distributions.json 格式无效，已跳过分发记录。')
    }
  }

  // 4. AI styles & skills merge (never wipes local models/keys)
  if (entries['ai-config.json']) {
    try {
      const importedAi = JSON.parse(strFromU8(entries['ai-config.json'])) as Partial<AiConfig>
      const currentAi = storage.readJsonSafe<AiConfig>(AI_CONFIG_FILE, () => createDefaultAiConfig()).data
      const styleMap = new Map(currentAi.styles.map((s) => [s.id, s]))
      for (const s of importedAi.styles ?? []) {
        if (!styleMap.has(s.id)) styleMap.set(s.id, s)
      }
      const skillMap = new Map(currentAi.skills.map((s) => [s.id, s]))
      for (const s of importedAi.skills ?? []) {
        if (!skillMap.has(s.id)) skillMap.set(s.id, s)
      }
      const modelMap = new Map(currentAi.models.map((m) => [m.id, m]))
      for (const m of importedAi.models ?? []) {
        if (!modelMap.has(m.id)) modelMap.set(m.id, m)
      }
      storage.writeAtomicJson(AI_CONFIG_FILE, {
        ...currentAi,
        styles: Array.from(styleMap.values()),
        skills: Array.from(skillMap.values()),
        models: Array.from(modelMap.values()),
      })
    } catch {
      warnings.push('AI 配置合并失败，已保留本地配置。')
    }
  }

  return {
    accountsAdded,
    accountsUpdated,
    distributionsAdded,
    distributionsUpdated,
    mediaImported,
    warnings,
  }
}

export function importLegacyJsonString(storage: StorageManager, rawJson: string): BackupImportResult {
  const payload = parseLegacyJsonImport(rawJson)
  let accountsAdded = 0
  let accountsUpdated = 0
  let distributionsAdded = 0
  let distributionsUpdated = 0
  let mediaImported = 0

  if (payload.kind === 'config') {
    const current = storage.readJsonSafe<AppConfig>(CONFIG_FILE, () => createDefaultConfig(), isValidAppConfig).data
    const map = new Map(current.accounts.map((a) => [a.id, a]))
    for (const acc of payload.accounts) {
      if (map.has(acc.id)) {
        map.set(acc.id, acc)
        accountsUpdated += 1
      } else {
        map.set(acc.id, acc)
        accountsAdded += 1
      }
    }
    const accounts = Array.from(map.values()).map((a, order) => ({ ...a, order }))
    storage.writeAtomicJson(CONFIG_FILE, { ...current, accounts })
    return {
      accountsAdded,
      accountsUpdated,
      distributionsAdded: 0,
      distributionsUpdated: 0,
      mediaImported: 0,
      legacyFormat: 'CreatorDock v1 平台配置',
      warnings: payload.warnings,
    }
  }

  // Legacy distributions
  const mediaByDistId = new Map<string, string>()
  for (const blob of payload.mediaBlobs) {
    try {
      const buf = Buffer.from(blob.bufferBase64, 'base64')
      const mediaId = storage.saveMedia(buf, blob.mimeType)
      mediaByDistId.set(blob.distributionId, mediaId)
      mediaImported += 1
    } catch {
      payload.warnings.push(`分发 ${blob.distributionId} 的封面无法解析，已跳过封面`)
    }
  }

  const currentDists = storage.readJsonSafe<Distribution[]>(DISTRIBUTIONS_FILE, () => [], isValidDistributionList).data
  const distMap = new Map(currentDists.map((d) => [d.id, d]))
  for (const dist of payload.distributions) {
    const mediaId = mediaByDistId.get(dist.id)
    const nextDist: Distribution = mediaId ? { ...dist, coverMediaId: mediaId } : dist
    if (distMap.has(dist.id)) {
      distMap.set(dist.id, nextDist)
      distributionsUpdated += 1
    } else {
      distMap.set(dist.id, nextDist)
      distributionsAdded += 1
    }
  }
  storage.writeAtomicJson(DISTRIBUTIONS_FILE, Array.from(distMap.values()))

  return {
    accountsAdded: 0,
    accountsUpdated: 0,
    distributionsAdded,
    distributionsUpdated,
    mediaImported,
    legacyFormat: 'CreatorDock 2026-10-03 分发备份',
    warnings: payload.warnings,
  }
}
