import { useMemo, useState } from 'react'
import {
  Archive,
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FolderLock,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Monitor,
  PanelRightClose,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { platformPresets, type PlatformCategory } from '@shared/catalog'

type Lang = 'zh' | 'en'

const REPO_URL = 'https://github.com/huhappy318-coder/CreatorDock'
const RELEASES_URL = 'https://github.com/huhappy318-coder/CreatorDock/releases/latest'

const L = (lang: Lang, zh: string, en: string) => (lang === 'en' ? en : zh)

export function App() {
  const [lang, setLang] = useState<Lang>('zh')
  const [studioTab, setStudioTab] = useState<'cover' | 'ai'>('cover')
  const [platformCategory, setPlatformCategory] = useState<'all' | PlatformCategory>('all')
  const [openFaq, setOpenFaq] = useState<number>(0)
  const [copiedCmd, setCopiedCmd] = useState(false)

  const filteredPlatforms = useMemo(() => {
    if (platformCategory === 'all') return platformPresets
    return platformPresets.filter((p) => p.category === platformCategory)
  }, [platformCategory])

  const faqs = useMemo(
    () => [
      {
        q: L(lang, 'CreatorDock 会自动替我登录并自动发布吗？', 'Does CreatorDock store passwords or auto-post for me?'),
        a: L(
          lang,
          '不会。CreatorDock 坚持不保存任何平台的账号密码、Cookie 或登录会话，也不绕过各平台的安全校验。它帮你整理母稿与封面、用各自隔离的浏览器配置文件打开官方后台，并提供置顶悬浮伴侣 1 键复制标题、富文本、纯文本与封面图，最后由你本人确认发布并记录链接。',
          'No. CreatorDock never stores platform credentials, cookies, or tokens. It organizes your drafts and covers locally, opens each creator studio in its isolated Chromium profile, and gives you a floating companion for 1-click copying and progress tracking while you publish directly.',
        ),
      },
      {
        q: L(lang, '必须配置 AI 模型和 API Key 才能使用吗？', 'Do I need an AI API key to use CreatorDock?'),
        a: L(
          lang,
          '完全不需要。多平台分发工作台、置顶悬浮伴侣、浏览器隔离、Markdown 富文本转换、离线封面工坊与 ZIP 备份全部 100% 离线可用。AI 创作与多平台改写是可选辅助模块，如果你想用，可以在设置中填入自己的 DeepSeek、通义千问、Kimi、OpenAI、Gemini、Claude 或本地 Ollama 接口。',
          'Not at all. Dispatch tracking, the floating companion, profile isolation, rich-HTML/plain-text copy, offline Cover Studio, and ZIP backups work 100% without any API key. BYOK AI adaptation is strictly optional.',
        ),
      },
      {
        q: L(lang, '同一个平台有多个号（比如公众号主号和矩阵号）怎么处理？', 'How do I manage multiple accounts on the same platform?'),
        a: L(
          lang,
          '在「平台与账号」中，你可以为同一平台添加任意多个账号入口，并分别绑定本机已检测到的 Google Chrome、Microsoft Edge 或 Brave 的不同用户配置文件（Profile）。点「打开后台」时会自动拉起对应 Profile 的独立窗口，互不串号。',
          'Add as many account entries as you want for any platform and bind each to a specific detected Chrome, Edge, or Brave profile directory. Clicking Open launches that exact profile in its own browser window.',
        ),
      },
      {
        q: L(lang, '我的稿件和 API Key 存在哪里？换电脑怎么迁移？', 'Where is my data stored and how do I migrate?'),
        a: L(
          lang,
          '所有文稿、封面图片和账号配置均保存在本机操作系统应用数据目录，采用原子写入与 .bak 轮转备份机制，突破浏览器 5MB 限制。API Key 通过 macOS Keychain 或 Windows DPAPI 加密存储。换电脑时在设置页一键导出完整 .zip 备份（自动剥离密钥），在新电脑导入即可。',
          'Drafts, covers, and settings live on disk in your OS app-data folder with atomic writes and rotating .bak snapshots. API keys are encrypted via macOS Keychain or Windows DPAPI and excluded from ZIP backups.',
        ),
      },
      {
        q: L(lang, '我之前用过旧版 CreatorDock 网页版，数据能导过来吗？', 'Can I import data from the older web/PWA CreatorDock?'),
        a: L(
          lang,
          '可以。在设置页点击「迁移旧版 CreatorDock JSON」，直接选择旧版导出的平台配置（schemaVersion 2）或 2026-10-03 分发备份 JSON，程序会自动迁移账号列表、分发进度、已发链接，并把内嵌 base64 封面提取保存为本地图片文件。',
          'Yes. Use "Migrate Legacy JSON" in Settings to import v1/v2 platform configs or 2026-10-03 distribution exports, automatically extracting inline base64 covers to disk.',
        ),
      },
    ],
    [lang],
  )

  const buildSnippet = `git clone ${REPO_URL}.git\ncd CreatorDock\npnpm install\npnpm build:mac   # or: pnpm build:win`

  return (
    <div className="min-h-screen flex flex-col text-[var(--ink)] bg-[var(--bg-paper)]">
      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-paper)]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <img src="./favicon.png" alt="CreatorDock" className="w-8 h-8 rounded-lg shadow-xs" />
            <span className="font-semibold text-[15px] tracking-tight">CreatorDock</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--bg-paper-alt)] text-[var(--ink-muted)] border border-[var(--border)]">
              v2.1
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--ink-muted)]">
            <a href="#companion" className="hover:text-[var(--ink)] transition-colors">
              {L(lang, '悬浮伴侣', 'Companion')}
            </a>
            <a href="#features" className="hover:text-[var(--ink)] transition-colors">
              {L(lang, '多账号隔离', 'Isolation')}
            </a>
            <a href="#studio" className="hover:text-[var(--ink)] transition-colors">
              {L(lang, '封面与 AI', 'Studio')}
            </a>
            <a href="#platforms" className="hover:text-[var(--ink)] transition-colors">
              {L(lang, '支持平台', 'Platforms')}
            </a>
            <a href="#faq" className="hover:text-[var(--ink)] transition-colors">
              {L(lang, '常见问题', 'FAQ')}
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="site-lang-toggle"
              onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-paper-alt)] text-xs font-medium text-[var(--ink-muted)] transition-colors"
            >
              {lang === 'zh' ? 'EN' : '中文'}
            </button>

            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-paper-alt)] text-xs font-medium text-[var(--ink)] transition-colors"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3.5 h-3.5 text-[var(--ink-faint)]" />
            </a>

            <a
              href="#download"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>{L(lang, '免费下载', 'Download')}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="editorial-grid border-b border-[var(--border)] pt-14 pb-20 md:pt-20 md:pb-24">
          <div className="max-w-6xl mx-auto px-5">
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] text-[12px] font-medium text-[var(--ink-muted)] mb-6">
                <span className="w-2 h-2 rounded-full bg-[var(--success)]" />
                <span>
                  {L(
                    lang,
                    '开源免费 · macOS & Windows 原生桌面端 · 100% 本地隐私',
                    'Open Source · macOS & Windows Native App · 100% Local-First',
                  )}
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-[54px] font-bold tracking-tight text-[var(--ink)] leading-[1.12] mb-5">
                {L(lang, '写一次母稿，', 'Write once.')}
                <br className="hidden sm:block" />
                <span className="text-[var(--accent)]">
                  {L(lang, '从容发布到 34 个平台。', 'Publish everywhere with calm.')}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-2xl mx-auto mb-8">
                {L(
                  lang,
                  '把母稿、封面、各平台微调、Chrome/Edge 多账号隔离和置顶悬浮伴侣整合进一个干净的本地桌面工作台。不存账号密码、不被浏览器 5MB 限制卡住。',
                  'Keep your master draft, cover art, per-platform variants, isolated Chromium profiles, and an always-on-top floating companion in one quiet desktop workbench.',
                )}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
                <a
                  href="#download"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{L(lang, '下载桌面端 v2.1', 'Download v2.1')}</span>
                </a>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-paper-alt)] text-sm font-semibold text-[var(--ink)] transition-colors"
                >
                  <span>{L(lang, '浏览 GitHub 源码', 'View on GitHub')}</span>
                  <ArrowRight className="w-4 h-4 text-[var(--ink-muted)]" />
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[var(--ink-faint)]">
                <span>{L(lang, 'MIT 开源协议', 'MIT Licensed')}</span>
                <span>·</span>
                <span>{L(lang, '无需注册云账号', 'No cloud account needed')}</span>
                <span>·</span>
                <span>{L(lang, '富文本 / 纯文本 / 封面图原生直贴', 'Native text, HTML & image clipboard')}</span>
                <span>·</span>
                <span>{L(lang, '支持旧版 JSON 迁移', 'Legacy JSON migration')}</span>
              </div>
            </div>

            {/* Hero Framed App Showcase */}
            <div className="mt-14 relative max-w-5xl mx-auto">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden window-shadow">
                <div className="h-9 px-4 border-b border-[var(--border)] bg-[var(--bg-paper-alt)] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#e26d5c]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#e5b54f]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5bb368]" />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--ink-faint)]">
                    CreatorDock — {L(lang, '分发工作台', 'Dispatch Workspace')}
                  </span>
                  <span className="w-10" />
                </div>
                <img
                  src="./screenshots/hero-dispatch.png"
                  alt={L(lang, 'CreatorDock 分发工作台主界面截图', 'CreatorDock main dispatch workspace')}
                  className="w-full h-auto block"
                />
              </div>

              {/* Floating Companion Overlay Preview on Desktop */}
              <div className="hidden lg:block w-[270px] absolute -right-5 -bottom-7 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden float-shadow">
                <div className="h-7 px-3 border-b border-[var(--border)] bg-[var(--bg-paper-alt)] flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#e26d5c]" />
                    <span className="w-2 h-2 rounded-full bg-[#e5b54f]" />
                    <span className="w-2 h-2 rounded-full bg-[#5bb368]" />
                  </div>
                  <span className="text-[10px] font-medium text-[var(--ink-muted)]">
                    {L(lang, '置顶悬浮伴侣', 'Companion')}
                  </span>
                </div>
                <img
                  src="./screenshots/companion.png"
                  alt={L(lang, 'CreatorDock 置顶悬浮伴侣模式', 'CreatorDock floating companion mode')}
                  className="w-full h-auto block"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section className="py-14 border-b border-[var(--border)] bg-[var(--bg-card)]">
          <div className="max-w-6xl mx-auto px-5 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: L(lang, '整理一次母稿与封面', 'Prepare Master & Cover Once'),
                desc: L(
                  lang,
                  '用 Markdown 写下核心内容与标签，附上封面图（或用内置离线工坊直接排版出图），所有数据原子写入本机磁盘。',
                  'Draft once in Markdown, attach a cover or design one offline, and store everything atomically on disk.',
                ),
              },
              {
                num: '02',
                title: L(lang, '各自独立浏览器打开后台', 'Open Studios in Isolated Profiles'),
                desc: L(
                  lang,
                  '自动扫描本机 Chrome / Edge / Brave 配置文件。主号、矩阵号一键直达各自独立窗口，告别来回扫码登出。',
                  'Detected Chromium profiles launch separate windows per account—no more logging out and back in.',
                ),
              },
              {
                num: '03',
                title: L(lang, '悬浮伴侣 1 键复制并追踪', 'Copy & Track via Companion'),
                desc: L(
                  lang,
                  '按 Cmd/Ctrl+Shift+D 缩窄到屏幕侧边置顶。复制纯文本、公众号富文本或图片，点「标记已发布并下一个」。',
                  'Press Cmd/Ctrl+Shift+D to dock a slim helper beside your browser and copy text, HTML, or cover in one click.',
                ),
              },
            ].map((step) => (
              <div key={step.num} className="p-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-paper)]/60">
                <span className="text-xs font-mono font-semibold text-[var(--accent)]">{step.num}</span>
                <h2 className="text-base font-semibold mt-2 mb-2">{step.title}</h2>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature 1: Floating Companion Mode */}
        <section id="companion" className="py-20 border-b border-[var(--border)]">
          <div className="max-w-6xl mx-auto px-5 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">
                <PanelRightClose className="w-4 h-4" />
                <span>{L(lang, '置顶悬浮伴侣', 'Floating Companion Mode')}</span>
              </div>
              <h2 className="text-3xl font-bold tracking-tight leading-snug">
                {L(lang, '发稿不用切来切去，它就稳稳贴在浏览器旁边。', 'Stay beside your browser—never lose focus while posting.')}
              </h2>
              <p className="text-[15px] text-[var(--ink-muted)] leading-relaxed">
                {L(
                  lang,
                  '网页版工作台的最大痛点，就是要在创作页和平台后台之间反复 Alt+Tab。CreatorDock 的原生窗口管理可一键缩窄为 380px 置顶悬浮条，支持停靠左/右侧，所有高频动作触手可及。',
                  'Toggle into a 380px always-on-top rail docked to either edge of your screen. Every copy action sits right beside your active browser tab.',
                )}
              </p>

              <ul className="space-y-3 text-sm text-[var(--ink)] pt-1">
                {[
                  L(lang, '原生剪贴板直写：富文本 HTML 直贴公众号/知乎，纯文本自动去掉 Markdown 符号适配小红书/微博', 'Native clipboard: inline-styled HTML for WeChat/Zhihu, clean plain text for Xiaohongshu/X'),
                  L(lang, '原生封面图复制：点击直接写入系统图片剪贴板，在编辑器里 Cmd/Ctrl+V 即可贴图', 'Native image copy: copy cover PNG straight to system clipboard'),
                  L(lang, '单平台发布备注提醒与「标记已发布并下一个」连续推进，支持一键撤销', 'Per-platform notes and "Publish & Next" flow with instant undo'),
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-[var(--success-soft)] text-[var(--success)] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    <span className="text-[var(--ink-muted)] leading-relaxed">{line}</span>
                  </li>
                ))}
              </ul>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--ink-muted)]">
                <Keyboard className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{L(lang, '全局快捷键随时唤起：', 'Global shortcut:')}</span>
                <kbd className="font-mono font-semibold text-[var(--ink)]">Cmd+Shift+D / Ctrl+Shift+D</kbd>
              </div>
            </div>

            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-lg p-6 sm:p-8 rounded-3xl border border-[var(--border)] bg-[var(--bg-paper-alt)] flex items-center justify-center">
                {/* Subtle stylized browser backdrop */}
                <div className="hidden sm:flex flex-col w-64 h-[460px] rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]/80 p-4 mr-6 opacity-80">
                  <div className="flex items-center gap-1.5 mb-4">
                    <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
                    <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
                    <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
                    <span className="ml-2 h-4 flex-1 rounded bg-[var(--bg-paper)]" />
                  </div>
                  <div className="h-5 w-3/4 rounded bg-[var(--bg-paper-alt)] mb-3" />
                  <div className="h-28 w-full rounded-xl bg-[var(--bg-paper)] mb-4 border border-dashed border-[var(--border)] flex items-center justify-center text-[11px] text-[var(--ink-faint)]">
                    {L(lang, '平台发布后台窗口', 'Creator Studio Tab')}
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 w-full rounded bg-[var(--bg-paper-alt)]" />
                    <div className="h-3 w-5/6 rounded bg-[var(--bg-paper-alt)]" />
                    <div className="h-3 w-2/3 rounded bg-[var(--bg-paper-alt)]" />
                  </div>
                </div>

                <div className="w-[260px] rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden float-shadow shrink-0">
                  <img
                    src="./screenshots/companion.png"
                    alt={L(lang, 'CreatorDock 悬浮伴侣实机截图', 'CreatorDock companion view')}
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature 2: Multi-Account Browser Isolation */}
        <section id="features" className="py-20 border-b border-[var(--border)] bg-[var(--bg-card)]">
          <div className="max-w-6xl mx-auto px-5 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-paper)] overflow-hidden window-shadow">
                <img
                  src="./screenshots/platforms.png"
                  alt={L(lang, '多账号浏览器隔离与平台目录', 'Platform & multi-account browser isolation')}
                  className="w-full h-auto block"
                />
              </div>
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">
                <Layers className="w-4 h-4" />
                <span>{L(lang, '跨平台多账号隔离', 'Cross-Platform Profile Isolation')}</span>
              </div>
              <h2 className="text-3xl font-bold tracking-tight leading-snug">
                {L(lang, '一个平台多个号，点谁就进谁的浏览器环境。', 'Multiple accounts per platform, zero session collisions.')}
              </h2>
              <p className="text-[15px] text-[var(--ink-muted)] leading-relaxed">
                {L(
                  lang,
                  '无论在 macOS 还是 Windows，CreatorDock 都会只读扫描本机 Chrome、Edge、Brave 的 Local State，直接列出真实的配置文件名称。你可以把“主号”“科技号”“团队号”分别绑定到不同 Profile。',
                  'CreatorDock scans your local Chrome, Edge, and Brave Local State files on both macOS and Windows, letting you bind each account entry to its exact profile directory.',
                )}
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-paper)]">
                  <div className="text-xs font-semibold mb-1">{L(lang, '不碰登录凭据', 'Zero Credentials')}</div>
                  <div className="text-xs text-[var(--ink-muted)]">{L(lang, '只记录目标网址与 Profile 目录名', 'Stores only URL & profile name')}</div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-paper)]">
                  <div className="text-xs font-semibold mb-1">{L(lang, '支持托盘快速启动', 'Menu Bar / Tray')}</div>
                  <div className="text-xs text-[var(--ink-muted)]">{L(lang, '⌘K 快速跳转与系统托盘直达', '⌘K launcher & system tray menu')}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature 3: Interactive Studio Tabs (Offline Cover Studio & BYOK AI) */}
        <section id="studio" className="py-20 border-b border-[var(--border)]">
          <div className="max-w-6xl mx-auto px-5 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>{L(lang, '封面工坊与 AI 辅助', 'Cover Studio & Optional AI')}</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight">
                  {L(lang, '离线能出封面，连上自己的 Key 也能一键改写。', 'Design covers offline, or plug in your own AI keys.')}
                </h2>
              </div>

              <div className="inline-flex p-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] self-start">
                <button
                  type="button"
                  data-testid="studio-tab-cover"
                  onClick={() => setStudioTab('cover')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    studioTab === 'cover' ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{L(lang, '离线封面工坊', 'Offline Cover Studio')}</span>
                </button>
                <button
                  type="button"
                  data-testid="studio-tab-ai"
                  onClick={() => setStudioTab('ai')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    studioTab === 'ai' ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{L(lang, '自带 Key AI 适配', 'BYOK AI Studio')}</span>
                </button>
              </div>
            </div>

            {studioTab === 'cover' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden window-shadow">
                  <img
                    src="./screenshots/cover-studio.png"
                    alt={L(lang, 'CreatorDock 离线封面工坊', 'CreatorDock offline Cover Studio')}
                    className="w-full h-auto block"
                  />
                </div>
                <div className="lg:col-span-4 space-y-4">
                  <h3 className="text-xl font-bold">{L(lang, '不依赖联网，30 秒做出干净封面', 'Crisp editorial covers in seconds, zero API required')}</h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                    {L(
                      lang,
                      '内置小红书 3:4、公众号 2.35:1、B站/YouTube 16:9、抖音 9:16 与方形 1:1 比例，以及 6 套杂志感排版模板。支持直接从分发任务填入标题与摘要，拖入底图加暗罩，一键绑定或复制图片。',
                      '5 platform aspect ratios, 6 clean editorial templates, 1-click fill from any dispatch, drag-and-drop photo overlay, and direct PNG clipboard copy.',
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 rounded-2xl border border-[var(--border)] bg-[#1c1a17] overflow-hidden window-shadow">
                  <img
                    src="./screenshots/settings-dark.png"
                    alt={L(lang, 'CreatorDock 深色模式与系统钥匙串加密设置', 'CreatorDock dark mode and keychain settings')}
                    className="w-full h-auto block"
                  />
                </div>
                <div className="lg:col-span-4 space-y-4">
                  <h3 className="text-xl font-bold">{L(lang, '主进程直连无 CORS，密钥进系统钥匙串', 'Direct main-process streaming, OS keychain protection')}</h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                    {L(
                      lang,
                      '支持 DeepSeek、通义千问、Kimi、智谱、OpenAI、Gemini、Claude 与本地 Ollama。网络请求在 Electron 主进程发起，告别网页版跨域报错；API Key 由 macOS Keychain 或 Windows DPAPI 加密保管。',
                      'Connect DeepSeek, Qwen, Kimi, OpenAI, Gemini, Claude, or local Ollama with zero browser CORS issues. Keys stay encrypted in macOS Keychain / Windows DPAPI.',
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Obsidian Privacy & Architecture Band */}
        <section id="privacy" className="py-20 bg-[var(--bg-obsidian)] text-[#F2EFE9]">
          <div className="max-w-6xl mx-auto px-5 space-y-10">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E26D47] uppercase tracking-wider mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>{L(lang, '本地架构与安全边界', 'Local-First Engineering')}</span>
              </div>
              <h2 className="text-3xl font-bold tracking-tight">
                {L(lang, '真正的桌面应用底气，来自不妥协的本地存储。', 'Built like real desktop software, not a wrapped webpage.')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  icon: HardDrive,
                  title: L(lang, '3.2 MB 轻量核心包', '3.2 MB Core Bundle'),
                  desc: L(
                    lang,
                    'Tree-shaking 与依赖剥离优化后，应用核心仅 3.2 MB，启动迅速，所有封面与文稿脱离浏览器 5MB 限制。',
                    'Lean production packaging with local disk media storage via custom cd-media:// protocol.',
                  ),
                },
                {
                  icon: FolderLock,
                  title: L(lang, '操作系统级钥匙串', 'OS Keychain & DPAPI'),
                  desc: L(
                    lang,
                    '采用 Electron safeStorage 加密保存 AI 密钥，导出 ZIP 备份时自动过滤所有敏感凭据。',
                    'Secrets encrypted via macOS Keychain or Windows DPAPI and stripped automatically on export.',
                  ),
                },
                {
                  icon: ShieldCheck,
                  title: L(lang, '原子写入 + .bak 护盾', 'Atomic Writes & Backups'),
                  desc: L(
                    lang,
                    '每次保存先写临时文件再原子重命名，带 60 秒节流的三代 .bak 快照，遇损坏自动隔离并回滚。',
                    'Atomic file replacement with throttled 3-generation .bak snapshots and automatic corruption recovery.',
                  ),
                },
                {
                  icon: Archive,
                  title: L(lang, '完整 ZIP & 旧版迁移', 'ZIP Backup & Legacy Import'),
                  desc: L(
                    lang,
                    '一键打包账号、分发记录、封面与写作风格为 .zip，并原生兼容导入旧版 CreatorDock JSON。',
                    'One-click portable .zip backup including covers, plus seamless migration from older JSON exports.',
                  ),
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="p-5 rounded-2xl border border-[var(--border-dark)] bg-[var(--bg-obsidian-card)] space-y-2.5"
                  >
                    <Icon className="w-5 h-5 text-[#E26D47]" />
                    <h3 className="text-sm font-semibold text-[#F5F3EE]">{item.title}</h3>
                    <p className="text-xs text-[#A8A29E] leading-relaxed">{item.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 34+ Platforms Wall */}
        <section id="platforms" className="py-20 border-b border-[var(--border)] bg-[var(--bg-card)]">
          <div className="max-w-6xl mx-auto px-5 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">
                  {L(lang, `内置 ${platformPresets.length} 个主流创作平台`, `${platformPresets.length} Built-In Creator Platforms`)}
                </h2>
                <p className="text-sm text-[var(--ink-muted)] mt-1.5">
                  {L(
                    lang,
                    '涵盖图文、视频、技术博客与海外社区，并支持添加任意自定义 HTTP(S) 发布后台。',
                    'Covers Chinese & global text, video, and newsletter platforms, plus any custom HTTP(S) endpoint.',
                  )}
                </p>
              </div>

              <div className="inline-flex p-1 rounded-xl border border-[var(--border)] bg-[var(--bg-paper)] self-start text-xs font-medium">
                {(
                  [
                    ['all', L(lang, `全部 (${platformPresets.length})`, `All (${platformPresets.length})`)],
                    ['china', L(lang, '国内平台', 'China')],
                    ['global', L(lang, '海外平台', 'Global')],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`platform-filter-${id}`}
                    onClick={() => setPlatformCategory(id)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      platformCategory === id ? 'bg-[var(--bg-card)] text-[var(--ink)] shadow-xs font-semibold' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredPlatforms.map((preset) => (
                <div
                  key={preset.id}
                  data-testid={`platform-item-${preset.id}`}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-paper)]/55 hover:bg-[var(--bg-paper)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={`./${preset.iconSrc}`}
                      alt={lang === 'en' ? preset.name : preset.nameZh}
                      width={24}
                      height={24}
                      className="w-6 h-6 rounded-md object-cover shrink-0 bg-[var(--bg-card)]"
                    />
                    <span className="text-xs font-medium truncate">
                      {lang === 'en' ? preset.name : preset.nameZh}
                    </span>
                  </div>
                  {preset.limits.recommendedCoverRatio && (
                    <span className="text-[10px] font-mono text-[var(--ink-faint)] shrink-0">
                      {preset.limits.recommendedCoverRatio}
                    </span>
                  )}
                </div>
              ))}

              <div className="flex items-center gap-2.5 p-3 rounded-xl border border-dashed border-[var(--border)] text-[var(--ink-muted)]">
                <Globe className="w-5 h-5 shrink-0 text-[var(--accent)]" />
                <span className="text-xs font-medium">{L(lang, '自定义 HTTP(S) 链接', 'Custom HTTP(S) URL')}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Download Section */}
        <section id="download" className="py-20 border-b border-[var(--border)]">
          <div className="max-w-5xl mx-auto px-5 space-y-8">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-3xl font-bold tracking-tight">
                {L(lang, '立即在 macOS 或 Windows 上使用', 'Get CreatorDock for Desktop')}
              </h2>
              <p className="text-sm text-[var(--ink-muted)] mt-2">
                {L(
                  lang,
                  '免费开源，下载安装包即可使用；也可拉取源码自行编译打包。',
                  'Free & open-source installers via GitHub Releases, or build from source in minutes.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* macOS Card */}
              <div className="p-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-base font-bold">
                      <Monitor className="w-4 h-4 text-[var(--accent)]" />
                      <span>macOS</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-paper)] text-[var(--ink-muted)]">
                      Apple Silicon (arm64) & Intel (x64)
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {L(
                      lang,
                      '原生 .dmg 安装镜像，支持隐藏式红绿灯标题栏、macOS Keychain 密钥加密与菜单栏快捷启动。首次打开未公证包时如遇提示，右键点击图标选择「打开」即可。',
                      'Native .dmg installer with hiddenInset titlebar, Keychain encryption, and Menu Bar quick launcher.',
                    )}
                  </p>
                </div>

                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{L(lang, '前往 Releases 下载 macOS .dmg', 'Download macOS .dmg')}</span>
                </a>
              </div>

              {/* Windows Card */}
              <div className="p-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-base font-bold">
                      <Monitor className="w-4 h-4 text-[var(--accent)]" />
                      <span>Windows 10 / 11</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-paper)] text-[var(--ink-muted)]">
                      x64 NSIS (.exe)
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {L(
                      lang,
                      '标准 NSIS 安装向导（支持自定义安装路径与桌面快捷方式），适配 Windows titleBarOverlay、DPAPI 凭据加密、系统托盘与开机自启动。',
                      'NSIS installer with titleBarOverlay controls, DPAPI encryption, system tray, and optional startup launch.',
                    )}
                  </p>
                </div>

                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[var(--border)] bg-[var(--bg-paper)] hover:bg-[var(--bg-paper-alt)] text-[var(--ink)] text-xs font-semibold transition-colors"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{L(lang, '前往 Releases 下载 Windows .exe', 'Download Windows .exe')}</span>
                </a>
              </div>
            </div>

            {/* Build from Source */}
            <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                  <Terminal className="w-4 h-4 text-[var(--accent)]" />
                  <span>{L(lang, '从源码构建（Node 20+ & pnpm 9+）', 'Build from source (Node 20+ & pnpm 9+)')}</span>
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(buildSnippet)
                    setCopiedCmd(true)
                    setTimeout(() => setCopiedCmd(false), 1500)
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-paper)] text-xs font-medium"
                >
                  {copiedCmd ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCmd ? L(lang, '已复制', 'Copied') : L(lang, '复制命令', 'Copy')}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[var(--bg-obsidian)] text-[#F2EFE9] text-xs font-mono overflow-x-auto leading-relaxed">
                {buildSnippet}
              </pre>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-20 bg-[var(--bg-card)]">
          <div className="max-w-3xl mx-auto px-5 space-y-6">
            <h2 className="text-3xl font-bold tracking-tight text-center">
              {L(lang, '常见问题', 'Frequently Asked Questions')}
            </h2>

            <div className="space-y-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-paper)]/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      data-testid={`faq-btn-${idx}`}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[var(--ink-faint)] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-[13px] text-[var(--ink-muted)] leading-relaxed border-t border-[var(--border)]/60 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-paper)] py-8">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5">
            <img src="./favicon.png" alt="CreatorDock" className="w-5 h-5 rounded" />
            <span className="font-semibold text-[var(--ink)]">CreatorDock v2.1</span>
            <span>·</span>
            <span>MIT License</span>
          </div>

          <div className="flex items-center gap-5">
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--ink)]">
              GitHub
            </a>
            <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--ink)]">
              Releases
            </a>
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
              className="hover:text-[var(--ink)] font-medium"
            >
              {lang === 'zh' ? 'Switch to English' : '切换到中文'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
