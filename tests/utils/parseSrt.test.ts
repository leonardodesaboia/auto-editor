import { describe, it, expect } from 'vitest'
import { parseSrt } from '../../src/utils/parseSrt.js'

const SRT_SAMPLE = `
1
00:00:01,000 --> 00:00:03,500
Olá, bem-vindo ao vídeo!

2
00:00:05,200 --> 00:00:08,000
Este é um exemplo de legenda
com duas linhas

3
00:00:10,000 --> 00:00:12,000
Tchau!
`.trim()

describe('parseSrt', () => {
  it('retorna array vazio para string vazia', () => {
    expect(parseSrt('')).toEqual([])
  })

  it('parseia 3 cues do SRT sample', () => {
    const cues = parseSrt(SRT_SAMPLE)
    expect(cues).toHaveLength(3)
  })

  it('parseia tempo de início corretamente', () => {
    const cues = parseSrt(SRT_SAMPLE)
    expect(cues[0].start).toBeCloseTo(1.0)
    expect(cues[1].start).toBeCloseTo(5.2)
    expect(cues[2].start).toBeCloseTo(10.0)
  })

  it('parseia tempo de fim corretamente', () => {
    const cues = parseSrt(SRT_SAMPLE)
    expect(cues[0].end).toBeCloseTo(3.5)
    expect(cues[1].end).toBeCloseTo(8.0)
  })

  it('parseia texto corretamente', () => {
    const cues = parseSrt(SRT_SAMPLE)
    expect(cues[0].text).toBe('Olá, bem-vindo ao vídeo!')
    expect(cues[1].text).toBe('Este é um exemplo de legenda\ncom duas linhas')
  })

  it('parseia índice corretamente', () => {
    const cues = parseSrt(SRT_SAMPLE)
    expect(cues[0].index).toBe(1)
    expect(cues[2].index).toBe(3)
  })
})
