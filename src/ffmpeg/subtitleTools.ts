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
  fontsize = 52
): Promise<void> {
  const absPath = resolve(srtPath).replace(/\\/g, '/').replace(/:/g, '\\:')

  const subtitleFilter = [
    `subtitles='${absPath}'`,
    `:force_style='FontSize=${fontsize}`,
    `,Alignment=2`,
    `,MarginV=80`,
    `,Bold=1`,
    `,PrimaryColour=&HFFFFFF&`,
    `,OutlineColour=&H000000&`,
    `,Outline=2`,
    `,Shadow=1'`,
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
