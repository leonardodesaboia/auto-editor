import { runFFmpeg } from '../ffmpeg/ffmpegRunner.js'
import { isWhisperAvailable, runWhisper } from './whisper.js'
import { srtPathForVideo } from './srtGenerator.js'
import { logger } from '../utils/logger.js'
import { existsSync, readdirSync } from 'fs'
import { join, resolve } from 'path'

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
  const audioPath = resolve(join(tempDir, 'audio.wav'))
  const absTempDir = resolve(tempDir)

  await runFFmpeg([
    '-i', videoPath,
    '-vn',
    '-acodec', 'pcm_s16le',
    '-ar', '16000',
    '-ac', '1',
    '-y',
    audioPath,
  ])

  logger.info('Transcrevendo com Whisper (pode demorar alguns minutos)...')
  const { srtPath, error } = await runWhisper(audioPath, absTempDir, language)

  if (error) {
    logger.warn(`Whisper retornou erro: ${error.slice(0, 300)}`)
  }

  logger.debug(`Procurando legenda em: ${srtPath}`)

  // Também checar no diretório temp por qualquer .srt criado
  if (existsSync(srtPath)) {
    logger.success(`Legenda gerada: ${srtPath}`)
    return srtPath
  }

  const srtFiles = readdirSync(absTempDir).filter(f => f.endsWith('.srt'))
  if (srtFiles.length > 0) {
    const found = join(absTempDir, srtFiles[0])
    logger.success(`Legenda encontrada em temp: ${found}`)
    return found
  }

  logger.warn('Whisper não gerou legenda.')
  return null
}
