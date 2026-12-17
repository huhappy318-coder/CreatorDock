import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createDefaultConfig, platformPresets } from '@shared/catalog'
import { isSafeHttpUrl } from '@shared/validation'

describe('catalog integrity', () => {
  it('all platform presets have unique IDs, safe HTTPS URLs, and existing PNG icons', () => {
    const ids = new Set<string>()
    for (const preset of platformPresets) {
      expect(ids.has(preset.id)).toBe(false)
      ids.add(preset.id)
      expect(isSafeHttpUrl(preset.url)).toBe(true)
      const iconPath = path.resolve(process.cwd(), 'public', preset.iconSrc)
      expect(fs.existsSync(iconPath), `Missing icon for ${preset.id}: ${iconPath}`).toBe(true)
    }
    expect(platformPresets.length).toBeGreaterThanOrEqual(34)
  })

  it('creates a clean default starter config with unique account IDs', () => {
    const cfg = createDefaultConfig('2026-12-17T00:00:00.000Z')
    expect(cfg.schemaVersion).toBe(3)
    expect(cfg.accounts.length).toBe(5)
    const ids = new Set(cfg.accounts.map((a) => a.id))
    expect(ids.size).toBe(cfg.accounts.length)
  })
})
