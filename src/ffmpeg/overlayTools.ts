import { runFFmpeg } from './ffmpegRunner.js'
import { filterActiveOverlays, buildOverlayFilterComplex } from '../presets/overlays.js'
import { existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import type { OverlayConfig } from '../config/types.js'

export async function applyOverlays(
  inputPath: string,
  overlays: OverlayConfig[],
  duration: number,
  outputPath: string,
  crf = 23
): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const active = filterActiveOverlays(overlays, duration)

  if (active.length === 0) {
    await runFFmpeg(['-i', inputPath, '-c', 'copy', '-y', outputPath])
    return
  }

  for (const o of active) {
    if (!existsSync(o.image)) {
      throw new Error(`Overlay image not found: ${o.image}`)
    }
  }

  const filter = buildOverlayFilterComplex(active, duration)
  const imageInputs = active.flatMap((o) => ['-i', o.image])

  await runFFmpeg([
    '-i', inputPath,
    ...imageInputs,
    '-filter_complex', filter,
    '-map', '[out]',
    '-map', '0:a?',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}
