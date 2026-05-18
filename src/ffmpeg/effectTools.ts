import { mkdirSync } from 'fs'
import { dirname } from 'path'
import { runFFmpeg } from './ffmpegRunner.js'
import { filterActiveEffects, buildEffectVf } from '../presets/effects.js'
import type { EffectConfig } from '../config/types.js'

export async function applyEffects(
  inputPath: string,
  effects: EffectConfig[],
  duration: number,
  outputPath: string,
  crf = 23
): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const active = filterActiveEffects(effects, duration)

  if (active.length === 0) {
    await runFFmpeg(['-i', inputPath, '-c', 'copy', '-y', outputPath])
    return
  }

  const vf = buildEffectVf(active, duration)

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
