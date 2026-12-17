import { describe, expect, it } from 'vitest'
import { countTextStats, distributionToMarkdown, markdownToPlainText, markdownToRichHtml } from '@shared/markdown'
import type { Distribution } from '@shared/types'

describe('markdown helpers', () => {
  it('converts markdown to inline-styled rich HTML for WeChat/Zhihu pasting', () => {
    const html = markdownToRichHtml('# 标题\n\n一段包含 **加粗** 和 [链接](https://example.com) 的正文。\n\n> 引用内容\n\n- 条目一\n- 条目二')
    expect(html).toContain('<h1 style=')
    expect(html).toContain('<p style=')
    expect(html).toContain('<blockquote style=')
    expect(html).toContain('<ul style=')
    expect(html).toContain('href="https://example.com"')
  })

  it('strips markdown formatting cleanly for plain text platforms', () => {
    const plain = markdownToPlainText('## 小标题\n\n这是 **重点** 和 [工具](https://example.com)。\n\n- 第一点\n- 第二点')
    expect(plain).toBe('小标题\n\n这是 重点 和 工具 (https://example.com)。\n\n• 第一点\n• 第二点')
  })

  it('counts CJK characters and Latin words accurately', () => {
    const stats = countTextStats('你好世界 hello world')
    expect(stats.words).toBe(6)
    expect(stats.chars).toBe(14)
    expect(stats.readingMinutes).toBe(1)
  })

  it('exports distribution to readable markdown', () => {
    const dist: Distribution = {
      id: 'd1',
      title: '测试文稿',
      body: '母稿内容',
      tags: ['效率', '桌面'],
      createdAt: '2026-12-17T00:00:00.000Z',
      updatedAt: '2026-12-17T00:00:00.000Z',
      targets: [
        {
          accountId: 'a1',
          accountSnapshot: { displayName: '知乎', destinationUrl: 'https://www.zhihu.com', browserTarget: 'default' },
          title: '知乎标题',
          body: '知乎正文',
          tags: ['效率'],
          status: 'published',
          publishedAt: '2026-12-17T01:00:00.000Z',
          publishedUrl: 'https://www.zhihu.com/p/1',
        },
      ],
    }
    const md = distributionToMarkdown(dist)
    expect(md).toContain('# 测试文稿')
    expect(md).toContain('## 知乎')
    expect(md).toContain('状态：已发布')
    expect(md).toContain('链接：https://www.zhihu.com/p/1')
  })
})
