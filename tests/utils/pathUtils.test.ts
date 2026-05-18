import { describe, it, expect } from 'vitest'
import { titleFromFilename, stemName, outputPath } from '../../src/utils/pathUtils.js'

describe('titleFromFilename', () => {
  it('converte underscores em espaços e capitaliza', () => {
    expect(titleFromFilename('como_usar_claude_code.mp4')).toBe('Como Usar Claude Code')
  })

  it('converte hífens em espaços e capitaliza', () => {
    expect(titleFromFilename('meu-video-incrivel.mp4')).toBe('Meu Video Incrivel')
  })

  it('lida com nome simples', () => {
    expect(titleFromFilename('video.mp4')).toBe('Video')
  })

  it('remove a extensão antes de processar', () => {
    expect(titleFromFilename('tutorial.mov')).toBe('Tutorial')
  })
})

describe('stemName', () => {
  it('retorna o nome sem extensão', () => {
    expect(stemName('video.mp4')).toBe('video')
    expect(stemName('my.video.mp4')).toBe('my.video')
  })
})

describe('outputPath', () => {
  it('gera caminho correto', () => {
    const result1 = outputPath('output', 'input/video.mp4')
    const result2 = outputPath('output', 'input/video.mp4', 'edited')

    expect(result1).toMatch(/output[/\\]video-final\.mp4/)
    expect(result2).toMatch(/output[/\\]video-edited\.mp4/)
  })
})
