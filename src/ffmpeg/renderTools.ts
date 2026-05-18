import { runFFmpeg } from './ffmpegRunner.js'
import { writeFileSync, mkdirSync, unlinkSync } from 'fs'
import { dirname } from 'path'
import type { CropStrategy, FormatPreset } from '../config/types.js'

const FORMAT_DIMS: Record<FormatPreset, { w: number; h: number }> = {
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

  const vf =
    strategy === 'blur-background'
      ? [
          `[0:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,`,
          `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2[main];`,
          `[0:v]scale=${w}:${h},boxblur=20:5[bg];`,
          `[bg][main]overlay=(W-w)/2:(H-h)/2`,
        ].join('')
      : `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`

  await runFFmpeg([
    '-i', inputPath,
    '-vf', vf,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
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
      '-y',
      outputPath,
    ])
    return
  }

  const listPath = outputPath + '.concat.txt'
  const tempFiles: string[] = []

  for (let i = 0; i < segments.length; i++) {
    const { start, end } = segments[i]
    const segPath = outputPath + `.seg${i}.mp4`
    tempFiles.push(segPath)
    await runFFmpeg([
      '-i', inputPath,
      '-ss', String(start),
      '-to', String(end),
      '-c', 'copy',
      '-y',
      segPath,
    ])
  }

  const concatList = tempFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n')
  writeFileSync(listPath, concatList)

  await runFFmpeg([
    '-f', 'concat',
    '-safe', '0',
    '-i', listPath,
    '-c', 'copy',
    '-y',
    outputPath,
  ])

  tempFiles.forEach((f) => { try { unlinkSync(f) } catch {} })
  try { unlinkSync(listPath) } catch {}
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
