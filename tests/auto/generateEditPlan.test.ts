import { describe, it, expect } from 'vitest'
import {
  silencesToSegments,
  selectTemplate,
  selectCropStrategy,
  generateEditPlan,
} from '../../src/auto/generateEditPlan.js'
import { DEFAULT_CONFIG } from '../../src/config/defaultConfig.js'
import type { AutoVideoConfig, SilenceSegment, VideoInfo } from '../../src/config/types.js'

describe('silencesToSegments', () => {
  it('retorna segmento único quando não há silêncio', () => {
    const segments = silencesToSegments([], 30, 0.1)
    expect(segments).toEqual([{ start: 0, end: 30 }])
  })

  it('remove silêncio no início', () => {
    const silences: SilenceSegment[] = [{ start: 0, end: 2, duration: 2 }]
    const segments = silencesToSegments(silences, 30, 0.1)
    expect(segments[0].start).toBeCloseTo(2 - 0.1)
  })

  it('remove silêncio longo no meio', () => {
    const silences: SilenceSegment[] = [
      { start: 5, end: 7, duration: 2 },
    ]
    const segs = silencesToSegments(silences, 30, 0.1)
    expect(segs).toHaveLength(2)
    expect(segs[0]).toEqual({ start: 0, end: 5 + 0.1 })
    expect(segs[1].start).toBeCloseTo(7 - 0.1)
  })

  it('ignora silêncios curtos (abaixo do minDuration)', () => {
    const silences: SilenceSegment[] = [{ start: 5, end: 5.2, duration: 0.2 }]
    const segs = silencesToSegments(silences, 30, 0.1, 0.3)
    expect(segs).toHaveLength(1)
  })
})

describe('selectTemplate', () => {
  it('usa educational para arquivos com palavras-chave', () => {
    expect(selectTemplate('tutorial_react.mp4', 'vertical')).toBe('educational')
    expect(selectTemplate('dica_programacao.mp4', 'vertical')).toBe('educational')
  })

  it('usa reels para vertical sem keywords', () => {
    expect(selectTemplate('meu_video.mp4', 'vertical')).toBe('reels')
  })

  it('usa clean para youtube', () => {
    expect(selectTemplate('meu_video.mp4', 'youtube')).toBe('clean')
  })
})

describe('selectCropStrategy', () => {
  it('usa blur-background para 16:9 → vertical', () => {
    expect(selectCropStrategy('16:9', 'vertical', 'auto')).toBe('blur-background')
  })

  it('usa center-crop para 9:16 → vertical', () => {
    expect(selectCropStrategy('9:16', 'vertical', 'auto')).toBe('center-crop')
  })

  it('respeita estratégia manual', () => {
    expect(selectCropStrategy('16:9', 'vertical', 'center-crop')).toBe('center-crop')
  })
})

describe('generateEditPlan', () => {
  const info: VideoInfo = {
    path: 'input/video.mp4',
    filename: 'video.mp4',
    duration: 20,
    width: 1080,
    height: 1920,
    fps: 30,
    ratio: '9:16',
    hasAudio: true,
    bitrate: 4000000,
    avgVolume: -14,
  }

  it('resolve effects do preset ativo', () => {
    const config: AutoVideoConfig = {
      ...DEFAULT_CONFIG,
      activePreset: 'reels-padrao',
      presets: {
        'reels-padrao': {
          overlays: [],
          effects: [
            { type: 'color', from: 0, to: 5, brightness: 0.1 },
            { type: 'zoom', from: -3, to: 'end', factor: 1.2 },
          ],
        },
      },
    }

    const plan = generateEditPlan(info, [], config)

    expect(plan.effects).toEqual(config.presets['reels-padrao'].effects)
    expect(plan.analysisNotes).toContain('Efeitos visuais: 2 (cor/zoom)')
  })

  it('mantém effects vazio sem preset ativo', () => {
    const config: AutoVideoConfig = {
      ...DEFAULT_CONFIG,
      activePreset: null,
      presets: {},
    }

    const plan = generateEditPlan(info, [], config)

    expect(plan.effects).toEqual([])
    expect(plan.analysisNotes.some((note) => note.includes('Efeitos visuais:'))).toBe(false)
  })
})
