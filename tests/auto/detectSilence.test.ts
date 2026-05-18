import { describe, it, expect } from 'vitest'
import { parseSilenceOutput } from '../../src/auto/detectSilence.js'

const SAMPLE_STDERR = `
  silencedetect: silence_start: 0.123
  silencedetect: silence_end: 1.456 | silence_duration: 1.333
  silencedetect: silence_start: 5.200
  silencedetect: silence_end: 5.800 | silence_duration: 0.600
  silencedetect: silence_start: 25.100
`.trim()

describe('parseSilenceOutput', () => {
  it('retorna array vazio para output sem silêncio', () => {
    expect(parseSilenceOutput('')).toEqual([])
  })

  it('parseia dois segmentos completos', () => {
    const segments = parseSilenceOutput(SAMPLE_STDERR)
    expect(segments).toHaveLength(3)
  })

  it('parseia start e end corretamente', () => {
    const segments = parseSilenceOutput(SAMPLE_STDERR)
    expect(segments[0].start).toBeCloseTo(0.123)
    expect(segments[0].end).toBeCloseTo(1.456)
    expect(segments[0].duration).toBeCloseTo(1.333)
  })

  it('lida com silêncio sem end (fim do vídeo)', () => {
    const segments = parseSilenceOutput(SAMPLE_STDERR)
    expect(segments[2].start).toBeCloseTo(25.1)
    expect(segments[2].end).toBe(-1)
  })
})
