import { runFFmpeg } from './ffmpegRunner.js'
import { existsSync, readdirSync } from 'fs'
import { join, extname } from 'path'

export async function normalizeAudio(inputPath: string, outputPath: string): Promise<void> {
  await runFFmpeg([
    '-i', inputPath,
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
    '-c:v', 'copy',
    '-y',
    outputPath,
  ])
}

export async function mixMusic(
  videoPath: string,
  musicPath: string,
  outputPath: string,
  videoVolume: number,
  musicVolume: number,
  videoDuration: number
): Promise<void> {
  const fadeOutStart = Math.max(0, videoDuration - 2)
  const musicFilter = [
    `[1:a]afade=t=in:st=0:d=1,`,
    `afade=t=out:st=${fadeOutStart.toFixed(2)}:d=2,`,
    `volume=${musicVolume}[music]`,
  ].join('')

  await runFFmpeg([
    '-i', videoPath,
    '-stream_loop', '-1',
    '-i', musicPath,
    '-filter_complex',
    `[0:a]volume=${videoVolume}[orig];${musicFilter};[orig][music]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
    '-map', '0:v',
    '-map', '[aout]',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-shortest',
    '-y',
    outputPath,
  ])
}

export function findMusicFile(musicDir: string): string | null {
  if (!existsSync(musicDir)) return null
  const MUSIC_EXTS = new Set(['.mp3', '.wav', '.aac', '.m4a'])
  const files = readdirSync(musicDir).filter((f) =>
    MUSIC_EXTS.has(extname(f).toLowerCase())
  )
  if (files.length === 0) return null
  const random = files[Math.floor(Math.random() * files.length)]
  return join(musicDir, random)
}
