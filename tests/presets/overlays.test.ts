import { describe, it, expect } from 'vitest'
import {
  resolveTime,
  positionToFFmpeg,
  filterActiveOverlays,
  buildOverlayFilterComplex,
} from '../../src/presets/overlays.js'
import type { OverlayConfig } from '../../src/config/types.js'

const makeOverlay = (
  from: OverlayConfig['from'],
  to: OverlayConfig['to'],
  position: OverlayConfig['position'] = 'bottom-right'
): OverlayConfig => ({ image: 'test.png', position, from, to })

describe('resolveTime', () => {
  it("'start' retorna 0", () => {
    expect(resolveTime('start', 30)).toBe(0)
  })

  it("'end' retorna a duração", () => {
    expect(resolveTime('end', 30)).toBe(30)
  })

  it('0 retorna 0', () => {
    expect(resolveTime(0, 30)).toBe(0)
  })

  it('número positivo retorna o valor', () => {
    expect(resolveTime(10, 30)).toBe(10)
  })

  it('número positivo é limitado à duração', () => {
    expect(resolveTime(50, 30)).toBe(30)
  })

  it('número negativo é relativo ao fim', () => {
    expect(resolveTime(-5, 30)).toBe(25)
  })

  it('número negativo maior que duração é limitado a 0', () => {
    expect(resolveTime(-40, 30)).toBe(0)
  })
})

describe('positionToFFmpeg', () => {
  it('top-left', () => expect(positionToFFmpeg('top-left')).toBe('x=20:y=20'))
  it('top-right', () => expect(positionToFFmpeg('top-right')).toBe('x=W-w-20:y=20'))
  it('top-center', () => expect(positionToFFmpeg('top-center')).toBe('x=(W-w)/2:y=20'))
  it('bottom-left', () => expect(positionToFFmpeg('bottom-left')).toBe('x=20:y=H-h-20'))
  it('bottom-right', () => expect(positionToFFmpeg('bottom-right')).toBe('x=W-w-20:y=H-h-20'))
  it('bottom-center', () => expect(positionToFFmpeg('bottom-center')).toBe('x=(W-w)/2:y=H-h-20'))
  it('center', () => expect(positionToFFmpeg('center')).toBe('x=(W-w)/2:y=(H-h)/2'))
})

describe('filterActiveOverlays', () => {
  it('retorna todos quando from < to', () => {
    const overlays = [makeOverlay(0, 5), makeOverlay(10, 20)]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(2)
  })

  it('remove overlay onde from >= to após resolução', () => {
    const overlays = [makeOverlay(10, 5)]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(0)
  })

  it('mantém overlay com timing relativo válido', () => {
    const overlays = [makeOverlay(-5, 'end')]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(1)
  })

  it('remove overlay com from e to iguais', () => {
    const overlays = [makeOverlay('end', 'end')]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(0)
  })
})

describe('buildOverlayFilterComplex', () => {
  it('retorna string vazia para array vazio', () => {
    expect(buildOverlayFilterComplex([], 30)).toBe('')
  })

  it('gera filtro correto para 1 overlay (tamanho padrão 200x80)', () => {
    const overlay = makeOverlay(0, 4, 'bottom-right')
    const filter = buildOverlayFilterComplex([overlay], 30)
    expect(filter).toBe(
      "[1:v]scale=200:80[sc0];" +
      "[0:v][sc0]overlay=x=W-w-20:y=H-h-20:enable='between(t,0.000,4.000)'[out]"
    )
  })

  it('respeita tamanho customizado por overlay', () => {
    const overlay: OverlayConfig = { image: 'test.png', position: 'top-left', from: 0, to: 4, width: 300, height: 120 }
    const filter = buildOverlayFilterComplex([overlay], 30)
    expect(filter).toBe(
      "[1:v]scale=300:120[sc0];" +
      "[0:v][sc0]overlay=x=20:y=20:enable='between(t,0.000,4.000)'[out]"
    )
  })

  it('encadeia corretamente 2 overlays', () => {
    const overlays = [makeOverlay(0, 4, 'bottom-right'), makeOverlay(-3, 'end', 'bottom-center')]
    const filter = buildOverlayFilterComplex(overlays, 30)
    expect(filter).toBe(
      "[1:v]scale=200:80[sc0];[2:v]scale=200:80[sc1];" +
      "[0:v][sc0]overlay=x=W-w-20:y=H-h-20:enable='between(t,0.000,4.000)'[tmp1];" +
      "[tmp1][sc1]overlay=x=(W-w)/2:y=H-h-20:enable='between(t,27.000,30.000)'[out]"
    )
  })
})
