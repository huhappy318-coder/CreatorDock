import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Copy,
  FilePlus2,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import {
  buildPlatformAdaptationPrompt,
  buildSystemPrompt,
  parseAdaptedOutput,
} from '@shared/aiPrompt'
import { L, t } from '@shared/i18n'
import type {
  ContentPackageRecord,
  ContentPackageVariant,
  Distribution,
  DistributionTarget,
  WritingSkill,
  WritingStylePreset,
  WritingTurn,
} from '@shared/types'
import { PlatformIcon } from '@renderer/components/PlatformIcon'
import { useApp } from '@renderer/store/useAppStore'

type AiTab = 'package' | 'freeform' | 'styles' | 'skills'

type StreamMeta =
  | { kind: 'package'; packageId: string; variantId: string; fallbackTitle: string }
  | { kind: 'free'; turnId: string; task: string }

export function AiStudioView() {
  const {
    appInfo,
    config,
    distributions,
    aiConfig,
    aiHistory,
    aiImportDistributionId,
    updateAiConfig,
    updateAiHistory,
    saveDistribution,
    openNewDistributionWithDraft,
    setActiveView,
    setSelectedDistributionId,
    copyText,
    pushToast,
  } = useApp()

  const lang = config.language
  const [tab, setTab] = useState<AiTab>('package')
  const [selectedModelId, setSelectedModelId] = useState(
    () => aiConfig.models.find((m) => m.enabled)?.id ?? aiConfig.models[0]?.id ?? '',
  )

  useEffect(() => {
    if (!selectedModelId && aiConfig.models.length > 0) {
      setSelectedModelId(aiConfig.models.find((m) => m.enabled)?.id ?? aiConfig.models[0].id)
    }
  }, [aiConfig.models, selectedModelId])

  const [sourceDistId, setSourceDistId] = useState<string>(aiImportDistributionId ?? '')
  const [briefTitle, setBriefTitle] = useState('')
  const [briefBody, setBriefBody] = useState('')
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(() =>
    config.accounts.slice(0, 3).map((a) => a.id),
  )
  const [useStyle, setUseStyle] = useState(true)
  const [useHumanization, setUseHumanization] = useState(true)
  const [activePackage, setActivePackage] = useState<ContentPackageRecord | null>(
    () => aiHistory.packages[0] ?? null,
  )

  const [freePrompt, setFreePrompt] = useState('')
  const [freeStreamId, setFreeStreamId] = useState<string | null>(null)
  const [freeOutput, setFreeOutput] = useState('')

  const [newStyleName, setNewStyleName] = useState('')
  const [newStyleSample, setNewStyleSample] = useState('')

  const [newSkillName, setNewSkillName] = useState('')
  const [newSkillContent, setNewSkillContent] = useState('')

  const activeRequestsRef = useRef<Map<string, StreamMeta>>(new Map())
  const aiHistoryRef = useRef(aiHistory)
  aiHistoryRef.current = aiHistory
  const updateAiHistoryRef = useRef(updateAiHistory)
  updateAiHistoryRef.current = updateAiHistory
  const pushToastRef = useRef(pushToast)
  pushToastRef.current = pushToast

  useEffect(() => {
    if (aiImportDistributionId) {
      setSourceDistId(aiImportDistributionId)
      const dist = distributions.find((d) => d.id === aiImportDistributionId)
      if (dist) {
        setBriefTitle(dist.title)
        setBriefBody(dist.body)
        setSelectedAccountIds(dist.targets.map((x) => x.accountId))
        setTab('package')
      }
    }
  }, [aiImportDistributionId])

  // Subscribe once with refs so active streams are never dropped across renders
  useEffect(() => {
    const unsubChunk = window.creatorDock.onAiChunk(({ requestId, delta }) => {
      const meta = activeRequestsRef.current.get(requestId)
      if (!meta) return
      if (meta.kind === 'free') {
        setFreeOutput((prev) => prev + delta)
      } else {
        setActivePackage((prev) => {
          if (!prev || prev.id !== meta.packageId) return prev
          return {
            ...prev,
            variants: prev.variants.map((v) =>
              v.id === meta.variantId ? { ...v, rawOutput: v.rawOutput + delta } : v,
            ),
          }
        })
      }
    })

    const unsubDone = window.creatorDock.onAiDone(({ requestId, text }) => {
      const meta = activeRequestsRef.current.get(requestId)
      if (!meta) return
      activeRequestsRef.current.delete(requestId)
      const latestHistory = aiHistoryRef.current

      if (meta.kind === 'free') {
        setFreeStreamId(null)
        setFreeOutput(text)
        const nextTurns: WritingTurn[] = [
          {
            id: meta.turnId,
            task: meta.task,
            output: text,
            createdAt: new Date().toISOString(),
            status: 'complete' as const,
          },
          ...latestHistory.turns,
        ].slice(0, 30)
        void updateAiHistoryRef.current({ ...latestHistory, turns: nextTurns })
      } else {
        const parsed = parseAdaptedOutput(text, meta.fallbackTitle)
        setActivePackage((prev) => {
          if (!prev || prev.id !== meta.packageId) return prev
          const updated: ContentPackageRecord = {
            ...prev,
            updatedAt: new Date().toISOString(),
            variants: prev.variants.map((v) =>
              v.id === meta.variantId ? { ...v, ...parsed, rawOutput: text, status: 'complete' } : v,
            ),
          }
          void updateAiHistoryRef.current({
            ...latestHistory,
            packages: [updated, ...latestHistory.packages.filter((p) => p.id !== updated.id)].slice(0, 20),
          })
          return updated
        })
      }
    })

    const unsubErr = window.creatorDock.onAiError(({ requestId, message }) => {
      const meta = activeRequestsRef.current.get(requestId)
      if (!meta) return
      activeRequestsRef.current.delete(requestId)
      if (meta.kind === 'free') {
        setFreeStreamId(null)
        pushToastRef.current({ message, tone: 'error' })
      } else {
        setActivePackage((prev) => {
          if (!prev || prev.id !== meta.packageId) return prev
          return {
            ...prev,
            variants: prev.variants.map((v) =>
              v.id === meta.variantId ? { ...v, status: 'error', error: message } : v,
            ),
          }
        })
      }
    })

    return () => {
      unsubChunk()
      unsubDone()
      unsubErr()
    }
  }, [])

  const activeStyle = useMemo(
    () => aiConfig.styles.find((s) => s.id === aiConfig.activeStyleId) ?? aiConfig.styles[0],
    [aiConfig.styles, aiConfig.activeStyleId],
  )

  const systemPrompt = useMemo(
    () =>
      buildSystemPrompt({
        style: activeStyle,
        styleEnabled: useStyle,
        humanization: {
          ...aiConfig.humanization,
          enabled: useHumanization && aiConfig.humanization.enabled,
        },
        skills: aiConfig.skills,
      }),
    [activeStyle, useStyle, useHumanization, aiConfig.humanization, aiConfig.skills],
  )

  const isPackageRunning = Boolean(activePackage?.variants.some((v) => v.status === 'generating'))

  const handleGeneratePackage = async () => {
    if (!selectedModelId) {
      pushToast({ message: L(lang, '请先前往设置添加并启用一个模型配置', 'Configure an AI model in Settings first'), tone: 'error' })
      return
    }
    if (!briefBody.trim() && !briefTitle.trim()) {
      pushToast({ message: L(lang, '请先填写母稿标题或正文要点', 'Enter a title or brief first'), tone: 'error' })
      return
    }
    if (selectedAccountIds.length === 0) {
      pushToast({ message: L(lang, '请至少选择一个目标平台', 'Select at least one target platform'), tone: 'error' })
      return
    }

    const now = new Date().toISOString()
    const pkgId = `pkg-${crypto.randomUUID().slice(0, 8)}`
    const sourceDist = distributions.find((d) => d.id === sourceDistId)
    const accounts = config.accounts.filter((a) => selectedAccountIds.includes(a.id))

    const variants: ContentPackageVariant[] = accounts.map((acc) => ({
      id: `${pkgId}:${acc.id}`,
      accountId: acc.id,
      accountLabel: acc.displayName,
      platformPresetId: acc.platformPresetId,
      title: briefTitle.trim() || L(lang, '未命名内容', 'Untitled'),
      body: '',
      tags: sourceDist?.tags ?? [],
      rawOutput: '',
      status: 'generating',
    }))

    const pkg: ContentPackageRecord = {
      id: pkgId,
      ...(sourceDist ? { distributionId: sourceDist.id } : {}),
      brief: `${briefTitle}\n${briefBody}`.trim(),
      variants,
      createdAt: now,
      updatedAt: now,
    }
    setActivePackage(pkg)

    for (const acc of accounts) {
      const requestId = `req-${crypto.randomUUID()}`
      const variantId = `${pkgId}:${acc.id}`
      activeRequestsRef.current.set(requestId, {
        kind: 'package',
        packageId: pkgId,
        variantId,
        fallbackTitle: briefTitle.trim() || acc.displayName,
      })
      const task = buildPlatformAdaptationPrompt({
        title: briefTitle.trim() || L(lang, '未命名内容', 'Untitled'),
        body: briefBody,
        tags: sourceDist?.tags ?? [],
        accountName: acc.displayName,
        platformPresetId: acc.platformPresetId,
      })
      void window.creatorDock.startAiStream({
        requestId,
        profileId: selectedModelId,
        system: systemPrompt,
        task,
      })
    }
  }

  const handleRetryVariant = async (variant: ContentPackageVariant) => {
    if (!activePackage || !selectedModelId) {
      pushToast({ message: L(lang, '请先选择可用的 AI 模型', 'Select an AI model first'), tone: 'error' })
      return
    }
    const sourceDist = activePackage.distributionId
      ? distributions.find((d) => d.id === activePackage.distributionId)
      : undefined
    const acc = config.accounts.find((a) => a.id === variant.accountId)

    setActivePackage((prev) =>
      prev
        ? {
            ...prev,
            variants: prev.variants.map((v) =>
              v.id === variant.id ? { ...v, rawOutput: '', status: 'generating', error: undefined } : v,
            ),
          }
        : null,
    )

    const requestId = `req-${crypto.randomUUID()}`
    activeRequestsRef.current.set(requestId, {
      kind: 'package',
      packageId: activePackage.id,
      variantId: variant.id,
      fallbackTitle: briefTitle.trim() || variant.accountLabel,
    })

    const task = buildPlatformAdaptationPrompt({
      title: briefTitle.trim() || variant.title || L(lang, '未命名内容', 'Untitled'),
      body: briefBody || activePackage.brief,
      tags: sourceDist?.tags ?? variant.tags,
      accountName: acc?.displayName ?? variant.accountLabel,
      platformPresetId: acc?.platformPresetId ?? variant.platformPresetId,
    })

    await window.creatorDock.startAiStream({
      requestId,
      profileId: selectedModelId,
      system: systemPrompt,
      task,
    })
  }

  const handleStopPackage = async () => {
    for (const [reqId, meta] of activeRequestsRef.current.entries()) {
      if (meta.kind === 'package') {
        await window.creatorDock.cancelAiStream(reqId)
        activeRequestsRef.current.delete(reqId)
      }
    }
    setActivePackage((prev) =>
      prev
        ? {
            ...prev,
            variants: prev.variants.map((v) =>
              v.status === 'generating' ? { ...v, status: 'interrupted' } : v,
            ),
          }
        : null,
    )
  }

  const handleApplyPackageToDistribution = async (updateExisting: boolean) => {
    if (!activePackage) return
    const now = new Date().toISOString()
    const existing =
      updateExisting && activePackage.distributionId
        ? distributions.find((d) => d.id === activePackage.distributionId)
        : undefined

    const accountMap = new Map(config.accounts.map((a) => [a.id, a]))

    if (existing) {
      const variantByAcc = new Map(activePackage.variants.map((v) => [v.accountId, v]))
      const nextTargets = existing.targets.map((x) => {
        const v = variantByAcc.get(x.accountId)
        if (!v || v.status !== 'complete') return x
        return {
          ...x,
          title: v.title,
          body: v.body,
          tags: v.tags.length > 0 ? v.tags : x.tags,
          customized: true,
        }
      })
      const ok = await saveDistribution({ ...existing, targets: nextTargets, updatedAt: now })
      if (ok) {
        pushToast({ message: L(lang, '已把各平台适配文案写入原分发任务', 'Updated existing dispatch targets'), tone: 'success' })
        setSelectedDistributionId(existing.id)
        setActiveView('dispatch')
      }
      return
    }

    const targets: DistributionTarget[] = activePackage.variants
      .filter((v) => v.status === 'complete' || v.body || v.rawOutput)
      .map((v) => {
        const acc = accountMap.get(v.accountId)
        return {
          accountId: v.accountId,
          accountSnapshot: {
            displayName: acc?.displayName ?? v.accountLabel,
            platformPresetId: acc?.platformPresetId ?? v.platformPresetId,
            destinationUrl: acc?.destinationUrl ?? 'https://creatordock.local',
            browserTarget: acc?.browserTarget ?? 'default',
            profileDirectoryName: acc?.profileDirectoryName,
          },
          title: v.title,
          body: v.body || v.rawOutput,
          tags: v.tags,
          status: 'pending',
          customized: true,
        }
      })

    if (targets.length === 0) {
      pushToast({ message: L(lang, '暂无可写入的适配结果', 'No adapted outputs to apply'), tone: 'error' })
      return
    }

    const newDist: Distribution = {
      id: `dist-${crypto.randomUUID()}`,
      title: briefTitle.trim() || targets[0].title,
      body: briefBody.trim() || targets[0].body,
      tags: targets[0].tags,
      targets,
      createdAt: now,
      updatedAt: now,
    }
    const ok = await saveDistribution(newDist)
    if (ok) {
      pushToast({ message: L(lang, '已创建为新分发任务', 'Created new dispatch'), tone: 'success' })
      setSelectedDistributionId(newDist.id)
      setActiveView('dispatch')
    }
  }

  const handleStartFreeform = async (promptOverride?: string) => {
    const task = (promptOverride ?? freePrompt).trim()
    if (!task) return
    if (!selectedModelId) {
      pushToast({ message: L(lang, '请先在设置中配置模型 API Key', 'Configure a model in Settings first'), tone: 'error' })
      return
    }
    const reqId = `free-${crypto.randomUUID()}`
    const turnId = `turn-${crypto.randomUUID().slice(0, 8)}`
    setFreeStreamId(reqId)
    setFreeOutput('')
    activeRequestsRef.current.set(reqId, { kind: 'free', turnId, task })
    await window.creatorDock.startAiStream({
      requestId: reqId,
      profileId: selectedModelId,
      system: systemPrompt,
      task,
    })
  }

  const handleAddStyle = async () => {
    if (!newStyleName.trim() || !newStyleSample.trim()) return
    const style: WritingStylePreset = {
      id: `style-${crypto.randomUUID().slice(0, 8)}`,
      name: newStyleName.trim(),
      description: L(lang, '个人样本风格', 'Personal writing sample'),
      samples: [{ id: `sample-${Date.now()}`, name: L(lang, '样本 1', 'Sample 1'), content: newStyleSample.trim() }],
    }
    await updateAiConfig({
      ...aiConfig,
      styles: [...aiConfig.styles, style],
      activeStyleId: style.id,
    })
    setNewStyleName('')
    setNewStyleSample('')
    pushToast({ message: L(lang, '已保存写作风格', 'Style preset saved'), tone: 'success' })
  }

  const handleAddSkill = async () => {
    if (!newSkillName.trim() || !newSkillContent.trim()) return
    const now = new Date().toISOString()
    const skill: WritingSkill = {
      id: `skill-${crypto.randomUUID().slice(0, 8)}`,
      name: newSkillName.trim(),
      content: newSkillContent.trim(),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    }
    await updateAiConfig({ ...aiConfig, skills: [...aiConfig.skills, skill] })
    setNewSkillName('')
    setNewSkillContent('')
    pushToast({ message: L(lang, '已添加写作技能', 'Writing skill added'), tone: 'success' })
  }

  const isMac = appInfo?.platform === 'macos'
  const isWin = appInfo?.platform === 'windows'

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 bg-[var(--bg-canvas)]">
      <header className={`app-drag px-6 pb-3.5 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-4 flex-wrap ${isMac ? 'pt-7' : isWin ? 'pt-10' : 'pt-4'}`}>
        <div className="app-no-drag">
          <h1 className="text-base font-semibold text-[var(--ink)]">{t(lang, 'navAi')}</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {L(lang, '可选辅助能力：直连你自己的模型 Key（钥匙串加密），一键把母稿拆分成各平台版本。', 'Optional BYOK AI: stream directly via main process and adapt drafts per platform.')}
          </p>
        </div>

        <div className="app-no-drag flex items-center gap-2">
          {aiConfig.models.length > 0 ? (
            <select
              aria-label={L(lang, '选择 AI 模型', 'Select AI model')}
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs font-medium"
            >
              {aiConfig.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => setActiveView('settings')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{L(lang, '去设置添加模型 Key', 'Add API Key in Settings')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Sub-navigation */}
      <div className="px-6 py-2 border-b border-[var(--border)] bg-[var(--bg-surface)]/70 flex items-center gap-1.5 flex-wrap">
        {(
          [
            ['package', L(lang, '多平台内容包', 'Content Package')],
            ['freeform', L(lang, '自由写作助手', 'Freeform Writer')],
            ['styles', L(lang, `风格与去 AI 味 (${aiConfig.styles.length})`, `Styles (${aiConfig.styles.length})`)],
            ['skills', L(lang, `写作技能 (${aiConfig.skills.length})`, `Skills (${aiConfig.skills.length})`)],
          ] as Array<[AiTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === id ? 'bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs border border-[var(--border)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'package' && (
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">{L(lang, '母稿来源：', 'Source:')}</span>
                  <select
                    value={sourceDistId}
                    onChange={(e) => {
                      const id = e.target.value
                      setSourceDistId(id)
                      const found = distributions.find((d) => d.id === id)
                      if (found) {
                        setBriefTitle(found.title)
                        setBriefBody(found.body)
                        setSelectedAccountIds(found.targets.map((x) => x.accountId))
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="">{L(lang, '手动输入新选题 / 母稿', 'Custom brief / draft')}</option>
                    {distributions
                      .filter((d) => !d.archived)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                  </select>

                  {aiHistory.packages.length > 0 && (
                    <select
                      aria-label={L(lang, '历史内容包', 'Recent packages')}
                      value={activePackage?.id ?? ''}
                      onChange={(e) => {
                        const found = aiHistory.packages.find((p) => p.id === e.target.value)
                        if (found) setActivePackage(found)
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-muted)]"
                    >
                      {aiHistory.packages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {L(lang, '历史：', 'History: ')}{p.brief.split('\n')[0].slice(0, 26)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={useHumanization} onChange={(e) => setUseHumanization(e.target.checked)} className="accent-[var(--accent)]" />
                    <span>{L(lang, '去 AI 味规则', 'Humanize')}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={useStyle} onChange={(e) => setUseStyle(e.target.checked)} className="accent-[var(--accent)]" />
                    <span>{L(lang, '个人风格', 'Style')} ({activeStyle?.name ?? L(lang, '未设', 'None')})</span>
                  </label>
                </div>
              </div>

              <input
                type="text"
                value={briefTitle}
                onChange={(e) => setBriefTitle(e.target.value)}
                placeholder={L(lang, '母稿标题或核心主题', 'Title or core topic')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-sm font-medium"
              />
              <textarea
                rows={5}
                value={briefBody}
                onChange={(e) => setBriefBody(e.target.value)}
                placeholder={L(lang, '粘贴母稿正文，或写下原始素材、要点、数据与真实感受…', 'Paste your draft, notes, or key talking points…')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs leading-relaxed"
              />

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {config.accounts.map((acc) => {
                    const checked = selectedAccountIds.includes(acc.id)
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() =>
                          setSelectedAccountIds((prev) =>
                            prev.includes(acc.id) ? prev.filter((x) => x !== acc.id) : [...prev, acc.id],
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                          checked
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                            : 'border-[var(--border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        <PlatformIcon presetId={acc.platformPresetId} size={14} />
                        <span>{acc.displayName}</span>
                      </button>
                    )
                  })}
                </div>

                {isPackageRunning ? (
                  <button
                    type="button"
                    onClick={() => void handleStopPackage()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--danger)] text-white text-xs font-semibold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>{L(lang, '停止生成', 'Stop')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleGeneratePackage()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{L(lang, '一键生成多平台版本', 'Generate Variants')}</span>
                  </button>
                )}
              </div>
            </div>

            {activePackage && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">{L(lang, '适配结果', 'Adapted Variants')}</h2>
                  <div className="flex items-center gap-2">
                    {activePackage.distributionId && (
                      <button
                        type="button"
                        onClick={() => void handleApplyPackageToDistribution(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--success)] text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{L(lang, '写回原分发任务', 'Apply to Original')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleApplyPackageToDistribution(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      <span>{L(lang, '创建为新分发任务', 'Create Dispatch')}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePackage.variants.map((v) => (
                    <div
                      key={v.id}
                      className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <PlatformIcon presetId={v.platformPresetId} size={18} />
                          <span className="text-xs font-semibold">{v.accountLabel}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                            {v.status === 'generating'
                              ? L(lang, '生成中…', 'Streaming…')
                              : v.status === 'complete'
                                ? L(lang, '完成', 'Done')
                                : v.status === 'error'
                                  ? L(lang, '失败', 'Failed')
                                  : L(lang, '已中断', 'Stopped')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={v.status === 'generating'}
                            onClick={() => void handleRetryVariant(v)}
                            className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-35 text-[var(--ink-muted)]"
                            title={L(lang, '重新生成该平台', 'Retry this platform')}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyText(`${v.title}\n\n${v.body || v.rawOutput}`, v.accountLabel)}
                            className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                            title={L(lang, '复制', 'Copy')}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {v.error && (
                        <div className="text-xs text-[var(--danger)] bg-[var(--danger-soft)] px-2.5 py-1.5 rounded-lg">
                          {v.error}
                        </div>
                      )}

                      <input
                        type="text"
                        value={v.title}
                        onChange={(e) =>
                          setActivePackage((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  variants: prev.variants.map((x) =>
                                    x.id === v.id ? { ...x, title: e.target.value } : x,
                                  ),
                                }
                              : null,
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs font-semibold"
                      />

                      <textarea
                        rows={7}
                        value={v.status === 'generating' ? v.rawOutput : v.body || v.rawOutput}
                        onChange={(e) =>
                          setActivePackage((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  variants: prev.variants.map((x) =>
                                    x.id === v.id ? { ...x, body: e.target.value } : x,
                                  ),
                                }
                              : null,
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs leading-relaxed"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'freeform' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  L(lang, '帮我起 5 个不标题党的高点击标题', 'Suggest 5 clear, high-CTR titles'),
                  L(lang, '把下面这段话去掉 AI 味、改得像真人聊天', 'Rewrite naturally without AI clichés'),
                  L(lang, '提炼成 3 条要点总结', 'Summarize into 3 crisp bullet points'),
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setFreePrompt((p) => (p ? `${chip}：\n\n${p}` : `${chip}：\n`))}
                    className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-[11px] text-[var(--ink-muted)]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <textarea
                rows={5}
                value={freePrompt}
                onChange={(e) => setFreePrompt(e.target.value)}
                placeholder={L(lang, '输入你的写作任务或贴入一段文字让 AI 润色…', 'Enter your writing prompt or paste text to refine…')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
              <div className="flex justify-end gap-2">
                {freeStreamId ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await window.creatorDock.cancelAiStream(freeStreamId)
                      setFreeStreamId(null)
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>{L(lang, '停止', 'Stop')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartFreeform()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{L(lang, '发送生成', 'Generate')}</span>
                  </button>
                )}
              </div>
            </div>

            {freeOutput && (
              <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold">{L(lang, '生成结果', 'Output')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const firstLine = freeOutput.split('\n').find((l) => l.trim())?.replace(/^#+\s*/, '').trim() || ''
                        openNewDistributionWithDraft({
                          title: firstLine.slice(0, 50),
                          body: freeOutput,
                        })
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                    >
                      <FilePlus2 className="w-3 h-3" />
                      <span>{L(lang, '发送到新建分发', 'Send to New Dispatch')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText(freeOutput, L(lang, '生成文本', 'Output'))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] text-xs"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{L(lang, '复制', 'Copy')}</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={freeOutput}
                  onChange={(e) => setFreeOutput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs leading-relaxed"
                />
              </div>
            )}

            {aiHistory.turns.length > 0 && (
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-2">
                <div className="text-xs font-semibold text-[var(--ink-muted)]">{L(lang, '最近生成记录', 'Recent Turns')}</div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {aiHistory.turns.slice(0, 10).map((turn) => (
                    <button
                      key={turn.id}
                      type="button"
                      onClick={() => {
                        setFreePrompt(turn.task)
                        setFreeOutput(turn.output)
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium">{turn.task}</span>
                      <span className="text-[11px] text-[var(--ink-faint)] shrink-0">
                        {turn.output.length} {L(lang, '字', 'chars')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'styles' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">{L(lang, '全局去 AI 味规则', 'Humanization Rules')}</h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {L(lang, '生成与平台适配时会自动注入这些约束。', 'Automatically injected into system prompts.')}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={aiConfig.humanization.enabled}
                  onChange={(e) =>
                    void updateAiConfig({
                      ...aiConfig,
                      humanization: { ...aiConfig.humanization, enabled: e.target.checked },
                    })
                  }
                  className="accent-[var(--accent)]"
                />
              </div>
              <textarea
                rows={4}
                value={aiConfig.humanization.rules}
                onChange={(e) =>
                  void updateAiConfig({
                    ...aiConfig,
                    humanization: { ...aiConfig.humanization, rules: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs leading-relaxed"
              />
            </div>

            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
              <h2 className="text-sm font-semibold">{L(lang, '个人写作风格样本', 'Personal Style Samples')}</h2>
              <input
                type="text"
                value={newStyleName}
                onChange={(e) => setNewStyleName(e.target.value)}
                placeholder={L(lang, '风格名称（如：冷峻短句风格 / 公众号周记口吻）', 'Style name')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
              <textarea
                rows={4}
                value={newStyleSample}
                onChange={(e) => setNewStyleSample(e.target.value)}
                placeholder={L(lang, '贴入 1-2 段你最满意的历史文章，模型会学习你的节奏而不是套用模板…', 'Paste 1-2 representative paragraphs of your writing…')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
              />
              <button
                type="button"
                onClick={() => void handleAddStyle()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{L(lang, '保存风格样本', 'Save Style')}</span>
              </button>

              <div className="space-y-2 pt-2">
                {aiConfig.styles.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]">
                    <div>
                      <div className="text-xs font-semibold">{s.name}</div>
                      <div className="text-[11px] text-[var(--ink-faint)]">{s.samples[0]?.content.slice(0, 60)}…</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void updateAiConfig({ ...aiConfig, activeStyleId: s.id })}
                        className={`px-2.5 py-1 rounded text-xs font-medium ${
                          aiConfig.activeStyleId === s.id ? 'bg-[var(--accent)] text-white' : 'border border-[var(--border)]'
                        }`}
                      >
                        {aiConfig.activeStyleId === s.id ? L(lang, '当前启用', 'Active') : L(lang, '启用', 'Use')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateAiConfig({
                            ...aiConfig,
                            styles: aiConfig.styles.filter((x) => x.id !== s.id),
                          })
                        }
                        className="p-1 text-[var(--danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'skills' && (
          <div className="max-w-3xl mx-auto p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] space-y-4">
            <div>
              <h2 className="text-sm font-semibold">{L(lang, 'Markdown 写作技能', 'Writing Skills')}</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {L(lang, '把你常用的 Prompt 规范保存为可开关的技能模块。', 'Toggleable prompt rules injected when enabled.')}
              </p>
            </div>
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder={L(lang, '技能名称（如：小红书爆款结构检查）', 'Skill name')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
            />
            <textarea
              rows={4}
              value={newSkillContent}
              onChange={(e) => setNewSkillContent(e.target.value)}
              placeholder={L(lang, '输入规则或要求…', 'Skill instructions…')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-xs"
            />
            <button
              type="button"
              onClick={() => void handleAddSkill()}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{L(lang, '添加技能', 'Add Skill')}</span>
            </button>

            <div className="space-y-2 pt-2">
              {aiConfig.skills.map((skill) => (
                <div key={skill.id} className="flex items-center justify-between p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)]">
                  <div className="min-w-0 pr-3">
                    <div className="text-xs font-semibold">{skill.name}</div>
                    <div className="text-[11px] text-[var(--ink-faint)] truncate">{skill.content}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="checkbox"
                      checked={skill.enabled}
                      onChange={(e) =>
                        void updateAiConfig({
                          ...aiConfig,
                          skills: aiConfig.skills.map((x) =>
                            x.id === skill.id ? { ...x, enabled: e.target.checked } : x,
                          ),
                        })
                      }
                      className="accent-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void updateAiConfig({
                          ...aiConfig,
                          skills: aiConfig.skills.filter((x) => x.id !== skill.id),
                        })
                      }
                      className="p-1 text-[var(--danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
