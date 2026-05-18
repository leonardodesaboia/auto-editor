import { resolveTime } from './overlays.js'
import type { EffectConfig, ColorEffect, ZoomEffect } from '../config/types.js'

export function filterActiveEffects(effects: EffectConfig[], duration: number): EffectConfig[] {
  return effects.filter((e) => {
    const from = resolveTime(e.from, duration)
    const to   = resolveTime(e.to, duration)
    return to > from
  })
}

export function buildColorFilter(effect: ColorEffect, duration: number): string {
  const from = resolveTime(effect.from, duration).toFixed(3)
  const to   = resolveTime(effect.to, duration).toFixed(3)
  const b = effect.brightness ?? 0
  const c = effect.contrast   ?? 1
  const s = effect.saturation ?? 1
  const g = effect.gamma      ?? 1
  return `eq=brightness=${b}:contrast=${c}:saturation=${s}:gamma=${g}:enable='between(t,${from},${to})'`
}

export function buildZoomFilter(effect: ZoomEffect, duration: number): string {
  const from = resolveTime(effect.from, duration).toFixed(3)
  const to   = resolveTime(effect.to, duration).toFixed(3)
  const f = effect.factor
  const enableExpr = `enable='between(t,${from},${to})'`
  const scale = `scale=iw*${f}:ih*${f}:${enableExpr}`
  const crop  = `crop=iw/${f}:ih/${f}:(iw-iw/${f})/2:(ih-ih/${f})/2:${enableExpr}`
  return `${scale},${crop}`
}

export function buildEffectVf(activeEffects: EffectConfig[], duration: number): string {
  if (activeEffects.length === 0) return ''
  return activeEffects
    .map((e) => e.type === 'color' ? buildColorFilter(e, duration) : buildZoomFilter(e, duration))
    .join(',')
}
