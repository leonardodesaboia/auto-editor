import { describe, it, expect } from 'vitest'
import { secondsToFrames, framesToSeconds } from '../../src/utils/time.js'

describe('secondsToFrames', () => {
  it('converte 1 segundo em 30 frames a 30fps', () => {
    expect(secondsToFrames(1, 30)).toBe(30)
  })

  it('arredonda frações de frame', () => {
    expect(secondsToFrames(1.5, 30)).toBe(45)
    expect(secondsToFrames(1.016, 30)).toBe(30)
  })

  it('retorna 0 para 0 segundos', () => {
    expect(secondsToFrames(0, 30)).toBe(0)
  })
})

describe('framesToSeconds', () => {
  it('converte 30 frames em 1 segundo a 30fps', () => {
    expect(framesToSeconds(30, 30)).toBe(1)
  })

  it('retorna 0.5 para 15 frames a 30fps', () => {
    expect(framesToSeconds(15, 30)).toBe(0.5)
  })

  it('lança erro se fps for 0', () => {
    expect(() => framesToSeconds(30, 0)).toThrow('fps must be greater than 0')
  })
})
