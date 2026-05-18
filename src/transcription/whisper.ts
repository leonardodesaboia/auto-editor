import { execa } from 'execa'

export async function isWhisperAvailable(): Promise<boolean> {
  try {
    await execa('whisper', ['--help'], { reject: false })
    return true
  } catch {
    return false
  }
}

export async function runWhisper(
  audioPath: string,
  outputDir: string,
  language = 'pt'
): Promise<string> {
  await execa('whisper', [
    audioPath,
    '--language', language,
    '--output_format', 'srt',
    '--output_dir', outputDir,
    '--model', 'small',
  ], { reject: false })

  const stem = audioPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') ?? 'audio'
  return `${outputDir}/${stem}.srt`
}
