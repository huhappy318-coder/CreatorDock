import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'

const SCREENSHOT_DIR = '/Users/Admin/.gemini/antigravity/brain/72933867-21c1-4030-8fd1-7ba94a397471/scratch/screenshots'

test('CreatorDock full desktop E2E workflow, companion mode, cover studio, legacy import, and persistence', async () => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatordock-e2e-'))
  const entryMain = path.resolve(process.cwd(), 'out/main/index.js')

  const launchApp = async () => {
    const app = await electron.launch({
      args: [entryMain, `--user-data-dir=${userDataDir}`],
    })
    const win = await app.firstWindow()
    await win.waitForLoadState('domcontentloaded')
    return { app, win }
  }

  const errors: string[] = []
  let session = await launchApp()
  session.win.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  session.win.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })

  try {
    const { win } = session

    // 1. Empty state visible
    await expect(win.getByTestId('empty-create-btn')).toBeVisible({ timeout: 15_000 })
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '01-dispatch-empty.png') })

    // 2. Create first distribution
    await win.getByTestId('empty-create-btn').click()
    await win.getByTestId('editor-title-input').fill('为什么我们把创作者工作台做成原生桌面端')
    await win.getByTestId('editor-body-input').fill('# 核心思考\n\n告别浏览器 5MB 限制与 CORS 报错，用 **原生桌面端** 完成多平台分发。\n\n- 悬浮伴侣 1 键复制\n- Chrome/Edge 多账号隔离')
    await win.getByTestId('editor-tags-input').fill('效率工具, 独立开发, 桌面应用')
    await win.getByTestId('editor-save-btn').click()

    // Verify it appears in 待分发
    await expect(win.getByTestId('target-title-input')).toHaveValue('为什么我们把创作者工作台做成原生桌面端')

    // 3. Customize target title and verify badge + copy actions
    await win.getByTestId('target-title-input').fill('为什么我放弃网页版，做了这款桌面分发工具？')
    await expect(win.getByTestId('customized-badge')).toBeVisible()

    await win.getByTestId('btn-copy-title').click()
    await expect(win.getByTestId('toast-item').last()).toContainText('已复制到剪贴板')

    await win.getByTestId('btn-copy-rich').click()
    await expect(win.getByTestId('toast-item').last()).toContainText('富文本')

    // 4. Create an offline cover in Cover Studio and bind it to this distribution
    await win.getByTestId('nav-cover').click()
    await expect(win.getByTestId('cover-canvas')).toBeVisible()
    await win.getByTestId('cover-title-input').fill('原生桌面端\n多平台分发')
    await win.waitForTimeout(150)
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '02-cover-studio.png') })
    await win.getByTestId('btn-apply-cover').click()
    await expect(win.getByTestId('toast-item').last()).toContainText('封面')

    // Return to Dispatch and verify cover + copy cover
    await win.getByTestId('nav-dispatch').click()
    await expect(win.getByTestId('btn-copy-cover')).toBeVisible()
    await win.getByTestId('btn-copy-cover').click()
    await expect(win.getByTestId('toast-item').last()).toContainText('封面图片已复制')

    // 5. Mark first target as published with a URL
    await win.getByTestId('published-url-input').fill('https://www.xiaohongshu.com/explore/demo123')
    await win.getByTestId('btn-mark-published').click()
    await expect(win.getByTestId('status-tab-progress')).toContainText('进行中 1')
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '03-dispatch-active.png') })

    // 6. Toggle Floating Companion Mode and verify window width shrinks
    await win.getByTestId('btn-toggle-companion').click()
    await expect(win.getByTestId('companion-view')).toBeVisible({ timeout: 10_000 })
    await win.waitForTimeout(350)
    const companionBounds = await session.app.evaluate(({ BrowserWindow }) => {
      return BrowserWindow.getAllWindows()[0].getBounds()
    })
    expect(companionBounds.width).toBeLessThanOrEqual(420)
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '04-companion-mode.png') })

    // Restore normal window
    await win.getByTestId('companion-restore').click()
    await expect(win.getByTestId('nav-dispatch')).toBeVisible({ timeout: 10_000 })
    await win.waitForTimeout(350)
    const restoredBounds = await session.app.evaluate(({ BrowserWindow }) => {
      return BrowserWindow.getAllWindows()[0].getBounds()
    })
    expect(restoredBounds.width).toBeGreaterThanOrEqual(960)

    // 7. Visit Library, AI Studio, Platforms, Settings (and test Dark Mode)
    await win.getByTestId('nav-library').click()
    await expect(win.getByText('为什么我们把创作者工作台做成原生桌面端')).toBeVisible()

    await win.getByTestId('nav-ai').click()
    await expect(win.getByText('多平台内容包')).toBeVisible()

    await win.getByTestId('nav-platforms').click()
    await expect(win.getByText('平台与多账号隔离')).toBeVisible()
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '05-platforms.png') })

    await win.getByTestId('nav-settings').click()
    await win.getByTestId('theme-btn-dark').click()
    await win.waitForTimeout(150)
    await win.screenshot({ path: path.join(SCREENSHOT_DIR, '06-settings-dark.png') })
    await win.getByTestId('theme-btn-light').click()

    // 8. Legacy JSON migration via IPC bridge
    const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    const legacyResult = await win.evaluate(async (pngB64) => {
      return window.creatorDock.importLegacyJsonString(
        JSON.stringify({
          schemaVersion: 1,
          records: [
            {
              id: 'legacy-e2e-1',
              title: '从旧版迁移过来的文章',
              body: '这是旧版正文',
              cover: `data:image/png;base64,${pngB64}`,
              createdAt: '2026-10-03T10:00:00.000Z',
              updatedAt: '2026-10-03T10:00:00.000Z',
              targets: [
                {
                  entry: {
                    id: 'account-xiaohongshu',
                    displayName: '小红书',
                    destinationUrl: 'https://creator.xiaohongshu.com/',
                    browserTarget: 'default',
                    createShortcut: false,
                    platformPresetId: 'xiaohongshu',
                  },
                  title: '从旧版迁移过来的文章',
                  body: '这是旧版正文',
                },
              ],
            },
          ],
        }),
      )
    }, tinyPng)
    expect(legacyResult.ok).toBe(true)
    expect(legacyResult.result?.distributionsAdded).toBe(1)

    await session.app.close()

    // 9. Relaunch and verify full persistence across restart
    session = await launchApp()
    const win2 = session.win
    await expect(win2.getByTestId('status-tab-progress')).toContainText('进行中 1', { timeout: 15_000 })
    await expect(win2.getByTestId('status-tab-pending')).toContainText('待分发 1')
    await expect(win2.getByTestId('queue-card-legacy-e2e-1')).toBeVisible()

    expect(errors).toEqual([])
  } finally {
    await session.app.close().catch(() => {})
    fs.rmSync(userDataDir, { recursive: true, force: true })
  }
})
