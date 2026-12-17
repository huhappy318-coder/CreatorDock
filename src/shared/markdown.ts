import { marked, Renderer } from 'marked'
import type { Distribution } from './types'

/**
 * Renders Markdown into clean inline-styled HTML safe for rich-text clipboard
 * pasting into WeChat Official Accounts, Zhihu, Toutiao, Juejin, and Substack.
 */
export function markdownToRichHtml(markdown: string): string {
  const renderer = new Renderer()

  renderer.heading = ({ tokens, depth }) => {
    const text = renderer.parser.parseInline(tokens)
    const sizes: Record<number, string> = {
      1: 'font-size:22px;font-weight:700;margin:24px 0 12px;line-height:1.35;color:#1c1917;',
      2: 'font-size:18px;font-weight:700;margin:20px 0 10px;line-height:1.4;color:#1c1917;',
      3: 'font-size:16px;font-weight:600;margin:16px 0 8px;line-height:1.45;color:#1c1917;',
    }
    const style = sizes[depth] ?? 'font-size:15px;font-weight:600;margin:14px 0 6px;color:#1c1917;'
    return `<h${depth} style="${style}">${text}</h${depth}>\n`
  }

  renderer.paragraph = ({ tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    return `<p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#292524;">${text}</p>\n`
  }

  renderer.blockquote = ({ tokens }) => {
    const body = renderer.parser.parse(tokens)
    return `<blockquote style="margin:16px 0;padding:10px 14px;border-left:3px solid #c8522e;background:#faf8f5;color:#57534e;font-size:14px;line-height:1.7;">${body}</blockquote>\n`
  }

  renderer.code = ({ text }) => {
    const escaped = escapeHtml(text)
    return `<pre style="margin:16px 0;padding:12px 14px;border-radius:6px;background:#f5f3ee;color:#1c1917;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;line-height:1.6;overflow-x:auto;"><code>${escaped}</code></pre>\n`
  }

  renderer.codespan = ({ text }) => {
    return `<code style="padding:2px 5px;border-radius:4px;background:#f0ede6;color:#b04524;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.9em;">${escapeHtml(text)}</code>`
  }

  renderer.list = ({ items, ordered }) => {
    const tag = ordered ? 'ol' : 'ul'
    const listStyle = ordered
      ? 'margin:12px 0;padding-left:22px;font-size:15px;line-height:1.8;color:#292524;'
      : 'margin:12px 0;padding-left:20px;font-size:15px;line-height:1.8;color:#292524;list-style-type:disc;'
    const inner = items
      .map((item) => {
        const content = renderer.parser.parse(item.tokens)
        return `<li style="margin:4px 0;">${content}</li>`
      })
      .join('\n')
    return `<${tag} style="${listStyle}">\n${inner}\n</${tag}>\n`
  }

  renderer.link = ({ href, tokens }) => {
    const text = renderer.parser.parseInline(tokens)
    const safeHref = /^https?:\/\//i.test(href) ? escapeHtml(href) : '#'
    return `<a href="${safeHref}" style="color:#c8522e;text-decoration:underline;">${text}</a>`
  }

  renderer.hr = () => '<hr style="border:none;border-top:1px solid #e2ddd3;margin:20px 0;" />\n'

  const html = marked.parse(markdown, {
    gfm: true,
    breaks: true,
    renderer,
  })
  return typeof html === 'string' ? html.trim() : ''
}

/**
 * Strips Markdown formatting into clean plain text suitable for Xiaohongshu,
 * Weibo, Douyin, X/Twitter, and Threads.
 */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/\r\n/g, '\n')
    // Remove fenced code block markers, keep content
    .replace(/```[\w-]*\n([\s\S]*?)```/g, (_, code: string) => `${code.trim()}\n`)
    // Inline code
    .replace(/`([^`]+)`/g, '$1')
    // Images: ![alt](url) -> [alt]
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt: string) => (alt ? `[${alt}]` : ''))
    // Links: [text](url) -> text (url)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
    // Headings
    .replace(/^#{1,6}\s+/gm, '')
    // Blockquotes
    .replace(/^>\s?/gm, '')
    // Bold / Italic / Strike
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    // Unordered list bullets -> clean dot
    .replace(/^[ \t]*[-*+]\s+/gm, '• ')
    // Horizontal rules
    .replace(/^[-*_]{3,}$/gm, '────────')
    // Collapse excess blank lines
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function countTextStats(text: string): { chars: number; words: number; readingMinutes: number } {
  const normalized = text.trim()
  if (!normalized) return { chars: 0, words: 0, readingMinutes: 0 }
  const noSpaceChars = normalized.replace(/\s+/g, '').length
  const cjkMatches = normalized.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? []
  const latinWords = normalized
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  const words = cjkMatches.length + latinWords
  const readingMinutes = Math.max(1, Math.ceil(words / 350))
  return { chars: noSpaceChars, words, readingMinutes }
}

export function distributionToMarkdown(dist: Distribution): string {
  const header = [
    `# ${dist.title}`,
    dist.tags.length > 0 ? `标签：${dist.tags.map((t) => `#${t}`).join(' ')}` : '',
    `创建时间：${dist.createdAt}`,
    '',
    '## 母稿正文',
    '',
    dist.body,
  ]
    .filter(Boolean)
    .join('\n')

  const sections = dist.targets.map((target) => {
    const statusLabel =
      target.status === 'published'
        ? `已发布${target.publishedAt ? ` (${target.publishedAt})` : ''}`
        : target.status === 'skipped'
          ? '已跳过'
          : '待发布'
    return [
      `## ${target.accountSnapshot.displayName}`,
      `状态：${statusLabel}`,
      target.publishedUrl ? `链接：${target.publishedUrl}` : '',
      target.tags.length > 0 ? `标签：${target.tags.map((t) => `#${t}`).join(' ')}` : '',
      '',
      `### ${target.title}`,
      '',
      target.body,
    ]
      .filter((line) => line !== undefined && line !== '')
      .join('\n')
  })

  return `${header}\n\n---\n\n${sections.join('\n\n---\n\n')}\n`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
