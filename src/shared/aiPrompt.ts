import { getPlatformDisplayName, getPlatformPreset } from './catalog'
import type { AiConfig, HumanizationRules, ModelProfile, ProviderKind, WritingSkill, WritingStylePreset } from './types'

export interface ProviderOption {
  id: ProviderKind
  label: string
  region: 'china' | 'global' | 'local'
  defaultBaseUrl: string
  requiresKey: boolean
}

export const PROVIDER_OPTIONS: readonly ProviderOption[] = [
  { id: 'deepseek', label: 'DeepSeek', region: 'china', defaultBaseUrl: 'https://api.deepseek.com/v1', requiresKey: true },
  { id: 'dashscope', label: '通义千问 (DashScope)', region: 'china', defaultBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', requiresKey: true },
  { id: 'zhipu', label: '智谱 AI (GLM)', region: 'china', defaultBaseUrl: 'https://open.bigmodel.cn/api/paas/v4', requiresKey: true },
  { id: 'moonshot', label: 'Moonshot (Kimi)', region: 'china', defaultBaseUrl: 'https://api.moonshot.cn/v1', requiresKey: true },
  { id: 'minimax', label: 'MiniMax', region: 'china', defaultBaseUrl: 'https://api.minimaxi.com/v1', requiresKey: true },
  { id: 'doubao', label: '豆包 / 火山方舟', region: 'china', defaultBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3', requiresKey: true },
  { id: 'siliconflow', label: '硅基流动 (SiliconFlow)', region: 'china', defaultBaseUrl: 'https://api.siliconflow.cn/v1', requiresKey: true },
  { id: 'openai-compatible', label: 'OpenAI / 兼容接口', region: 'global', defaultBaseUrl: 'https://api.openai.com/v1', requiresKey: true },
  { id: 'gemini', label: 'Google Gemini', region: 'global', defaultBaseUrl: 'https://generativelanguage.googleapis.com', requiresKey: true },
  { id: 'anthropic', label: 'Anthropic Claude', region: 'global', defaultBaseUrl: 'https://api.anthropic.com', requiresKey: true },
  { id: 'ollama', label: 'Ollama 本地模型', region: 'local', defaultBaseUrl: 'http://127.0.0.1:11434/v1', requiresKey: false },
]

export interface ModelPreset {
  id: string
  label: string
  provider: ProviderKind
  baseUrl: string
  model: string
}

export const MODEL_PRESETS: readonly ModelPreset[] = [
  { id: 'deepseek-chat', label: 'DeepSeek V3 (deepseek-chat)', provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'deepseek-reasoner', label: 'DeepSeek R1 (deepseek-reasoner)', provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-reasoner' },
  { id: 'qwen-plus', label: '通义千问 Qwen-Plus', provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'kimi-latest', label: 'Kimi (moonshot-v1-auto)', provider: 'moonshot', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-auto' },
  { id: 'glm-4-plus', label: '智谱 GLM-4-Plus', provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-plus' },
  { id: 'gpt-4o', label: 'OpenAI GPT-4o', provider: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o' },
  { id: 'gpt-4.1', label: 'OpenAI GPT-4.1', provider: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1' },
  { id: 'gemini-2.5-flash', label: 'Google Gemini 2.5 Flash', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-flash' },
  { id: 'claude-sonnet-4', label: 'Claude Sonnet 4', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-20250514' },
  { id: 'ollama-qwen', label: 'Ollama 本地 (qwen2.5:14b)', provider: 'ollama', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' },
]

export const DEFAULT_HUMANIZATION_RULES: HumanizationRules = {
  enabled: true,
  rules: [
    '避免“首先、其次、最后”“值得注意的是”“总而言之”“在当今时代”等套话。',
    '少用对称排比和空洞的价值观升华，每段只说一件具体的事。',
    '多用真实细节、具体场景、可感的时间和数字，允许句子自然停顿。',
    '禁止输出“作为AI”“希望以上内容对您有帮助”等客服腔语句。',
  ].join('\n'),
  forbiddenWords: ['值得注意的是', '总而言之', '综上所述', '赋能', '抓手', '底层逻辑'],
}

export function createDefaultAiConfig(): AiConfig {
  return {
    schemaVersion: 1,
    models: [],
    covers: [],
    styles: [],
    humanization: DEFAULT_HUMANIZATION_RULES,
    skills: [],
  }
}

export function createModelProfileFromPreset(preset: ModelPreset, id: string): ModelProfile {
  return {
    id,
    name: preset.label,
    provider: preset.provider,
    baseUrl: preset.baseUrl,
    model: preset.model,
    temperature: 0.7,
    maxTokens: 4096,
    streaming: true,
    enabled: true,
  }
}

export interface SystemPromptOptions {
  style?: WritingStylePreset
  styleEnabled?: boolean
  humanization: HumanizationRules
  skills?: WritingSkill[]
}

export function buildSystemPrompt(options: SystemPromptOptions): string {
  const parts: string[] = [
    '你是一个克制、真实、注重信息密度的创作者内容助手。直接输出要求的内容，不寒暄、不解释你的工作过程。',
  ]

  if (options.humanization.enabled) {
    const lines: string[] = ['【表达自然度要求】']
    if (options.humanization.rules.trim()) lines.push(options.humanization.rules.trim())
    if (options.humanization.forbiddenWords.length > 0) {
      lines.push(`禁用词（不要出现）：${options.humanization.forbiddenWords.join('、')}`)
    }
    parts.push(lines.join('\n'))
  }

  if (options.styleEnabled !== false && options.style && options.style.samples.length > 0) {
    const sampleText = options.style.samples
      .map((sample, idx) => `--- 风格样本 ${idx + 1}（${sample.name}） ---\n${sample.content.trim().slice(0, 8000)}`)
      .join('\n\n')
    parts.push(`【个人写作风格参考：${options.style.name}】\n请学习以下样本的句式节奏、用词克制感和视角，不要照抄原句：\n\n${sampleText}`)
  }

  const activeSkills = (options.skills ?? []).filter((s) => s.enabled && s.content.trim())
  if (activeSkills.length > 0) {
    const skillText = activeSkills
      .map((s) => `### ${s.name}\n${s.content.trim().slice(0, 8000)}`)
      .join('\n\n')
    parts.push(`【启用的写作技能】\n${skillText}`)
  }

  return parts.join('\n\n')
}

export function buildPlatformAdaptationPrompt(input: {
  title: string
  body: string
  tags: string[]
  accountName: string
  platformPresetId?: string
}): string {
  const preset = getPlatformPreset(input.platformPresetId)
  const platformName = getPlatformDisplayName(input.platformPresetId, 'zh-CN', input.accountName)
  const limitsHint = [
    preset?.limits.titleMax ? `标题尽量不超过 ${preset.limits.titleMax} 字` : '',
    preset?.limits.bodyMax ? `正文尽量不超过 ${preset.limits.bodyMax} 字` : '',
  ]
    .filter(Boolean)
    .join('；')

  return [
    `请把以下母稿改写为适合【${platformName}】（账号：${input.accountName}）的版本。`,
    preset?.aiHint ? `平台调性：${preset.aiHint}` : '',
    limitsHint ? `篇幅限制：${limitsHint}` : '',
    '要求：保留原始事实与核心观点，不虚构未提及的数据或经历；直接按下面固定格式输出，方便程序自动拆分：',
    '',
    'TITLE: <适配后的标题>',
    'TAGS: <标签1, 标签2, 标签3（无则留空）>',
    'BODY:',
    '<适配后的正文>',
    '',
    '--- 原始母稿 ---',
    `标题：${input.title}`,
    input.tags.length > 0 ? `标签：${input.tags.join(', ')}` : '',
    `正文：\n${input.body}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n')
}

export function parseAdaptedOutput(raw: string, fallbackTitle: string): { title: string; tags: string[]; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n').trim()
  const titleMatch = /^TITLE:\s*(.+)$/m.exec(normalized)
  const tagsMatch = /^TAGS:\s*(.*)$/m.exec(normalized)
  const bodyIndex = normalized.search(/^BODY:\s*/m)

  if (bodyIndex !== -1) {
    const title = titleMatch?.[1]?.trim() || fallbackTitle
    const tagsRaw = tagsMatch?.[1]?.trim() ?? ''
    const tags = tagsRaw
      ? tagsRaw
          .split(/[,，\s#]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      : []
    const body = normalized.slice(bodyIndex).replace(/^BODY:\s*\n?/, '').trim()
    return { title, tags, body }
  }

  return {
    title: titleMatch?.[1]?.trim() || fallbackTitle,
    tags: [],
    body: normalized,
  }
}
