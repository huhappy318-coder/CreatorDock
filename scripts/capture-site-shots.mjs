import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { _electron as electron } from '@playwright/test'

const ROOT = path.resolve(process.cwd())
const SHOTS_DIR = path.join(ROOT, 'site', 'public', 'screenshots')
const ENTRY_MAIN = path.join(ROOT, 'out', 'main', 'index.js')

fs.mkdirSync(SHOTS_DIR, { recursive: true })

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatordock-shots-'))
const dataDir = path.join(userDataDir, 'creatordock-data')
fs.mkdirSync(path.join(dataDir, 'media'), { recursive: true })

// Step 1: Launch once briefly to generate a crisp cover image using Cover Studio Canvas
// OR pre-seed distributions & AI config cleanly so zero toasts ever appear!
const now = new Date().toISOString()

const demoConfig = {
  schemaVersion: 3,
  accounts: [
    {
      id: 'account-xiaohongshu',
      displayName: '小红书',
      destinationUrl: 'https://creator.xiaohongshu.com/',
      browserTarget: 'chrome',
      profileDirectoryName: 'Default',
      platformPresetId: 'xiaohongshu',
      order: 0,
      createdAt: now,
    },
    {
      id: 'account-wechat-official-accounts',
      displayName: '微信公众号 · 主号',
      destinationUrl: 'https://mp.weixin.qq.com/',
      browserTarget: 'chrome',
      profileDirectoryName: 'Profile 2',
      platformPresetId: 'wechat-official-accounts',
      order: 1,
      createdAt: now,
    },
    {
      id: 'account-bilibili',
      displayName: '哔哩哔哩',
      destinationUrl: 'https://member.bilibili.com/platform/upload/video/frame',
      browserTarget: 'edge',
      profileDirectoryName: 'Default',
      platformPresetId: 'bilibili',
      order: 2,
      createdAt: now,
    },
    {
      id: 'account-zhihu',
      displayName: '知乎专栏',
      destinationUrl: 'https://www.zhihu.com/creator',
      browserTarget: 'default',
      platformPresetId: 'zhihu',
      order: 3,
      createdAt: now,
    },
    {
      id: 'account-x-twitter',
      displayName: 'X / Twitter',
      destinationUrl: 'https://x.com/compose/post',
      browserTarget: 'default',
      platformPresetId: 'x-twitter',
      order: 4,
      createdAt: now,
    },
  ],
  theme: 'light',
  language: 'zh-CN',
  companionEdge: 'right',
  autoCopyOnLaunch: false,
  launchOnStartup: false,
  autoNextAfterPublish: true,
}

const demoAiConfig = {
  schemaVersion: 1,
  models: [
    {
      id: 'model-deepseek-demo',
      name: 'DeepSeek V3 (deepseek-chat)',
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      temperature: 0.7,
      maxTokens: 4096,
      streaming: true,
      enabled: true,
    },
  ],
  covers: [],
  styles: [],
  humanization: {
    enabled: true,
    rules: '保持克制与真实细节，不用套话与客服腔。',
    forbiddenWords: ['值得注意的是', '总而言之'],
  },
  skills: [],
}

const makeTargets = (title, body, tags) => [
  {
    accountId: 'account-xiaohongshu',
    accountSnapshot: {
      displayName: '小红书',
      platformPresetId: 'xiaohongshu',
      destinationUrl: 'https://creator.xiaohongshu.com/',
      browserTarget: 'chrome',
      profileDirectoryName: 'Default',
    },
    title: '告别网页端 5MB 限制：我用本地桌面端管多平台分发',
    body,
    tags,
    status: 'published',
    publishedAt: now,
    publishedUrl: 'https://www.xiaohongshu.com/explore/demo1',
    customized: true,
  },
  {
    accountId: 'account-bilibili',
    accountSnapshot: {
      displayName: '哔哩哔哩',
      platformPresetId: 'bilibili',
      destinationUrl: 'https://member.bilibili.com/platform/upload/video/frame',
      browserTarget: 'edge',
      profileDirectoryName: 'Default',
    },
    title,
    body,
    tags,
    status: 'published',
    publishedAt: now,
    customized: false,
  },
  {
    accountId: 'account-wechat-official-accounts',
    accountSnapshot: {
      displayName: '微信公众号 · 主号',
      platformPresetId: 'wechat-official-accounts',
      destinationUrl: 'https://mp.weixin.qq.com/',
      browserTarget: 'chrome',
      profileDirectoryName: 'Profile 2',
    },
    title,
    body,
    tags,
    status: 'pending',
    note: '粘贴富文本后记得顺手把封面拖进头图，文末加往期合集卡片',
    customized: false,
  },
  {
    accountId: 'account-zhihu',
    accountSnapshot: {
      displayName: '知乎专栏',
      platformPresetId: 'zhihu',
      destinationUrl: 'https://www.zhihu.com/creator',
      browserTarget: 'default',
    },
    title,
    body,
    tags,
    status: 'pending',
    customized: false,
  },
]

