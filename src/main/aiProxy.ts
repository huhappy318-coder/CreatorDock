import type { WebContents } from 'electron'
import type { CoverProfile, ModelProfile, ProviderKind } from '@shared/types'
import { isSafeHttpUrl } from '@shared/validation'
import type { StorageManager } from './storage'

const activeStreams = new Map<string, AbortController>()

export function cancelAiStream(requestId: string): void {
  const controller = activeStreams.get(requestId)
  if (controller) {
    controller.abort()
    activeStreams.delete(requestId)
  }
}

export async function startAiStream(
  requestId: string,
  profile: ModelProfile,
  apiKey: string | undefined,
  system: string,
  task: string,
  sender: WebContents,
): Promise<void> {
  if (!isSafeHttpUrl(profile.baseUrl)) {
    sender.send('ai:error', { requestId, message: '模型 Base URL 必须是有效的 HTTP(S) 地址。' })
    return
  }
  if (profile.provider !== 'ollama' && !apiKey?.trim()) {
    sender.send('ai:error', { requestId, message: '请先在设置中填写该模型的 API Key。' })
    return
  }

  const controller = new AbortController()
  activeStreams.set(requestId, controller)
  const timeout = setTimeout(() => controller.abort(new Error('请求超时 (90s)')), 90_000)

  try {
    if (!profile.streaming) {
      const fullText = await executeNonStreaming(profile, apiKey ?? '', system, task, controller.signal)
      sender.send('ai:chunk', { requestId, delta: fullText })
      sender.send('ai:done', { requestId, text: fullText })
      return
    }

    const { url, init } = buildProviderRequest(profile, apiKey ?? '', system, task, true)
    init.signal = controller.signal
    const response = await fetch(url, init)

    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      throw new Error(redact(`接口返回 HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 200)}` : ''}`, apiKey))
    }
    if (!response.body) {
      throw new Error('模型接口未返回流式数据。')
    }

    let fullText = ''
    for await (const delta of readSseStream(response.body, profile.provider)) {
      if (controller.signal.aborted) break
      fullText += delta
      sender.send('ai:chunk', { requestId, delta })
    }

    if (!controller.signal.aborted) {
      sender.send('ai:done', { requestId, text: fullText })
    }
  } catch (error) {
    if (controller.signal.aborted) {
      sender.send('ai:error', { requestId, message: '已取消生成' })
    } else {
      const msg = error instanceof Error ? error.message : '模型请求失败'
      sender.send('ai:error', { requestId, message: redact(msg, apiKey) })
    }
  } finally {
    clearTimeout(timeout)
    activeStreams.delete(requestId)
  }
}

export async function testAiConnection(
  profile: ModelProfile,
  apiKey: string | undefined,
): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
  if (!isSafeHttpUrl(profile.baseUrl)) {
    return { ok: false, error: 'Base URL 格式无效。' }
  }
  if (profile.provider !== 'ollama' && !apiKey?.trim()) {
    return { ok: false, error: '请先输入 API Key。' }
  }

  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20_000)

  try {
    await executeNonStreaming(profile, apiKey ?? '', 'Reply with OK only.', 'Ping', controller.signal)
    return { ok: true, latencyMs: Date.now() - started }
  } catch (error) {
    const msg = error instanceof Error ? error.message : '连接测试失败'
    return { ok: false, error: redact(msg, apiKey) }
  } finally {
    clearTimeout(timer)
  }
}

export async function discoverProviderModels(
  profile: ModelProfile,
  apiKey: string | undefined,
): Promise<{ ok: boolean; models: Array<{ id: string; label: string }>; error?: string }> {
  if (!isSafeHttpUrl(profile.baseUrl)) {
    return { ok: false, models: [], error: 'Base URL 格式无效。' }
  }
  const base = profile.baseUrl.replace(/\/+$/, '')

  try {
    if (profile.provider === 'gemini') {
      if (!apiKey?.trim()) return { ok: false, models: [], error: '需要 API Key' }
      const vBase = base.endsWith('/v1beta') ? base : `${base}/v1beta`
      const res = await fetch(`${vBase}/models?key=${encodeURIComponent(apiKey)}`)
      if (!res.ok) return { ok: false, models: [], error: `HTTP ${res.status}` }
      const json = (await res.json()) as { models?: Array<{ name?: string; displayName?: string }> }
      const models = (json.models ?? [])
        .map((m) => ({
          id: String(m.name ?? '').replace(/^models\//, ''),
          label: String(m.displayName ?? m.name ?? ''),
        }))
        .filter((m) => m.id)
      return { ok: true, models }
    }

    if (profile.provider === 'anthropic') {
      const vBase = base.endsWith('/v1') ? base : `${base}/v1`
      const res = await fetch(`${vBase}/models`, {
        headers: {
          'x-api-key': apiKey ?? '',
          'anthropic-version': '2023-06-01',
        },
      })
      if (!res.ok) return { ok: false, models: [], error: `HTTP ${res.status}` }
      const json = (await res.json()) as { data?: Array<{ id?: string; display_name?: string }> }
      const models = (json.data ?? [])
        .map((m) => ({ id: String(m.id ?? ''), label: String(m.display_name ?? m.id ?? '') }))
        .filter((m) => m.id)
      return { ok: true, models }
    }

    const res = await fetch(`${base}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    })
    if (!res.ok) return { ok: false, models: [], error: `HTTP ${res.status}` }
    const json = (await res.json()) as { data?: Array<{ id?: string }> }
    const models = (json.data ?? [])
      .map((m) => ({ id: String(m.id ?? ''), label: String(m.id ?? '') }))
      .filter((m) => m.id)
      .sort((a, b) => a.id.localeCompare(b.id))
    return { ok: true, models }
  } catch (error) {
    return { ok: false, models: [], error: redact(error instanceof Error ? error.message : '拉取失败', apiKey) }
  }
}

