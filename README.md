# CreatorDock v2.0

**CreatorDock** 是一款面向内容创作者的跨平台桌面分发工作台（支持 **macOS** 与 **Windows**）。

写一次母稿、做一张封面，在置顶「悬浮伴侣」与多浏览器独立配置文件的配合下，顺手完成 30+ 内容平台的逐一微调、复制粘贴与发布追踪。

---

## 核心功能

- **多平台分发工作台**：在一个界面管理母稿标题、Markdown 正文、话题标签、封面与各平台独立微调版本；按「待分发 / 进行中 / 已完成」追踪发布状态，支持记录已发布链接与一键撤销。
- **置顶悬浮伴侣模式（Companion Mode）**：一键或按 `Cmd+Shift+D` / `Ctrl+Shift+D` 缩窄成 `380px` 贴边置顶悬浮窗，大按钮 1 键复制标题、纯文本、富文本排版、标签与封面图片。
- **跨平台多账号浏览器隔离**：自动扫描本机 **Google Chrome / Microsoft Edge / Brave / Arc** 及其真实 Profile 列表（读取 `Local State` 显示账号名），同平台多个账号（如主号/矩阵号）直接用各自独立浏览器窗口打开。
- **原生剪贴板直贴**：
  - **复制富文本**：把 Markdown 转换为干净的内联样式 HTML，直接粘贴进微信公众号、知乎、今日头条、掘金。
  - **复制纯文本**：自动去除 Markdown 标记保留自然换行与列表符号，适合小红书、抖音、微博、X。
  - **复制封面图**：直接写入系统原生图片剪贴板（`nativeImage`），无需每次手动保存再上传。
- **离线封面工坊 + 可选 AI 生图**：内置 5 种比例（小红书 `3:4`、公众号 `2.35:1`、B站 `16:9`、抖音 `9:16`、方形 `1:1`）和 6 套离线排版模板，无需联网或 Key 即可出图并直接绑定分发。
- **可选 AI 多平台适配（自带 Key）**：在 Electron 主进程直连 DeepSeek / 通义千问 / 智谱 / Kimi / MiniMax / OpenAI / Gemini / Claude / Ollama 本地模型（无浏览器 CORS 限制），支持流式生成、个人风格样本、去 AI 味规则与写作技能。API Key 存入 **macOS Keychain / Windows DPAPI** 系统保险库，绝不写入明文备份。
- **本地原子存储与完整备份**：所有文本与封面媒体保存在本机应用数据目录（突破浏览器 5MB `localStorage` 限制），支持 `.bak` 损坏自动回滚、完整 `.zip` 导入导出，以及 **旧版 CreatorDock JSON 数据一键迁移**。

---

## 本地开发与打包

环境要求：Node.js 20+（推荐 22/24）、pnpm 9+。

```bash
pnpm install
pnpm dev          # 启动 Electron 热更新开发模式
pnpm typecheck    # TypeScript 类型检查 (main + preload + renderer)
pnpm test         # 运行 Vitest 单元测试
pnpm build        # 构建生产包 (out/)
pnpm test:e2e     # 运行 Playwright Electron 端到端测试
pnpm build:mac    # 打包 macOS .app 与 .dmg (release/)
pnpm build:win    # 在 Windows 上打包 NSIS 安装包 (.exe)
pnpm site:dev     # 本地预览产品介绍推广网页 (http://127.0.0.1:4173)
pnpm site:build   # 构建静态推广网页到 dist-site/
```

产品介绍推广页源码位于 [site/](site/)，推送至 `main` 分支后可由 `.github/workflows/pages.yml` 自动部署到 GitHub Pages。

---

## 隐私与安全边界

- CreatorDock 不设云端账号，不上传稿件、不代理或存储任何内容平台的登录凭据与 Cookie。
- 平台发布仍由创作者在各平台官方后台手动确认完成，遵守各平台规则。
- AI 接口密钥仅保存在本机操作系统钥匙串/凭据保险库中；导出的 `.zip` 备份只包含账号入口、分发记录、封面与非敏感写作配置。

## License

MIT — 见 [LICENSE](LICENSE)。
