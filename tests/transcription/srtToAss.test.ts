import { describe, it, expect } from 'vitest'
import {
  parseSrtEntries,
  colorToAss,
  buildAnimationTag,
  convertSrtToAss,
} from '../../src/transcription/srtToAss.js'
import type { CaptionStyle } from '../../src/config/types.js'

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,500
Olá, como vai?

2
00:00:03,800 --> 00:00:06,200
Hoje vou mostrar algo incrível.
`

const BASE_STYLE: CaptionStyle = {
  animation: 'fade',
  fadeInMs: 200,
  fadeOutMs: 200,
  fontSize: 18,
  fontColor: 'white',
  bold: true,
  outline: 2,
  marginV: 60,
  background: true,
  position: 'bottom',
}

describe('parseSrtEntries', () => {
  it('parseia 2 entradas corretamente', () => {
    const entries = parseSrtEntries(SAMPLE_SRT)
    expect(entries).toHaveLength(2)
    expect(entries[0].start).toBe('0:00:01.00')
    expect(entries[0].end).toBe('0:00:03.50')
    expect(entries[0].text).toBe('Olá, como vai?')
  })

  it('retorna array vazio para SRT vazio', () => {
    expect(parseSrtEntries('')).toEqual([])
    expect(parseSrtEntries('   ')).toEqual([])
  })

  it('parseia timestamp com milissegundos', () => {
    const entries = parseSrtEntries(SAMPLE_SRT)
    expect(entries[1].start).toBe('0:00:03.80')
    expect(entries[1].end).toBe('0:00:06.20')
  })

  it('trunca centisegundos sem overflow para ms limite (997, 999)', () => {
    const srt = `1\n00:00:01,997 --> 00:00:03,999\nText\n`
    const entries = parseSrtEntries(srt)
    expect(entries[0].start).toBe('0:00:01.99')
    expect(entries[0].end).toBe('0:00:03.99')
  })
})

describe('colorToAss', () => {
  it("converte 'white' para ASS BGR", () => {
    expect(colorToAss('white')).toBe('&H00FFFFFF&')
  })

  it("converte 'yellow' para ASS BGR", () => {
    expect(colorToAss('yellow')).toBe('&H0000FFFF&')
  })

  it("converte 'black' para ASS BGR", () => {
    expect(colorToAss('black')).toBe('&H00000000&')
  })

  it('converte hex CSS #RRGGBB para ASS BGR', () => {
    expect(colorToAss('#FF0000')).toBe('&H000000FF&')  // vermelho
    expect(colorToAss('#00FF00')).toBe('&H0000FF00&')  // verde
    expect(colorToAss('#0000FF')).toBe('&H00FF0000&')  // azul
  })

  it('lança erro para cor inválida', () => {
    expect(() => colorToAss('invalid')).toThrow('Cor inválida')
  })
})

describe('buildAnimationTag', () => {
  it('fade: gera \\fad com fadeIn e fadeOut', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'fade' }, 540, 1860)
    expect(tag).toBe('{\\fad(200,200)}')
  })

  it('pop: fadeIn=0, fadeOut configurado', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'pop' }, 540, 1860)
    expect(tag).toBe('{\\fad(0,200)}')
  })

  it('slide-up: \\move de y+50 para y + \\fad saída', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'slide-up' }, 540, 1860)
    expect(tag).toBe('{\\move(540,1910,540,1860,0,200)\\fad(0,200)}')
  })
})

describe('convertSrtToAss', () => {
  it('inclui [Script Info] com resolução correta', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('PlayResX: 1080')
    expect(ass).toContain('PlayResY: 1920')
  })

  it('inclui [V4+ Styles] com fonte e cor corretas', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('[V4+ Styles]')
    expect(ass).toContain('&H00FFFFFF&')      // fontColor white
    expect(ass).toContain(',Arial,18,')       // fontsize na linha Style
  })

  it('inclui [Events] com 2 linhas Dialogue', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    const dialogues = ass.match(/^Dialogue:/gm)
    expect(dialogues).toHaveLength(2)
  })

  it('aplica tag de animação em cada Dialogue', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('{\\fad(200,200)}Olá, como vai?')
    expect(ass).toContain('{\\fad(200,200)}Hoje vou mostrar algo incrível.')
  })

  it('retorna ASS com [Events] vazio para SRT vazio', () => {
    const ass = convertSrtToAss('', BASE_STYLE, 1080, 1920)
    expect(ass).toContain('[Events]')
    expect(ass).not.toContain('Dialogue:')
  })

  it('usa BackColour transparente quando background: false', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, { ...BASE_STYLE, background: false }, 1080, 1920)
    expect(ass).toContain('&H00000000&')
    expect(ass).not.toContain('&H80000000&')
  })
})