export async function generateCoverImage(
  storage: StorageManager,
  profile: CoverProfile,
  apiKey: string | undefined,
  prompt: string,
  size: string,
): Promise<{ ok: boolean; mediaId?: string; revisedPrompt?: string; error?: string }> {
  if (!isSafeHttpUrl(profile.endpoint)) {
    return { ok: false, error: '生图接口 URL 无效。' }
  }
  if (!apiKey?.trim()) {
    return { ok: false, error: '请先配置生图 API Key。' }
  }
  if (!prompt.trim()) {
    return { ok: false, error: '请输入封面提示词。' }
  }

  try {
    const payload: Record<string, unknown> = {
      model: profile.model,
      prompt: prompt.trim(),
      size: size || profile.defaultSize || '1024x1024',
      n: 1,
      ...(profile.model.startsWith('gpt-image-') ? { output_format: 'png' } : { response_format: 'b64_json' }),
    }
    const response = await fetch(profile.endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const txt = await response.text().catch(() => '')
      return { ok: false, error: redact(`生图接口返回 HTTP ${response.status} ${txt.slice(0, 160)}`, apiKey) }
    }

    const json = (await response.json()) as {
      data?: Array<{ url?: string; b64_json?: string; revised_prompt?: string }>
    }
    const item = json.data?.[0]
    if (!item) return { ok: false, error: '接口未返回图片数据。' }

    if (typeof item.b64_json === 'string' && item.b64_json) {
      const mediaId = storage.saveMedia(Buffer.from(item.b64_json, 'base64'), 'image/png')
      return { ok: true, mediaId, revisedPrompt: item.revised_prompt }
    }

    if (typeof item.url === 'string' && isSafeHttpUrl(item.url)) {
      const imgRes = await fetch(item.url)
      if (!imgRes.ok) return { ok: false, error: '无法下载生成的图片 URL。' }
      const mime = imgRes.headers.get('content-type') || 'image/png'
      const buf = Buffer.from(await imgRes.arrayBuffer())
      const mediaId = storage.saveMedia(buf, mime)
      return { ok: true, mediaId, revisedPrompt: item.revised_prompt }
    }

    return { ok: false, error: '返回结果中没有可保存的图片。' }
  } catch (error) {
    return { ok: false, error: redact(error instanceof Error ? error.message : '生成封面失败', apiKey) }
  }
}

