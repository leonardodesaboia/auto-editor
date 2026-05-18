import type { OverlayConfig, OverlayPosition, OverlayTime } from '../config/types.js'

export function resolveTime(value: OverlayTime, duration: number): number {
  if (value === 'start') return 0
  if (value === 'end') return duration
  if (value < 0) return Math.max(0, duration + value)
  return Math.min(value, duration)
}

export function positionToFFmpeg(position: OverlayPosition): string {
  const MAP: Record<OverlayPosition, string> = {
    'top-left':      'x=20:y=20',
    'top-right':     'x=W-w-20:y=20',
    'top-center':    'x=(W-w)/2:y=20',
    'bottom-left':   'x=20:y=H-h-20',
    'bottom-right':  'x=W-w-20:y=H-h-20',
    'bottom-center': 'x=(W-w)/2:y=H-h-20',
    'center':        'x=(W-w)/2:y=(H-h)/2',
  }
  return MAP[position]
}

export function filterActiveOverlays(overlays: OverlayConfig[], duration: number): OverlayConfig[] {
  return overlays.filter((o) => {
    const from = resolveTime(o.from, duration)
    const to = resolveTime(o.to, duration)
    return to > from
  })
}

export function buildOverlayFilterComplex(
  activeOverlays: OverlayConfig[],
  duration: number
): string {
  if (activeOverlays.length === 0) return ''

  const parts: string[] = []
  for (let i = 0; i < activeOverlays.length; i++) {
    const o = activeOverlays[i]
    const from = resolveTime(o.from, duration).toFixed(3)
    const to   = resolveTime(o.to, duration).toFixed(3)
    const pos  = positionToFFmpeg(o.position)
    const inLabel  = i === 0 ? '[0:v]' : `[tmp${i}]`
    const imgLabel = `[${i + 1}:v]`
    const outLabel = i === activeOverlays.length - 1 ? '[out]' : `[tmp${i + 1}]`
    parts.push(`${inLabel}${imgLabel}overlay=${pos}:enable='between(t,${from},${to})'${outLabel}`)
  }

  return parts.join(';')
}
