import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Image as ImageIcon, Sparkles, Upload } from 'lucide-react'
import type { CoverRatioPreset } from '@shared/catalog'
import { useApp } from '@renderer/store/useAppStore'

type TemplateId = 'editorial' | 'vermilion' | 'obsidian' | 'mist' | 'grid' | 'photo-scrim'

const RATIOS: Record<CoverRatioPreset, { label: string; width: number; height: number }> = {
  '3:4': { label: '3:4 小红书', width: 1080, height: 1440 },
  '2.35:1': { label: '2.35:1 公众号头图', width: 1410, height: 600 },
  '16:9': { label: '16:9 B站 / YouTube', width: 1280, height: 720 },
  '9:16': { label: '9:16 抖音 / 视频号', width: 1080, height: 1920 },
  '1:1': { label: '1:1 方形封面', width: 1080, height: 1080 },
}

const TEMPLATES: Array<{ id: TemplateId; label: string; bg: string; fg: string; accent: string }> = [
  { id: 'editorial', label: '纸感杂志', bg: '#F5F2EB', fg: '#1C1917', accent: '#C8522E' },
  { id: 'vermilion', label: '朱砂撞色', bg: '#B93E20', fg: '#FFFBF7', accent: '#FFD6C4' },
  { id: 'obsidian', label: '深墨极简', bg: '#181715', fg: '#F5F3EE', accent: '#E26D47' },
  { id: 'mist', label: '青灰柔光', bg: '#E6ECE8', fg: '#16241E', accent: '#1E7F4E' },
  { id: 'grid', label: '方格笔记', bg: '#FFFDF8', fg: '#1F2937', accent: '#2563EB' },
  { id: 'photo-scrim', label: '底图暗罩', bg: '#262421', fg: '#FFFFFF', accent: '#F59E0B' },
]

