import type { CaptionStyle, CaptionPosition } from '../config/types.js'

interface SrtEntry {
  start: string  // ASS format: H:MM:SS.cc
  end: string
  text: string
}

const NAMED_COLORS: Record<string, string> = {
  white:  '&H00FFFFFF&',
  yellow: '&H0000FFFF&',
  black:  '&H00000000&',
}

const ALIGNMENT: Record<CaptionPosition, number> = {
  bottom: 2,
  top:    8,
  middle: 5,
}

function srtTimeToAss(srtTime: string): string {
  const [timePart, msPart] = srtTime.trim().split(',')
  const cs = Math.round(parseInt(msPart) / 10).toString().padStart(2, '0')
  const [h, m, s] = timePart.split(':')
  return `${parseInt(h)}:${m}:${s}.${cs}`
}

export function parseSrtEntries(srtContent: string): SrtEntry[] {
  const blocks = srtContent.trim().split(/\n\s*\n/)
  const entries: SrtEntry[] = []

  for (const block of blocks) {
    const lines = block.trim().split('\n')
    if (lines.length < 3) continue
    const timeLine = lines[1]
    if (!timeLine.includes('-->')) continue
    const [start, end] = timeLine.split('-->').map((t) => srtTimeToAss(t.trim()))
    const text = lines.slice(2).join(' ').trim()
    if (text) entries.push({ start, end, text })
  }

  return entries
}

export function colorToAss(color: string): string {
  if (NAMED_COLORS[color]) return NAMED_COLORS[color]
  if (/^#[0-9A-Fa-f]{6}$/.test(color)) {
    const r = color.slice(1, 3).toUpperCase()
    const g = color.slice(3, 5).toUpperCase()
    const b = color.slice(5, 7).toUpperCase()
    return `&H00${b}${g}${r}&`
  }
  throw new Error(`Cor inválida: "${color}". Use 'white', 'yellow', 'black' ou '#RRGGBB'.`)
}

function resolveAnchorY(position: CaptionPosition, videoHeight: number, marginV: number): number {
  if (position === 'bottom') return videoHeight - marginV
  if (position === 'top') return marginV
  return Math.round(videoHeight / 2)
}

export function buildAnimationTag(style: CaptionStyle, cx: number, y: number): string {
  if (style.animation === 'fade') {
    return `{\\fad(${style.fadeInMs},${style.fadeOutMs})}`
  }
  if (style.animation === 'pop') {
    return `{\\fad(0,${style.fadeOutMs})}`
  }
  // slide-up
  return `{\\move(${cx},${y + 50},${cx},${y},0,${style.fadeInMs})\\fad(0,${style.fadeOutMs})}`
}

export function convertSrtToAss(
  srtContent: string,
  style: CaptionStyle,
  videoWidth: number,
  videoHeight: number
): string {
  const entries = parseSrtEntries(srtContent)
  const primaryColour = colorToAss(style.fontColor)
  const backColour = style.background ? '&H80000000&' : '&H00000000&'
  const bold = style.bold ? -1 : 0
  const alignment = ALIGNMENT[style.position]
  const cx = Math.round(videoWidth / 2)
  const y = resolveAnchorY(style.position, videoHeight, style.marginV)

  const scriptInfo = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    `PlayResX: ${videoWidth}`,
    `PlayResY: ${videoHeight}`,
    `FontSize=${style.fontSize}`,
  ].join('\n')

  const stylesHeader = 'Format: Name, Fontname, FontSize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding'
  const styleValues = `Style: Default,Arial,${style.fontSize},${primaryColour},&H000000FF&,&H00000000&,${backColour},${bold},0,0,0,100,100,0,0,1,${style.outline},1,${alignment},10,10,${style.marginV},1`
  const v4Styles = `[V4+ Styles]\n${stylesHeader}\n${styleValues}`

  const eventsHeader = 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
  const dialogues = entries.map((e) => {
    const tag = buildAnimationTag(style, cx, y)
    return `Dialogue: 0,${e.start},${e.end},Default,,0,0,0,,${tag}${e.text}`
  })
  const events = `[Events]\n${eventsHeader}\n${dialogues.join('\n')}`

  return `${scriptInfo}\n\n${v4Styles}\n\n${events}\n`
}
