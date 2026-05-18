import { execa } from 'execa'

export async function isWhisperAvailable(): Promise<boolean> {
  try {
    // whisper sem args retorna erro de "audio required" mas isso prova que está instalado
    const r = await execa('whisper', [], { reject: false })
    const out = (r.stdout ?? '') + (r.stderr ?? '')
    return out.includes('audio') || out.includes('whisper') || r.exitCode === 0
  } catch {
    return false
  }
}

export async function runWhisper(
  audioPath: string,
  outputDir: string,
  language = 'pt'
): Promise<{ srtPath: string; error?: string }> {
  // Whisper usa FFmpeg internamente — precisa estar no PATH do processo
  const ffmpegBin = process.env.FFMPEG_PATH ?? ''
  const env = ffmpegBin
    ? { ...process.env, PATH: `${ffmpegBin};${process.env.PATH ?? ''}` }
    : process.env

  const result = await execa('whisper', [
    audioPath,
    '--language', language,
    '--output_format', 'srt',
    '--output_dir', outputDir,
    '--model', 'small',
  ], { reject: false, stderr: 'inherit', stdout: 'inherit', env })

  const stem = audioPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') ?? 'audio'
  const srtPath = `${outputDir}/${stem}.srt`

  if (result.exitCode !== 0) {
    return { srtPath, error: (result.stderr ?? result.stdout ?? 'erro desconhecido').slice(0, 400) }
  }

  return { srtPath }
}