export function CoverStudioView() {
  const {
    appInfo,
    distributions,
    aiConfig,
    selectedDistributionId,
    saveDistribution,
    setActiveView,
    setSelectedDistributionId,
    copyCoverMedia,
    pushToast,
  } = useApp()

  const [tab, setTab] = useState<'designer' | 'ai'>('designer')
  const [ratio, setRatio] = useState<CoverRatioPreset>('3:4')
  const [templateId, setTemplateId] = useState<TemplateId>('editorial')
  const [eyebrow, setEyebrow] = useState('CREATOR NOTE · 深度复盘')
  const [mainTitle, setMainTitle] = useState('把多平台发布做成顺手的事')
  const [subtitle, setSubtitle] = useState('一次整理母稿与封面，分平台从容发布')
  const [fontScale, setFontScale] = useState(100)
  const [align, setAlign] = useState<'left' | 'center'>('left')
  const [bgImageSrc, setBgImageSrc] = useState<string | null>(null)
  const [dimStrength, setDimStrength] = useState(48)
  const [targetDistId, setTargetDistId] = useState<string>(selectedDistributionId ?? distributions[0]?.id ?? '')

  // AI cover state
  const [aiProfileId, setAiProfileId] = useState(aiConfig.covers[0]?.id ?? '')
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiSize, setAiSize] = useState('1024x1024')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiMediaId, setAiMediaId] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const loadedImgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!targetDistId && distributions[0]?.id) {
      setTargetDistId(distributions[0].id)
    }
  }, [distributions, targetDistId])

  useEffect(() => {
    if (!bgImageSrc) {
      loadedImgRef.current = null
      drawCanvas()
      return
    }
    const img = new Image()
    img.onload = () => {
      loadedImgRef.current = img
      drawCanvas()
    }
    img.src = bgImageSrc
  }, [bgImageSrc])

  const drawCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const spec = RATIOS[ratio]
    canvas.width = spec.width
    canvas.height = spec.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0]
    const w = spec.width
    const h = spec.height

    // Background fill
    ctx.fillStyle = tpl.bg
    ctx.fillRect(0, 0, w, h)

    // Optional soft gradient / grid
    if (templateId === 'mist') {
      const grad = ctx.createRadialGradient(w * 0.8, h * 0.2, 40, w * 0.5, h * 0.5, Math.max(w, h))
      grad.addColorStop(0, '#F5FBF7')
      grad.addColorStop(1, '#DCE6E0')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    } else if (templateId === 'grid') {
      ctx.strokeStyle = 'rgba(31, 41, 55, 0.06)'
      ctx.lineWidth = 2
      const step = 64
      for (let x = 0; x < w; x += step) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
      }
    }

    // Background image if provided
    if (loadedImgRef.current) {
      const img = loadedImgRef.current
      const imgRatio = img.width / img.height
      const boxRatio = w / h
      let dw = w
      let dh = h
      let dx = 0
      let dy = 0
      if (imgRatio > boxRatio) {
        dw = h * imgRatio
        dx = (w - dw) / 2
      } else {
        dh = w / imgRatio
        dy = (h - dh) / 2
      }
      ctx.drawImage(img, dx, dy, dw, dh)
      ctx.fillStyle = `rgba(16, 15, 13, ${dimStrength / 100})`
      ctx.fillRect(0, 0, w, h)
    }

    const useLightInk = Boolean(loadedImgRef.current) && dimStrength >= 35
    const fg = useLightInk ? '#FFFFFF' : tpl.fg
    const accent = useLightInk ? '#F59E0B' : tpl.accent

    const padX = Math.round(w * 0.09)
    const padY = Math.round(h * 0.11)
    const maxTextWidth = w - padX * 2
    const scale = (fontScale / 100) * (Math.min(w, h) / 1080)

    // Editorial frame border
    if (templateId === 'editorial' && !loadedImgRef.current) {
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.12)'
      ctx.lineWidth = 3
      ctx.strokeRect(padX * 0.5, padY * 0.45, w - padX, h - padY * 0.9)
    }

    ctx.textAlign = align
    const anchorX = align === 'center' ? w / 2 : padX

    // Eyebrow
    const eyebrowSize = Math.round(30 * scale)
    ctx.font = `600 ${eyebrowSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = accent
    const eyebrowY = Math.round(h * 0.24)
    if (eyebrow.trim()) {
      ctx.fillText(eyebrow.trim(), anchorX, eyebrowY, maxTextWidth)
    }

    // Accent bar
    const barWidth = Math.round(88 * scale)
    const barX = align === 'center' ? (w - barWidth) / 2 : padX
    ctx.fillStyle = accent
    ctx.fillRect(barX, eyebrowY + Math.round(28 * scale), barWidth, Math.max(4, Math.round(6 * scale)))

    // Main Title (word-wrapped for CJK + spaces)
    const titleSize = Math.round(84 * scale)
    const lineHeight = Math.round(titleSize * 1.24)
    ctx.font = `800 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = fg
    const titleLines = wrapCanvasText(ctx, mainTitle.trim() || '未命名封面', maxTextWidth)
    let cursorY = eyebrowY + Math.round(120 * scale)
    for (const line of titleLines.slice(0, 5)) {
      ctx.fillText(line, anchorX, cursorY)
      cursorY += lineHeight
    }

    // Subtitle
    if (subtitle.trim()) {
      const subSize = Math.round(36 * scale)
      ctx.font = `500 ${subSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
      ctx.fillStyle = useLightInk ? 'rgba(255,255,255,0.82)' : fg
      ctx.globalAlpha = useLightInk ? 1 : 0.72
      const subLines = wrapCanvasText(ctx, subtitle.trim(), maxTextWidth)
      let subY = Math.max(cursorY + Math.round(34 * scale), Math.round(h * 0.76))
      for (const line of subLines.slice(0, 3)) {
        ctx.fillText(line, anchorX, subY)
        subY += Math.round(subSize * 1.4)
      }
      ctx.globalAlpha = 1
    }
  }

  useEffect(() => {
    drawCanvas()
  }, [ratio, templateId, eyebrow, mainTitle, subtitle, fontScale, align, dimStrength])

  const saveDesignerCoverToMedia = async (): Promise<string | null> => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const dataUrl = canvas.toDataURL('image/png')
    const res = await window.creatorDock.saveMediaDataUrl(dataUrl)
    if (res.error || !res.mediaId) {
      pushToast({ message: res.error ?? '保存封面失败', tone: 'error' })
      return null
    }
    return res.mediaId
  }

  const applyMediaToDistribution = async (mediaId: string) => {
    const dist = distributions.find((d) => d.id === targetDistId)
    if (!dist) {
      pushToast({ message: '请先选择要关联的分发任务', tone: 'error' })
      return
    }
    const ok = await saveDistribution({ ...dist, coverMediaId: mediaId, updatedAt: new Date().toISOString() })
    if (ok) {
      setSelectedDistributionId(dist.id)
      pushToast({ message: `已设为「${dist.title}」的封面`, tone: 'success' })
    }
  }

  const handleGenerateAiCover = async () => {
    if (!aiProfileId) {
      pushToast({ message: '请先在设置中配置生图模型 API Key', tone: 'error' })
      return
    }
    setAiLoading(true)
    const res = await window.creatorDock.generateCover(aiProfileId, aiPrompt, aiSize)
    setAiLoading(false)
    if (!res.ok || !res.mediaId) {
      pushToast({ message: res.error ?? '生成封面失败', tone: 'error' })
      return
    }
    setAiMediaId(res.mediaId)
    pushToast({ message: 'AI 封面已生成并保存到本地', tone: 'success' })
  }

  const isMac = appInfo?.platform === 'macos'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-3.5 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-4 ${isMac ? 'pt-7' : 'pt-4'}`}>
        <div className="app-no-drag">
          <h1 className="text-base font-semibold text-[var(--ink)]">封面工坊</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">内置离线排版设计器与可选 AI 生图，直接绑定到分发任务或复制进剪贴板。</p>
        </div>

        <div className="app-no-drag flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] text-xs">
          <button
            type="button"
            onClick={() => setTab('designer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
              tab === 'designer' ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>排版封面（离线可用）</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
              tab === 'ai' ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI 生成封面</span>
          </button>
        </div>
      </header>

      {tab === 'designer' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Controls */}
          <div className="w-full lg:w-[360px] shrink-0 border-r border-[var(--border)] bg-[var(--bg-surface)] overflow-y-auto p-5 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">比例尺寸</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(RATIOS) as CoverRatioPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRatio(key)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium text-left ${
                      ratio === key
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {RATIOS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">视觉版式</span>
              <div className="grid grid-cols-3 gap-1.5">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs font-medium ${
                      templateId === tpl.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 text-[var(--ink)]'
                        : 'border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: tpl.bg }}
                    />
                    <span className="truncate">{tpl.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">角标 / 栏目名</label>
              <input
                type="text"
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">主标题</label>
              <textarea
                rows={2}
                data-testid="cover-title-input"
                value={mainTitle}
                onChange={(e) => setMainTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">副标题 / 摘要</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  字号缩放 ({fontScale}%)
                </label>
                <input
                  type="range"
                  min={70}
                  max={135}
                  value={fontScale}
                  onChange={(e) => setFontScale(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">文字对齐</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--bg-subtle)] text-xs">
                  <button
                    type="button"
                    onClick={() => setAlign('left')}
                    className={`py-1 rounded-md ${align === 'left' ? 'bg-[var(--bg-surface)] shadow-xs font-medium' : ''}`}
                  >
                    左对齐
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlign('center')}
                    className={`py-1 rounded-md ${align === 'center' ? 'bg-[var(--bg-surface)] shadow-xs font-medium' : ''}`}
                  >
                    居中
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">可选底图</span>
                {bgImageSrc && (
                  <button
                    type="button"
                    onClick={() => setBgImageSrc(null)}
                    className="text-[11px] text-[var(--danger)] hover:underline"
                  >
                    清除底图
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed border-[var(--border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--ink-muted)]">
                <Upload className="w-3.5 h-3.5" />
                <span>选择本地背景图片</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setBgImageSrc(reader.result)
                    }
                    reader.readAsDataURL(file)
                  }}
                />
              </label>
              {bgImageSrc && (
                <div className="mt-2">
                  <label className="block text-[11px] text-[var(--ink-faint)] mb-1">压暗遮罩 ({dimStrength}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={dimStrength}
                    onChange={(e) => setDimStrength(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Preview & Actions */}
          <div className="flex-1 flex flex-col min-w-0 p-6">
            <div className="flex-1 min-h-0 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-4 overflow-hidden">
              <canvas
                ref={canvasRef}
                data-testid="cover-canvas"
                className="max-w-full max-h-full rounded-lg shadow-[var(--shadow-pop)] object-contain"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 flex-wrap p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <select
                  aria-label="选择目标分发"
                  value={targetDistId}
                  onChange={(e) => setTargetDistId(e.target.value)}
                  className="min-w-0 flex-1 max-w-[220px] truncate px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  {distributions.length === 0 ? (
                    <option value="">暂无分发任务</option>
                  ) : (
                    distributions
                      .filter((d) => !d.archived)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))
                  )}
                </select>
                <button
                  type="button"
                  data-testid="btn-apply-cover"
                  disabled={!targetDistId}
                  onClick={async () => {
                    const mediaId = await saveDesignerCoverToMedia()
                    if (mediaId) await applyMediaToDistribution(mediaId)
                  }}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>设为分发封面</span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const mediaId = await saveDesignerCoverToMedia()
                    if (mediaId) await copyCoverMedia(mediaId)
                  }}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>复制图片</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const mediaId = await saveDesignerCoverToMedia()
                    if (mediaId) await window.creatorDock.saveMediaToDisk(mediaId, mainTitle || 'cover')
                  }}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>导出 PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full space-y-5">
          {aiConfig.covers.length === 0 ? (
            <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-center space-y-3">
              <p className="text-sm font-semibold">尚未配置 AI 生图模型</p>
              <p className="text-xs text-[var(--ink-muted)]">你可以直接使用左侧的「排版封面（离线可用）」，或前往设置添加一个兼容 OpenAI Images 的生图模型。</p>
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
              >
                前往设置配置
              </button>
            </div>
          ) : (
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">生图模型</label>
                  <select
                    value={aiProfileId}
                    onChange={(e) => setAiProfileId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                  >
                    {aiConfig.covers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.model})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">图片尺寸</label>
                  <select
                    value={aiSize}
                    onChange={(e) => setAiSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="1024x1024">1024×1024 (1:1)</option>
                    <option value="1024x1536">1024×1536 (竖版)</option>
                    <option value="1536x1024">1536×1024 (横版)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">画面提示词</label>
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="描述画面主体、光线、构图和留白区域，建议避免在提示词中要求过多小字…"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                />
              </div>

              <button
                type="button"
                disabled={aiLoading || !aiPrompt.trim()}
                onClick={() => void handleGenerateAiCover()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiLoading ? '生成中…' : '生成封面'}</span>
              </button>

              {aiMediaId && (
                <div className="pt-4 border-t border-[var(--border)] space-y-3">
                  <img
                    src={`cd-media://${aiMediaId}`}
                    alt="AI 生成封面"
                    className="max-h-96 rounded-xl border border-[var(--border)] mx-auto"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={!targetDistId}
                      onClick={() => void applyMediaToDistribution(aiMediaId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                    >
                      设为当前分发封面
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyCoverMedia(aiMediaId)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium"
                    >
                      复制图片
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph) {
      lines.push('')
      continue
    }
    let current = ''
    for (const char of paragraph) {
      const test = current + char
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = char
      } else {
        current = test
      }
    }
    if (current) lines.push(current)
  }
  return lines
}
