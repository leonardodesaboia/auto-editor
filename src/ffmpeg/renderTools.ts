import { runFFmpeg } from './ffmpegRunner.js'
import { mkdirSync } from 'fs'
import { dirname } from 'path'
import type { CropStrategy, FormatPreset } from '../config/types.js'

export const FORMAT_DIMS: Record<FormatPreset, { w: number; h: number }> = {
  vertical: { w: 1080, h: 1920 },
  square:   { w: 1080, h: 1080 },
  youtube:  { w: 1920, h: 1080 },
}

export async function resizeAndCrop(
  inputPath: string,
  outputPath: string,
  format: FormatPreset,
  strategy: CropStrategy,
  crf = 23
): Promise<void> {
  const { w, h } = FORMAT_DIMS[format]

  if (strategy === 'blur-background') {
    const fc = [
      `[0:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2[main]`,
      `[0:v]scale=${w}:${h},boxblur=20:5[bg]`,
      `[bg][main]overlay=(W-w)/2:(H-h)/2[out]`,
    ].join(';')

    await runFFmpeg([
      '-i', inputPath,
      '-filter_complex', fc,
      '-map', '[out]',
      '-map', '0:a?',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', String(crf),
      '-c:a', 'copy',
      '-y',
      outputPath,
    ])
  } else {
    await runFFmpeg([
      '-i', inputPath,
      '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', String(crf),
      '-c:a', 'copy',
      '-y',
      outputPath,
    ])
  }
}

export async function concatSegments(
  inputPath: string,
  segments: Array<{ start: number; end: number }>,
  outputPath: string
): Promise<void> {
  if (segments.length === 0) throw new Error('No segments to concat')

  mkdirSync(dirname(outputPath), { recursive: true })

  if (segments.length === 1) {
    const { start, end } = segments[0]
    await runFFmpeg([
      '-i', inputPath,
      '-ss', String(start),
      '-to', String(end),
      '-c', 'copy',
      '-avoid_negative_ts', 'make_zero',
      '-y',
      outputPath,
    ])
    return
  }

  // Use filter_complex trim+concat — avoids concat demuxer path issues on Windows
  const filterParts: string[] = []
  const concatInputs: string[] = []

  for (let i = 0; i < segments.length; i++) {
    const { start, end } = segments[i]
    filterParts.push(
      `[0:v]trim=start=${start}:end=${end},setpts=PTS-STARTPTS[v${i}]`,
      `[0:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS[a${i}]`
    )
    concatInputs.push(`[v${i}][a${i}]`)
  }

  const n = segments.length
  filterParts.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=1[vout][aout]`)

  await runFFmpeg([
    '-i', inputPath,
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', '[aout]',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-c:a', 'aac',
    '-y',
    outputPath,
  ])
}

export async function exportFinal(
  inputPath: string,
  outputPath: string,
  crf = 23
): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })
  await runFFmpeg([
    '-i', inputPath,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-y',
    outputPath,
  ])
}
