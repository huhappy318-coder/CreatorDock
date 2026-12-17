import { describe, expect, it } from 'vitest'
import { buildPlatformAdaptationPrompt, buildSystemPrompt, DEFAULT_HUMANIZATION_RULES, parseAdaptedOutput } from '@shared/aiPrompt'

describe('aiPrompt', () => {
  it('includes humanization rules, style samples, and enabled skills in system prompt', () => {
    const prompt = buildSystemPrompt({
      humanization: DEFAULT_HUMANIZATION_RULES,
      styleEnabled: true,
      style: {
        id: 's1',
        name: '冷峻随笔',
        description: '',
        samples: [{ id: 'sm1', name: '样本', content: '窗外的雨下了整整一夜。' }],
      },
      skills: [
        { id: 'k1', name: '标题检查', content: '标题不超过20字', enabled: true, createdAt: '', updatedAt: '' },
        { id: 'k2', name: '禁用技能', content: '不应出现', enabled: false, createdAt: '', updatedAt: '' },
      ],
    })

    expect(prompt).toContain('禁用词')
    expect(prompt).toContain('窗外的雨下了整整一夜')
    expect(prompt).toContain('标题不超过20字')
    expect(prompt).not.toContain('不应出现')
  })

  it('builds platform-specific adaptation prompt using catalog hints', () => {
    const task = buildPlatformAdaptationPrompt({
      title: '桌面效率工具实战',
      body: '正文内容',
      tags: ['效率'],
      accountName: '小红书主号',
      platformPresetId: 'xiaohongshu',
    })
    expect(task).toContain('小红书')
    expect(task).toContain('20 字')
    expect(task).toContain('TITLE:')
  })

  it('parses delimited TITLE/TAGS/BODY output cleanly', () => {
    const parsed = parseAdaptedOutput(
      'TITLE: 5分钟搞定多平台分发\nTAGS: 效率工具, 创作者, 桌面端\nBODY:\n第一段内容\n\n第二段内容',
      '默认标题',
    )
    expect(parsed.title).toBe('5分钟搞定多平台分发')
    expect(parsed.tags).toEqual(['效率工具', '创作者', '桌面端'])
    expect(parsed.body).toBe('第一段内容\n\n第二段内容')
  })
})