async function executeNonStreaming(
  profile: ModelProfile,
  apiKey: string,
  system: string,
  task: string,
  signal: AbortSignal,
): Promise<string> {
  const { url, init } = buildProviderRequest(profile, apiKey, system, task, false)
  init.signal = signal
  const response = await fetch(url, init)
  const raw = await response.text()
  if (!response.ok) {
    throw new Error(redact(`HTTP ${response.status}: ${raw.slice(0, 200)}`, apiKey))
  }
  const json = JSON.parse(raw) as Record<string, unknown>
  return extractTextFromJson(profile.provider, json, false)
}

function buildProviderRequest(
  profile: ModelProfile,
  apiKey: string,
  system: string,
  task: string,
  stream: boolean,
): { url: string; init: RequestInit } {
  const base = profile.baseUrl.replace(/\/+$/, '')

  if (profile.provider === 'gemini') {
    const action = stream ? 'streamGenerateContent' : 'generateContent'
    const query = stream ? 'alt=sse&' : ''
    const vBase = base.endsWith('/v1beta') ? base : `${base}/v1beta`
    return {
      url: `${vBase}/models/${encodeURIComponent(profile.model)}:${action}?${query}key=${encodeURIComponent(apiKey)}`,
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${system}\n\n${task}` }] }],
          generationConfig: {
            ...(profile.temperature !== undefined ? { temperature: profile.temperature } : {}),
            ...(profile.maxTokens !== undefined ? { maxOutputTokens: profile.maxTokens } : {}),
          },
        }),
      },
    }
  }

  if (profile.provider === 'anthropic') {
    const vBase = base.endsWith('/v1') ? base : `${base}/v1`
    return {
      url: `${vBase}/messages`,
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: profile.model,
          max_tokens: profile.maxTokens ?? 4096,
          ...(profile.temperature !== undefined ? { temperature: profile.temperature } : {}),
          system,
          messages: [{ role: 'user', content: task }],
          stream,
        }),
      },
    }
  }

  // OpenAI-compatible (DeepSeek, DashScope, Zhipu, Moonshot, MiniMax, Doubao, SiliconFlow, Ollama, OpenAI)
  return {
    url: `${base}/chat/completions`,
    init: {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: profile.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: task },
        ],
        ...(profile.temperature !== undefined ? { temperature: profile.temperature } : {}),
        ...(profile.maxTokens !== undefined ? { max_tokens: profile.maxTokens } : {}),
        stream,
      }),
    },
  }
}

async function* readSseStream(body: ReadableStream<Uint8Array>, provider: ProviderKind): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const json = JSON.parse(payload) as Record<string, unknown>
        const chunk = extractTextFromJson(provider, json, true)
        if (chunk) yield chunk
      } catch {
        // Ignore partial non-JSON SSE keepalives
      }
    }
  }
}

function extractTextFromJson(provider: ProviderKind, json: Record<string, unknown>, streaming: boolean): string {
  if (json.error || json.type === 'error') {
    throw new Error('模型返回生成错误，请检查模型名称与额度。')
  }

  if (provider === 'gemini') {
    const candidates = json.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined
    return candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  }

  if (provider === 'anthropic') {
    if (streaming) {
      const delta = json.delta as { text?: string } | undefined
      return delta?.text ?? ''
    }
    const content = json.content as Array<{ type?: string; text?: string }> | undefined
    return content?.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('') ?? ''
  }

  const choices = json.choices as Array<{
    delta?: { content?: string }
    message?: { content?: string }
  }> | undefined
  const first = choices?.[0]
  return streaming ? (first?.delta?.content ?? '') : (first?.message?.content ?? '')
}

function redact(message: string, secret?: string): string {
  if (!secret) return message
  return message.split(secret).join('[已脱敏]')
}
