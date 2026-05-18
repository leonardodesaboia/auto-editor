import { runFFmpeg } from '../ffmpeg/ffmpegRunner.js'
import { getVideoInfo } from '../ffmpeg/videoInfo.js'
import { mkdirSync } from 'fs'
import { dirname } from 'path'

export function buildMergeFilter(hasAudioFlags: boolean[]): { filter: string; hasAudio: boolean } {
  if (hasAudioFlags.length === 0) throw new Error('buildMergeFilter: hasAudioFlags must not be empty')
  const n = hasAudioFlags.length
  const allHaveAudio = hasAudioFlags.every(Boolean)

  if (allHaveAudio) {
    const inputs = hasAudioFlags.map((_, i) => `[${i}:v][${i}:a]`).join('')
    return {
      filter: `${inputs}concat=n=${n}:v=1:a=1[vout][aout]`,
      hasAudio: true,
    }
  }

  const inputs = hasAudioFlags.map((_, i) => `[${i}:v]`).join('')
  return {
    filter: `${inputs}concat=n=${n}:v=1:a=0[vout]`,
    hasAudio: false,
  }
}

export async function mergeVideos(paths: string[], outputPath: string): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const infos = await Promise.all(paths.map(getVideoInfo))
  const hasAudioFlags = infos.map((i) => i.hasAudio)

  const { filter, hasAudio } = buildMergeFilter(hasAudioFlags)

  const inputArgs = paths.flatMap((p) => ['-i', p])
  const mapArgs = hasAudio
    ? ['-map', '[vout]', '-map', '[aout]', '-c:a', 'aac']
    : ['-map', '[vout]']

  await runFFmpeg([
    ...inputArgs,
    '-filter_complex', filter,
    ...mapArgs,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-y',
    outputPath,
  ])
}
