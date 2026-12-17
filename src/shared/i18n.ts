import type { BrowserTarget, DetectedBrowser, Language } from './types'

const dict = {
  'zh-CN': {
    navDispatch: '分发工作台',
    navLibrary: '内容库',
    navAi: 'AI 创作',
    navCover: '封面工坊',
    navPlatforms: '平台与账号',
    navSettings: '设置',
    companionMode: '悬浮伴侣',
    restoreWindow: '还原窗口',
    newContent: '新建内容',
    searchPlaceholder: '搜索标题、正文或平台…',
    tabPending: '待分发',
    tabProgress: '进行中',
    tabComplete: '已完成',
    emptyDispatchTitle: '准备开始你的第一次多平台分发',
    emptyDispatchDesc: '在这里维护一份母稿、封面与目标平台，然后打开各平台后台，用 1 键复制和悬浮伴侣逐一发布。',
    createFirstDispatch: '创建第一份分发内容',
    openBackend: '打开发布后台',
    copyTitle: '复制标题',
    copyPlain: '复制纯文本',
    copyRich: '复制富文本',
    copyTags: '复制标签',
    copyCover: '复制封面图',
    saveImage: '保存图片',
    copied: '已复制',
    markPublished: '标记已发布',
    markPublishedNext: '标记已发布并下一个',
    publishedUndo: '已发布 · 撤销',
    skipTarget: '跳过此平台',
    restoreSkipped: '恢复待发',
    publishedUrlPlaceholder: '可选：粘贴已发布的文章链接 (https://...)',
    customizedBadge: '已独立调整',
    resetToMaster: '恢复母稿',
    editMaster: '编辑母稿',
    aiAdapt: 'AI 一键适配',
    exportMarkdown: '导出 MD',
    archive: '归档',
    unarchive: '取消归档',
    delete: '删除',
    save: '保存',
    cancel: '取消',
    close: '关闭',
  },
  en: {
    navDispatch: 'Dispatch',
    navLibrary: 'Library',
    navAi: 'AI Studio',
    navCover: 'Cover Studio',
    navPlatforms: 'Platforms',
    navSettings: 'Settings',
    companionMode: 'Companion',
    restoreWindow: 'Restore',
    newContent: 'New Content',
    searchPlaceholder: 'Search title, body, or platform…',
    tabPending: 'Pending',
    tabProgress: 'In Progress',
    tabComplete: 'Completed',
    emptyDispatchTitle: 'Ready for your first multi-platform dispatch',
    emptyDispatchDesc: 'Draft once, attach a cover, open each creator studio in its isolated browser profile, and track every publish.',
    createFirstDispatch: 'Create First Dispatch',
    openBackend: 'Open Studio',
    copyTitle: 'Copy Title',
    copyPlain: 'Copy Plain Text',
    copyRich: 'Copy Rich HTML',
    copyTags: 'Copy Tags',
    copyCover: 'Copy Cover',
    saveImage: 'Save Image',
    copied: 'Copied',
    markPublished: 'Mark Published',
    markPublishedNext: 'Publish & Next',
    publishedUndo: 'Published · Undo',
    skipTarget: 'Skip',
    restoreSkipped: 'Restore',
    publishedUrlPlaceholder: 'Optional: paste published URL (https://...)',
    customizedBadge: 'Customized',
    resetToMaster: 'Reset to master',
    editMaster: 'Edit Master',
    aiAdapt: 'AI Adapt',
    exportMarkdown: 'Export MD',
    archive: 'Archive',
    unarchive: 'Restore',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
  },
} as const

export type I18nKey = keyof (typeof dict)['zh-CN']

export function t(lang: Language, key: I18nKey): string {
  return dict[lang === 'en' ? 'en' : 'zh-CN'][key]
}

export function L(lang: Language, zh: string, en: string): string {
  return lang === 'en' ? en : zh
}

const BROWSER_NAMES: Record<Exclude<BrowserTarget, 'default'>, string> = {
  chrome: 'Google Chrome',
  edge: 'Microsoft Edge',
  brave: 'Brave',
  arc: 'Arc',
}

export function formatBrowserLabel(
  browserTarget: BrowserTarget,
  profileDirectoryName: string | undefined,
  detectedBrowsers: readonly DetectedBrowser[],
  lang: Language = 'zh-CN',
): string {
  if (browserTarget === 'default') {
    return L(lang, '系统默认浏览器', 'System Default Browser')
  }
  const browser = detectedBrowsers.find((b) => b.id === browserTarget)
  const label = browser?.label ?? BROWSER_NAMES[browserTarget]
  if (!profileDirectoryName) return label

  const prof = browser?.profiles.find((p) => p.directory === profileDirectoryName)
  if (prof && prof.name && prof.name !== profileDirectoryName) {
    return `${label} · ${prof.name} (${profileDirectoryName})`
  }
  return `${label} · ${profileDirectoryName}`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** exp
  return `${value >= 10 || exp === 0 ? Math.round(value) : value.toFixed(1)} ${units[exp]}`
}
