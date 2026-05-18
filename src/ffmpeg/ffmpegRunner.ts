import 'dotenv/config'
import { execa } from 'execa'
import { join } from 'path'
import { platform } from 'os'

const FFMPEG_BIN = process.env.FFMPEG_PATH ?? ''
const isWindows = platform() === 'win32'

export const FFMPEG = FFMPEG_BIN
  ? join(FFMPEG_BIN, isWindows ? 'ffmpeg.exe' : 'ffmpeg')
  : 'ffmpeg'

export const FFPROBE = FFMPEG_BIN
  ? join(FFMPEG_BIN, isWindows ? 'ffprobe.exe' : 'ffprobe')
  : 'ffprobe'

export async function runFFmpeg(
  args: string[],
  options: { silent?: boolean; inheritStderr?: boolean } = {}
): Promise<{ stdout: string; stderr: string }> {
  const result = await execa(FFMPEG, args, {
    reject: false,
    stderr: options.inheritStderr ? 'inherit' : 'pipe',
  })
  const stdout = typeof result.stdout === 'string' ? result.stdout : ''
  const stderr = typeof result.stderr === 'string' ? result.stderr : ''
  if (!options.silent && result.exitCode !== 0) {
    throw new Error(`FFmpeg falhou (exit ${result.exitCode}):\n${stderr.slice(-800)}`)
  }
  return { stdout, stderr }
}

export async function runFFprobe(args: string[]): Promise<string> {
  const { stdout } = await execa(FFPROBE, args)
  return stdout
}
