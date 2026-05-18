import { describe, it, expect } from 'vitest'
import {
  filterActiveEffects,
  buildColorFilter,
  buildZoomFilter,
  buildEffectVf,
} from '../../src/presets/effects.js'
import type { ColorEffect, ZoomEffect, EffectConfig } from '../../src/config/types.js'

const COLOR: ColorEffect = {
  type: 'color',
  from: 0,
  to: 10,
  brightness: 0.1,
  contrast: 1.2,
  saturation: 1.3,
  gamma: 1.0,
}

const ZOOM: ZoomEffect = {
  type: 'zoom',
  from: 5,
  to: 15,
  factor: 1.3,
}

describe('filterActiveEffects', () => {
  it('retorna todos quando from < to', () => {
    expect(filterActiveEffects([COLOR, ZOOM], 30)).toHaveLength(2)
  })

  it('remove efeito onde from >= to após resolução', () => {
    const invalid: ColorEffect = { ...COLOR, from: 10, to: 5 }
    expect(filterActiveEffects([invalid], 30)).toHaveLength(0)
  })

  it('resolve timing relativo corretamente', () => {
    const relative: ZoomEffect = { ...ZOOM, from: -5, to: 'end' }
    expect(filterActiveEffects([relative], 30)).toHaveLength(1)
  })

  it('retorna vazio para array vazio', () => {
    expect(filterActiveEffects([], 30)).toHaveLength(0)
  })
})

describe('buildColorFilter', () => {
  it('gera filtro eq com todos os campos', () => {
    const filter = buildColorFilter(COLOR, 30)
    expect(filter).toBe(
      "eq=brightness=0.1:contrast=1.2:saturation=1.3:gamma=1:enable='between(t,0.000,10.000)'"
    )
  })

  it('usa defaults quando campos opcionais ausentes', () => {
    const minimal: ColorEffect = { type: 'color', from: 0, to: 5 }
    const filter = buildColorFilter(minimal, 30)
    expect(filter).toBe(
      "eq=brightness=0:contrast=1:saturation=1:gamma=1:enable='between(t,0.000,5.000)'"
    )
  })

  it('resolve timing negativo', () => {
    const effect: ColorEffect = { ...COLOR, from: -10, to: 'end' }
    const filter = buildColorFilter(effect, 30)
    expect(filter).toContain("enable='between(t,20.000,30.000)'")
  })
})

describe('buildZoomFilter', () => {
  it('gera scale e crop corretos para fator 1.3', () => {
    const filter = buildZoomFilter(ZOOM, 30)
    expect(filter).toBe(
      "scale=iw*if(between(t\\,5.000\\,15.000)\\,1.3\\,1):ih*if(between(t\\,5.000\\,15.000)\\,1.3\\,1):eval=frame," +
      "crop=iw/if(between(t\\,5.000\\,15.000)\\,1.3\\,1):ih/if(between(t\\,5.000\\,15.000)\\,1.3\\,1):(iw-iw/if(between(t\\,5.000\\,15.000)\\,1.3\\,1))/2:(ih-ih/if(between(t\\,5.000\\,15.000)\\,1.3\\,1))/2"
    )
  })

  it('funciona com fator 2.0', () => {
    const effect: ZoomEffect = { type: 'zoom', from: 0, to: 5, factor: 2 }
    const filter = buildZoomFilter(effect, 30)
    expect(filter).toContain('scale=iw*if(between(t\\,0.000\\,5.000)\\,2\\,1)')
    expect(filter).toContain('crop=iw/if(between(t\\,0.000\\,5.000)\\,2\\,1)')
  })
})

describe('buildEffectVf', () => {
  it('retorna string vazia para array vazio', () => {
    expect(buildEffectVf([], 30)).toBe('')
  })

  it('gera filtro para 1 efeito de cor', () => {
    const vf = buildEffectVf([COLOR], 30)
    expect(vf).toContain('eq=brightness=0.1')
    expect(vf).not.toContain(',scale=')
  })

  it('gera filtro para 1 efeito de zoom', () => {
    const vf = buildEffectVf([ZOOM], 30)
    expect(vf).toContain('scale=iw*if(between(t\\,5.000\\,15.000)\\,1.3\\,1)')
    expect(vf).toContain('crop=iw/if(between(t\\,5.000\\,15.000)\\,1.3\\,1)')
    expect(vf).not.toContain('eq=')
  })

  it('concatena cor e zoom com vírgula', () => {
    const vf = buildEffectVf([COLOR, ZOOM], 30)
    expect(vf).toContain('eq=brightness=0.1')
    expect(vf).toContain(',scale=iw*if(between(t\\,5.000\\,15.000)\\,1.3\\,1)')
  })

  it('encadeia 2 efeitos de cor', () => {
    const color2: ColorEffect = { ...COLOR, from: 15, to: 20, saturation: 2.0 }
    const vf = buildEffectVf([COLOR, color2], 30)
    const eqCount = (vf.match(/eq=/g) ?? []).length
    expect(eqCount).toBe(2)
  })
})
