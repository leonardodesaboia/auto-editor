import { getVideoInfo, getAvgVolume } from '../ffmpeg/videoInfo.js'
import { logger } from '../utils/logger.js'
import type { VideoInfo } from '../config/types.js'

export async function analyzeVideo(filePath: string): Promise<VideoInfo> {
  const info = await getVideoInfo(filePath)
  const avgVolume = await getAvgVolume(filePath)
  const result: VideoInfo = { ...info, avgVolume }

  logger.info(`Duração: ${result.duration.toFixed(1)}s`)
  logger.info(`Resolução: ${result.width}×${result.height} (${result.ratio}) @ ${result.fps}fps`)
  logger.info(`Áudio: ${result.hasAudio ? `sim (${avgVolume?.toFixed(1) ?? '?'} dB)` : 'não'}`)

  return result
}
