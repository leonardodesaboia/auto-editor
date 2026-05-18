import { logger } from '../utils/logger.js'
import { analyzeVideo } from './analyzeVideo.js'
import { detectSilence } from './detectSilence.js'
import { generateEditPlan, saveEditPlan } from './generateEditPlan.js'
import { applyEditPlan } from './applyEditPlan.js'
import { transcribeVideo } from '../transcription/transcribe.js'
import { findMusicFile } from '../ffmpeg/audioTools.js'
import type { AutoVideoConfig, FormatPreset } from '../config/types.js'

export async function autoEdit(
  videoPath: string,
  config: AutoVideoConfig,
  forceFormat?: FormatPreset
): Promise<void> {
  logger.section(videoPath.split(/[\\/]/).pop() ?? videoPath)

  logger.info('Analisando vídeo...')
  const info = await analyzeVideo(videoPath)

  logger.info('Detectando silêncios...')
  const silences = await detectSilence(
    videoPath,
    config.silenceThreshold,
    config.minSilenceDuration
  )
  logger.info(`${silences.length} segmentos de silêncio encontrados`)

  const captionFile = config.captions
    ? await transcribeVideo(videoPath, config.tempDir, config.transcriptionLanguage)
    : null

  const musicFile = config.music ? findMusicFile('assets/music') : null
  if (musicFile) logger.info(`Música: ${musicFile}`)

  const plan = generateEditPlan(info, silences, config, forceFormat, captionFile, musicFile)
  const planPath = saveEditPlan(plan, config.plansDir)
  logger.info(`Plano salvo: ${planPath}`)

  await applyEditPlan(plan, config)
}
