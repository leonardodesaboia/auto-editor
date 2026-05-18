import { runFFmpeg } from '../ffmpeg/ffmpegRunner.js'
import { isWhisperAvailable, runWhisper } from './whisper.js'
import { srtPathForVideo } from './srtGenerator.js'
import { logger } from '../utils/logger.js'
import { existsSync } from 'fs'
import { join, dirname } from 'path'

export async function transcribeVideo(
  videoPath: string,
  tempDir: string,
  language = 'pt'
): Promise<string | null> {
  const existingSrt = srtPathForVideo(videoPath)
  if (existsSync(existingSrt)) {
    logger.info(`Legenda encontrada: ${existingSrt}`)
    return existingSrt
  }

  const whisperAvailable = await isWhisperAvailable()
  if (!whisperAvailable) {
    logger.warn('Whisper não encontrado — seguindo sem legenda.')
    logger.warn('Para instalar: pip install openai-whisper')
    return null
  }

  logger.info('Extraindo áudio para transcrição...')
  const audioPath = join(tempDir, 'audio.wav')
  await runFFmpeg([
    '-i', videoPath,
    '-vn',
    '-acodec', 'pcm_s16le',
    '-ar', '16000',
    '-ac', '1',
    '-y',
    audioPath,
  ])

  logger.info('Transcrevendo com Whisper...')
  const srtPath = await runWhisper(audioPath, dirname(videoPath), language)

  if (existsSync(srtPath)) {
    logger.success(`Legenda gerada: ${srtPath}`)
    return srtPath
  }

  logger.warn('Whisper não gerou legenda.')
  return null
}
