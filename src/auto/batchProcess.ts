import { logger } from '../utils/logger.js'
import { scanVideoFiles } from '../utils/fileScanner.js'
import { autoEdit } from './autoEdit.js'
import type { AutoVideoConfig, FormatPreset } from '../config/types.js'

export async function batchProcess(
  config: AutoVideoConfig,
  forceFormat?: FormatPreset
): Promise<void> {
  const videos = scanVideoFiles(config.inputDir)

  if (videos.length === 0) {
    logger.warn(`Nenhum vídeo encontrado em "${config.inputDir}/"`)
    return
  }

  logger.info(`${videos.length} vídeo(s) encontrado(s) em ${config.inputDir}/`)

  let ok = 0
  let failed = 0

  for (const videoPath of videos) {
    try {
      await autoEdit(videoPath, config, forceFormat)
      ok++
    } catch (err: any) {
      logger.error(`Falha ao processar ${videoPath}: ${err?.message ?? err}`)
      failed++
    }
  }

  logger.summary(ok, failed)
}
