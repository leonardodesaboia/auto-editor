import { runFFmpeg } from '../ffmpeg/ffmpegRunner.js'
import type { SilenceSegment } from '../config/types.js'

export async function detectSilence(
  filePath: string,
  threshold = -35,
  minDuration = 0.3
): Promise<SilenceSegment[]> {
  const { stderr } = await runFFmpeg([
    '-i', filePath,
    '-af', `silencedetect=noise=${threshold}dB:duration=${minDuration}`,
    '-f', 'null', '-',
  ], { silent: true })
  return parseSilenceOutput(stderr)
}

export function parseSilenceOutput(stderr: string): SilenceSegment[] {
  const segments: SilenceSegment[] = []
  const starts: number[] = []

  const startRegex = /silence_start: ([\d.]+)/g
  const endRegex = /silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g

  let m: RegExpExecArray | null

  while ((m = startRegex.exec(stderr)) !== null) {
    starts.push(parseFloat(m[1]))
  }

  let i = 0
  while ((m = endRegex.exec(stderr)) !== null) {
    const end = parseFloat(m[1])
    const duration = parseFloat(m[2])
    const start = starts[i++] ?? end - duration
    segments.push({ start, end, duration })
  }

  while (i < starts.length) {
    segments.push({ start: starts[i++], end: -1, duration: -1 })
  }

  return segments
}
