import { readFileSync } from 'fs'

export interface SrtCue {
  index: number
  start: number
  end: number
  text: string
}

function timeToSeconds(time: string): number {
  const [hours, minutes, rest] = time.trim().split(':')
  const [secs, ms] = rest.split(',')
  return (
    parseInt(hours) * 3600 +
    parseInt(minutes) * 60 +
    parseInt(secs) +
    parseInt(ms) / 1000
  )
}

export function parseSrt(content: string): SrtCue[] {
  if (!content.trim()) return []

  const cues: SrtCue[] = []
  const blocks = content.trim().split(/\n\s*\n/)

  for (const block of blocks) {
    const lines = block.trim().split('\n')
    if (lines.length < 3) continue

    const index = parseInt(lines[0].trim())
    const timeParts = lines[1].split(' --> ')
    if (timeParts.length !== 2) continue

    const text = lines.slice(2).join('\n').trim()

    if (isNaN(index)) continue

    const start = timeToSeconds(timeParts[0])
    const end = timeToSeconds(timeParts[1])

    if (isNaN(start) || isNaN(end)) continue

    cues.push({ index, start, end, text })
  }

  return cues
}

export function parseSrtFile(filePath: string): SrtCue[] {
  try {
    const content = readFileSync(filePath, 'utf-8')
    return parseSrt(content)
  } catch {
    return []
  }
}
