import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, FileInput, Image as ImageIcon, Sparkles, Upload } from 'lucide-react'
import type { CoverRatioPreset } from '@shared/catalog'
import { L, t } from '@shared/i18n'
import { markdownToPlainText } from '@shared/markdown'
import { useApp } from '@renderer/store/useAppStore'

type TemplateId = 'editorial' | 'vermilion' | 'obsidian' | 'mist' | 'grid' | 'photo-scrim'

const RATIOS: Record<CoverRatioPreset, { zh: string; en: string; width: number; height: number }> = {
  '3:4': { zh: '3:4 小红书', en: '3:4 Portrait', width: 1080, height: 1440 },
  '2.35:1': { zh: '2.35:1 公众号头图', en: '2.35:1 Banner', width: 1410, height: 600 },
  '16:9': { zh: '16:9 B站 / YouTube', en: '16:9 Video', width: 1280, height: 720 },
  '9:16': { zh: '9:16 抖音 / 视频号', en: '9:16 Story', width: 1080, height: 1920 },
  '1:1': { zh: '1:1 方形封面', en: '1:1 Square', width: 1080, height: 1080 },
}

const TEMPLATES: Array<{ id: TemplateId; zh: string; en: string; bg: string; fg: string; accent: string }> = [
  { id: 'editorial', zh: '纸感杂志', en: 'Editorial', bg: '#F5F2EB', fg: '#1C1917', accent: '#C8522E' },
  { id: 'vermilion', zh: '朱砂撞色', en: 'Vermilion', bg: '#B93E20', fg: '#FFFBF7', accent: '#FFD6C4' },
  { id: 'obsidian', zh: '深墨极简', en: 'Obsidian', bg: '#181715', fg: '#F5F3EE', accent: '#E26D47' },
  { id: 'mist', zh: '青灰柔光', en: 'Mist', bg: '#E6ECE8', fg: '#16241E', accent: '#1E7F4E' },
  { id: 'grid', zh: '方格笔记', en: 'Grid', bg: '#FFFDF8', fg: '#1F2937', accent: '#2563EB' },
  { id: 'photo-scrim', zh: '底图暗罩', en: 'Scrim', bg: '#262421', fg: '#FFFFFF', accent: '#F59E0B' },
]

