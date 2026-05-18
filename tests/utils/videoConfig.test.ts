import { describe, it, expect } from 'vitest'
import { validateConfig, resolveTextStyle, DEFAULT_TEXT_STYLE } from '../../src/utils/videoConfig.js'
import type { VideoConfig } from '../../src/utils/videoConfig.js'

const baseConfig: VideoConfig = {
  input: 'input/video.mp4',
  output: 'output/video-final.mp4',
  preset: 'vertical',
}

describe('validateConfig', () => {
  it('não lança erro para config válida', () => {
    expect(() => validateConfig(baseConfig)).not.toThrow()
  })

  it('lança erro se input estiver vazio', () => {
    expect(() => validateConfig({ ...baseConfig, input: '' }))
      .toThrow('config.input é obrigatório')
  })

  it('lança erro se output estiver vazio', () => {
    expect(() => validateConfig({ ...baseConfig, output: '' }))
      .toThrow('config.output é obrigatório')
  })

  it('lança erro para preset inválido', () => {
    expect(() => validateConfig({ ...baseConfig, preset: 'invalido' as any }))
      .toThrow("Preset 'invalido' inválido. Use: vertical, square, youtube")
  })

  it('lança erro se trim.end <= trim.start', () => {
    expect(() => validateConfig({ ...baseConfig, trim: { start: 10, end: 5 } }))
      .toThrow('trim.end deve ser maior que trim.start')
  })

  it('lança erro se trim.start for negativo', () => {
    expect(() => validateConfig({ ...baseConfig, trim: { start: -1 } }))
      .toThrow('trim.start não pode ser negativo')
  })

  it('lança erro se music.volume for > 1', () => {
    expect(() => validateConfig({ ...baseConfig, music: { file: 'f.mp3', volume: 1.5 } }))
      .toThrow('music.volume deve ser entre 0 e 1')
  })

  it('lança erro se videoVolume for < 0', () => {
    expect(() => validateConfig({ ...baseConfig, videoVolume: -0.1 }))
      .toThrow('videoVolume deve ser entre 0 e 1')
  })
})

describe('resolveTextStyle', () => {
  it('retorna defaults quando nenhum estilo for passado', () => {
    const style = resolveTextStyle()
    expect(style).toEqual(DEFAULT_TEXT_STYLE)
  })

  it('sobrescreve apenas as propriedades passadas', () => {
    const style = resolveTextStyle({ titleFontSize: 100 })
    expect(style.titleFontSize).toBe(100)
    expect(style.captionFontSize).toBe(DEFAULT_TEXT_STYLE.captionFontSize)
    expect(style.color).toBe(DEFAULT_TEXT_STYLE.color)
  })
})