const title1 = '为什么我把多平台发布迁到了本地桌面端'
const body1 = [
  '# 写一次母稿，剩下的交给顺手的工具',
  '',
  '过去每次发新内容，都要在 5 个浏览器标签页之间反复切换：公众号要富文本排版，小红书要纯文本分段，两个微信账号还得来回扫码退出。',
  '',
  '- **置顶悬浮伴侣**：按 Cmd+Shift+D 缩窄到屏幕右侧，1 键复制标题、纯文本、富文本 HTML 与封面图',
  '- **浏览器配置隔离**：不同账号直接拉起指定的 Chrome / Edge Profile，再也不用反复登录',
  '- **全本地原子存储**：文稿与封面图全存在本机目录，支持一键导出完整 ZIP 备份',
].join('\n')

const demoDistributions = [
  {
    id: 'demo-dist-1',
    title: title1,
    body: body1,
    tags: ['效率工具', '创作者工作流', '桌面应用'],
    targets: makeTargets(title1, body1, ['效率工具', '创作者工作流', '桌面应用']),
    createdAt: new Date(Date.now() - 3600_000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 60_000 * 12).toISOString(),
  },
  {
    id: 'demo-dist-2',
    title: '2026 个人创作者本地工具栈拆解',
    body: '从选题收集、母稿撰写、封面排版到多平台发布追踪的极简闭环。',
    tags: ['独立开发', '工具栈'],
    targets: makeTargets('2026 个人创作者本地工具栈拆解', '正文草稿', ['独立开发']).map((t) => ({
      ...t,
      status: 'pending',
      publishedAt: undefined,
      publishedUrl: undefined,
    })),
    createdAt: new Date(Date.now() - 86400_000).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000).toISOString(),
  },
  {
    id: 'demo-dist-3',
    title: '用悬浮伴侣把每周发稿时间压缩到 10 分钟',
    body: '固定动作流程化之后，多平台分发不再打断创作节奏。',
    tags: ['时间管理'],
    targets: makeTargets('用悬浮伴侣把每周发稿时间压缩到 10 分钟', '正文', ['时间管理']).map((t) => ({
      ...t,
      status: 'published',
      publishedAt: now,
    })),
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
]

fs.writeFileSync(path.join(dataDir, 'config.json'), JSON.stringify(demoConfig, null, 2))
fs.writeFileSync(path.join(dataDir, 'ai-config.json'), JSON.stringify(demoAiConfig, null, 2))
fs.writeFileSync(path.join(dataDir, 'distributions.json'), JSON.stringify(demoDistributions, null, 2))

const app = await electron.launch({
  args: [ENTRY_MAIN, `--user-data-dir=${userDataDir}`],
})

try {
  const win = await app.firstWindow()
  await win.waitForLoadState('domcontentloaded')
  await win.waitForSelector('[data-testid="nav-dispatch"]', { timeout: 15_000 })

  // Resize cleanly to 1280x800
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setSize(1280, 800)
    w.center()
  })

  // Generate a crisp offline editorial cover using Cover Studio canvas via DOM (no toast!)
  await win.getByTestId('nav-cover').click()
  await win.waitForSelector('[data-testid="cover-canvas"]')
  await win.getByTestId('cover-title-input').fill('本地桌面端\n多平台分发')
  await win.waitForTimeout(180)
  await win.screenshot({ path: path.join(SHOTS_DIR, 'cover-studio.png') })

  // Save that canvas cover directly to demo-dist-1 via IPC so Dispatch shows a real cover with ZERO toast!
  await win.evaluate(async () => {
    const canvas = document.querySelector('[data-testid="cover-canvas"]')
    const dataUrl = canvas.toDataURL('image/png')
    const mediaRes = await window.creatorDock.saveMediaDataUrl(dataUrl)
    const listRes = await window.creatorDock.listDistributions()
    const first = listRes.records[0]
    await window.creatorDock.saveDistribution({ ...first, coverMediaId: mediaRes.mediaId })
  })

  // Reload cleanly so zero toasts exist and fresh data loads
  await win.reload()
  await win.waitForSelector('[data-testid="status-tab-progress"]', { timeout: 15_000 })

  // 1. Hero Dispatch screenshot
  await win.getByTestId('status-tab-progress').click()
  await win.waitForSelector('[data-testid="btn-copy-cover"]')
  await win.waitForTimeout(250)
  await win.screenshot({ path: path.join(SHOTS_DIR, 'hero-dispatch.png') })

  // 2. Platforms screenshot
  await win.getByTestId('nav-platforms').click()
  await win.waitForSelector('[data-testid="btn-add-account"]')
  await win.waitForTimeout(200)
  await win.screenshot({ path: path.join(SHOTS_DIR, 'platforms.png') })

  // 3. Dark Settings screenshot
  await win.getByTestId('nav-settings').click()
  await win.getByTestId('theme-btn-dark').click()
  await win.waitForTimeout(200)
  await win.screenshot({ path: path.join(SHOTS_DIR, 'settings-dark.png') })
  await win.getByTestId('theme-btn-light').click()
  await win.waitForTimeout(150)

  // 4. Companion Mode screenshot (380x740)
  await win.getByTestId('nav-dispatch').click()
  await win.getByTestId('status-tab-progress').click()
  await win.getByTestId('btn-toggle-companion').click()
  await win.waitForSelector('[data-testid="companion-view"]')
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setSize(380, 740)
  })
  await win.waitForTimeout(300)
  await win.screenshot({ path: path.join(SHOTS_DIR, 'companion.png') })

  console.log('Captured 5 clean marketing screenshots to', SHOTS_DIR)
} finally {
  await app.close().catch(() => {})
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