export function CoverStudioView() {
  const {
    appInfo,
    config,
    distributions,
    aiConfig,
    selectedDistributionId,
    saveDistribution,
    setActiveView,
    setSelectedDistributionId,
    copyCoverMedia,
    pushToast,
  } = useApp()

  const lang = config.language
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
  const [draggingBg, setDraggingBg] = useState(false)
  const [targetDistId, setTargetDistId] = useState<string>(selectedDistributionId ?? distributions[0]?.id ?? '')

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

    const tpl = TEMPLATES.find((x) => x.id === templateId) ?? TEMPLATES[0]
    const w = spec.width
    const h = spec.height

    ctx.fillStyle = tpl.bg
    ctx.fillRect(0, 0, w, h)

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

    if (templateId === 'editorial' && !loadedImgRef.current) {
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.12)'
      ctx.lineWidth = 3
      ctx.strokeRect(padX * 0.5, padY * 0.45, w - padX, h - padY * 0.9)
    }

    ctx.textAlign = align
    const anchorX = align === 'center' ? w / 2 : padX

    const eyebrowSize = Math.round(30 * scale)
    ctx.font = `600 ${eyebrowSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = accent
    const eyebrowY = Math.round(h * 0.24)
    if (eyebrow.trim()) {
      ctx.fillText(eyebrow.trim(), anchorX, eyebrowY, maxTextWidth)
    }

    const barWidth = Math.round(88 * scale)
    const barX = align === 'center' ? (w - barWidth) / 2 : padX
    ctx.fillStyle = accent
    ctx.fillRect(barX, eyebrowY + Math.round(28 * scale), barWidth, Math.max(4, Math.round(6 * scale)))

    const titleSize = Math.round(84 * scale)
    const lineHeight = Math.round(titleSize * 1.24)
    ctx.font = `800 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
    ctx.fillStyle = fg
    const titleLines = wrapCanvasText(ctx, mainTitle.trim() || L(lang, '未命名封面', 'Untitled Cover'), maxTextWidth)
    let cursorY = eyebrowY + Math.round(120 * scale)
    for (const line of titleLines.slice(0, 5)) {
      ctx.fillText(line, anchorX, cursorY)
      cursorY += lineHeight
    }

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
  }, [ratio, templateId, eyebrow, mainTitle, subtitle, fontScale, align, dimStrength, lang])

  const loadBgFile = (file: File) => {
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      pushToast({ message: L(lang, '仅支持 PNG、JPG、WebP 图片', 'Only PNG, JPG, WebP supported'), tone: 'error' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setBgImageSrc(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const saveDesignerCoverToMedia = async (): Promise<string | null> => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const dataUrl = canvas.toDataURL('image/png')
    const res = await window.creatorDock.saveMediaDataUrl(dataUrl)
    if (res.error || !res.mediaId) {
      pushToast({ message: res.error ?? L(lang, '保存封面失败', 'Failed to save cover'), tone: 'error' })
      return null
    }
    return res.mediaId
  }

  const applyMediaToDistribution = async (mediaId: string) => {
    const dist = distributions.find((d) => d.id === targetDistId)
    if (!dist) {
      pushToast({ message: L(lang, '请先选择要关联的分发任务', 'Select a target dispatch first'), tone: 'error' })
      return
    }
    const ok = await saveDistribution({ ...dist, coverMediaId: mediaId, updatedAt: new Date().toISOString() })
    if (ok) {
      setSelectedDistributionId(dist.id)
      pushToast({ message: L(lang, `已设为「${dist.title}」的封面`, `Applied cover to "${dist.title}"`), tone: 'success' })
    }
  }

  const handleFillFromDistribution = () => {
    const dist = distributions.find((d) => d.id === targetDistId)
    if (!dist) return
    setMainTitle(dist.title)
    const firstLine = markdownToPlainText(dist.body)
      .split('\n')
      .find((line) => line.trim())
      ?.trim()
    if (firstLine) {
      setSubtitle(firstLine.slice(0, 36))
    }
    pushToast({ message: L(lang, '已填入分发标题与摘要', 'Filled title and summary from dispatch'), tone: 'success' })
  }

  const handleGenerateAiCover = async () => {
    if (!aiProfileId) {
      pushToast({ message: L(lang, '请先在设置中配置生图模型 API Key', 'Configure an image model in Settings first'), tone: 'error' })
      return
    }
    setAiLoading(true)
    const res = await window.creatorDock.generateCover(aiProfileId, aiPrompt, aiSize)
    setAiLoading(false)
    if (!res.ok || !res.mediaId) {
      pushToast({ message: res.error ?? L(lang, '生成封面失败', 'Failed to generate cover'), tone: 'error' })
      return
    }
    setAiMediaId(res.mediaId)
    pushToast({ message: L(lang, 'AI 封面已生成并保存到本地', 'AI cover saved locally'), tone: 'success' })
  }

  const isMac = appInfo?.platform === 'macos'
  const isWin = appInfo?.platform === 'windows'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-3.5 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-4 ${isMac ? 'pt-7' : isWin ? 'pt-10' : 'pt-4'}`}>
        <div className="app-no-drag">
          <h1 className="text-base font-semibold text-[var(--ink)]">{t(lang, 'navCover')}</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {L(lang, '内置离线排版设计器与可选 AI 生图，直接绑定到分发任务或复制进剪贴板。', 'Offline Canvas cover designer & optional AI cover generation.')}
          </p>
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
            <span>{L(lang, '排版封面（离线可用）', 'Offline Designer')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
              tab === 'ai' ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-muted)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{L(lang, 'AI 生成封面', 'AI Cover')}</span>
          </button>
        </div>
      </header>

      {tab === 'designer' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          <div className="w-full lg:w-[360px] shrink-0 border-r border-[var(--border)] bg-[var(--bg-surface)] overflow-y-auto p-5 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '比例尺寸', 'Aspect Ratio')}</span>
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
                    {lang === 'en' ? RATIOS[key].en : RATIOS[key].zh}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">{L(lang, '视觉版式', 'Template')}</span>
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
                    <span className="w-3 h-3 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: tpl.bg }} />
                    <span className="truncate">{lang === 'en' ? tpl.en : tpl.zh}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '角标 / 栏目名', 'Eyebrow')}</label>
              <input
                type="text"
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '主标题', 'Headline')}</label>
              <textarea
                rows={2}
                data-testid="cover-title-input"
                value={mainTitle}
                onChange={(e) => setMainTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '副标题 / 摘要', 'Subtitle')}</label>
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
                  {L(lang, `字号缩放 (${fontScale}%)`, `Scale (${fontScale}%)`)}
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
                <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '文字对齐', 'Align')}</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--bg-subtle)] text-xs">
                  <button
                    type="button"
                    onClick={() => setAlign('left')}
                    className={`py-1 rounded-md ${align === 'left' ? 'bg-[var(--bg-surface)] shadow-xs font-medium' : ''}`}
                  >
                    {L(lang, '左对齐', 'Left')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlign('center')}
                    className={`py-1 rounded-md ${align === 'center' ? 'bg-[var(--bg-surface)] shadow-xs font-medium' : ''}`}
                  >
                    {L(lang, '居中', 'Center')}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">{L(lang, '可选底图（支持拖入）', 'Background Image')}</span>
                {bgImageSrc && (
                  <button
                    type="button"
                    onClick={() => setBgImageSrc(null)}
                    className="text-[11px] text-[var(--danger)] hover:underline"
                  >
                    {L(lang, '清除底图', 'Clear')}
                  </button>
                )}
              </div>
              <label
                onDragOver={(e) => {
                  e.preventDefault()
                  setDraggingBg(true)
                }}
                onDragLeave={() => setDraggingBg(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDraggingBg(false)
                  const file = e.dataTransfer.files?.[0]
                  if (file) loadBgFile(file)
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed cursor-pointer text-xs text-[var(--ink-muted)] transition-colors ${
                  draggingBg ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30' : 'border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{L(lang, '选择或拖入背景图片', 'Pick or drop image')}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) loadBgFile(file)
                  }}
                />
              </label>
              {bgImageSrc && (
                <div className="mt-2">
                  <label className="block text-[11px] text-[var(--ink-faint)] mb-1">
                    {L(lang, `压暗遮罩 (${dimStrength}%)`, `Dim overlay (${dimStrength}%)`)}
                  </label>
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
                  aria-label={L(lang, '选择目标分发', 'Target dispatch')}
                  value={targetDistId}
                  onChange={(e) => setTargetDistId(e.target.value)}
                  className="min-w-0 flex-1 max-w-[200px] truncate px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                >
                  {distributions.length === 0 ? (
                    <option value="">{L(lang, '暂无分发任务', 'No dispatches')}</option>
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
                  data-testid="btn-fill-from-dist"
                  disabled={!targetDistId}
                  onClick={handleFillFromDistribution}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 text-xs font-medium"
                  title={L(lang, '从选中分发填入标题和摘要', 'Fill title & summary from dispatch')}
                >
                  <FileInput className="w-3.5 h-3.5" />
                  <span>{L(lang, '填入标题', 'Fill Title')}</span>
                </button>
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
                  <span>{L(lang, '设为分发封面', 'Apply Cover')}</span>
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
                  <span>{L(lang, '复制图片', 'Copy')}</span>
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
                  <span>{L(lang, '导出 PNG', 'Export PNG')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full space-y-5">
          {aiConfig.covers.length === 0 ? (
            <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-center space-y-3">
              <p className="text-sm font-semibold">{L(lang, '尚未配置 AI 生图模型', 'No AI image profile configured')}</p>
              <p className="text-xs text-[var(--ink-muted)]">
                {L(
                  lang,
                  '你可以直接使用左侧的「排版封面（离线可用）」，或前往设置添加一个兼容 OpenAI Images 的生图模型。',
                  'Use the Offline Designer tab or configure an image model in Settings.',
                )}
              </p>
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
              >
                {L(lang, '前往设置配置', 'Open Settings')}
              </button>
            </div>
          ) : (
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '生图模型', 'Image Model')}</label>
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
                  <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '图片尺寸', 'Size')}</label>
                  <select
                    value={aiSize}
                    onChange={(e) => setAiSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="1024x1024">1024×1024 (1:1)</option>
                    <option value="1024x1536">1024×1536 (Portrait)</option>
                    <option value="1536x1024">1536×1024 (Landscape)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">{L(lang, '画面提示词', 'Prompt')}</label>
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={L(lang, '描述画面主体、光线、构图和留白区域…', 'Describe subject, lighting, composition, and clean negative space…')}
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
                <span>{aiLoading ? L(lang, '生成中…', 'Generating…') : L(lang, '生成封面', 'Generate Cover')}</span>
              </button>

              {aiMediaId && (
                <div className="pt-4 border-t border-[var(--border)] space-y-3">
                  <img
                    src={`cd-media://${aiMediaId}`}
                    alt={L(lang, 'AI 生成封面', 'Generated cover')}
                    className="max-h-96 rounded-xl border border-[var(--border)] mx-auto"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={!targetDistId}
                      onClick={() => void applyMediaToDistribution(aiMediaId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                    >
                      {L(lang, '设为当前分发封面', 'Apply to Dispatch')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyCoverMedia(aiMediaId)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium"
                    >
                      {L(lang, '复制图片', 'Copy Image')}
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
