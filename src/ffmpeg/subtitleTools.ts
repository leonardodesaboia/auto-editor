import { runFFmpeg } from './ffmpegRunner.js'
import { existsSync } from 'fs'
import { resolve } from 'path'

export function findSrtForVideo(videoPath: string): string | null {
  const srtPath = videoPath.replace(/\.[^.]+$/, '.srt')
  return existsSync(srtPath) ? srtPath : null
}

export async function burnSubtitles(
  inputPath: string,
  srtPath: string,
  outputPath: string,
  fontsize = 18
): Promise<void> {
  const absPath = resolve(srtPath).replace(/\\/g, '/').replace(/:/g, '\\:')

  // FontSize em unidades ASS (escala relativa ao canvas 384x288)
  // 18 = ~48px num vídeo 1080p — legível sem ser enorme
  const subtitleFilter = [
    `subtitles='${absPath}'`,
    `:force_style='FontSize=${fontsize}`,
    `,Alignment=2`,
    `,MarginV=60`,
    `,Bold=1`,
    `,PrimaryColour=&H00FFFFFF&`,
    `,OutlineColour=&H00000000&`,
    `,Outline=2`,
    `,Shadow=1`,
    `,BackColour=&H80000000&'`,
  ].join('')

  await runFFmpeg([
    '-i', inputPath,
    '-vf', subtitleFilter,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}

export async function burnAssSubtitles(
  inputPath: string,
  assPath: string,
  outputPath: string,
  crf = 23
): Promise<void> {
  const absPath = resolve(assPath).replace(/\\/g, '/').replace(/:/g, '\\:')
  await runFFmpeg([
    '-i', inputPath,
    '-vf', `subtitles='${absPath}'`,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}
