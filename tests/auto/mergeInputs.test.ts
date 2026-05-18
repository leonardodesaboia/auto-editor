import { describe, it, expect } from 'vitest'
import { buildMergeFilter } from '../../src/auto/mergeInputs.js'

describe('buildMergeFilter', () => {
  it('constrói filtro correto para 2 vídeos com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[vout][aout]')
  })

  it('constrói filtro correto para 3 vídeos com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, true, true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[vout][aout]')
  })

  it('constrói filtro sem áudio quando nenhum vídeo tem áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([false, false])
    expect(hasAudio).toBe(false)
    expect(filter).toBe('[0:v][1:v]concat=n=2:v=1:a=0[vout]')
  })

  it('descarta áudio quando mix de vídeos com e sem áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, false])
    expect(hasAudio).toBe(false)
    expect(filter).toBe('[0:v][1:v]concat=n=2:v=1:a=0[vout]')
  })

  it('funciona com um único vídeo com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a]concat=n=1:v=1:a=1[vout][aout]')
  })

  it('lança erro para array vazio', () => {
    expect(() => buildMergeFilter([])).toThrow('hasAudioFlags must not be empty')
  })
})
