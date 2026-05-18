import 'dotenv/config'
import { execa } from 'execa'

const FFMPEG_BIN = process.env.FFMPEG_PATH ?? ''

export const FFMPEG = FFMPEG_BIN
  ? `${FFMPEG_BIN}\\ffmpeg.exe`
  : 'ffmpeg'

export const FFPROBE = FFMPEG_BIN
  ? `${FFMPEG_BIN}\\ffprobe.exe`
  : 'ffprobe'

export async function runFFmpeg(
  args: string[],
  options: { inheritStderr?: boolean } = {}
): Promise<{ stdout: string; stderr: string }> {
  const result = await execa(FFMPEG, args, {
    reject: false,
    stderr: options.inheritStderr ? 'inherit' : 'pipe',
  })
  return {
    stdout: typeof result.stdout === 'string' ? result.stdout : '',
    stderr: typeof result.stderr === 'string' ? result.stderr : '',
  }
}

export async function runFFprobe(args: string[]): Promise<string> {
  const { stdout } = await execa(FFPROBE, args)
  return stdout
}
