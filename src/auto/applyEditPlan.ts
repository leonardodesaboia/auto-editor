import { existsSync, unlinkSync, readFileSync, writeFileSync } from 'fs'
import { ensureDir, stemName, tempPath } from '../utils/pathUtils.js'
import { logger } from '../utils/logger.js'
import { concatSegments, resizeAndCrop, exportFinal, FORMAT_DIMS } from '../ffmpeg/renderTools.js'
import { normalizeAudio, mixMusic } from '../ffmpeg/audioTools.js'
import { burnSubtitles, burnAssSubtitles } from '../ffmpeg/subtitleTools.js'
import { applyOverlays } from '../ffmpeg/overlayTools.js'
import { applyEffects } from '../ffmpeg/effectTools.js'
import { convertSrtToAss } from '../transcription/srtToAss.js'
import type { EditPlan, AutoVideoConfig } from '../config/types.js'

export async function applyEditPlan(
  plan: EditPlan,
  config: AutoVideoConfig
): Promise<void> {
  const { tempDir } = config
  ensureDir(tempDir)
  ensureDir(config.outputDir)

  const tempCut     = tempPath(tempDir, plan.input, 'cut')
  const tempResize  = tempPath(tempDir, plan.input, 'resize')
  const tempNorm    = tempPath(tempDir, plan.input, 'norm')
  const tempFx      = tempPath(tempDir, plan.input, 'fx')
  const tempMusic   = tempPath(tempDir, plan.input, 'music')
  const tempSub     = tempPath(tempDir, plan.input, 'sub')
  const tempOverlay = tempPath(tempDir, plan.input, 'overlay')
  const tempAss     = tempPath(tempDir, plan.input, 'captions', 'ass')

  const overlays = plan.overlays ?? []
  const effects = plan.effects ?? []
  const captionStyle = plan.captionStyle ?? null

  const cleanup = (...paths: string[]) => {
    for (const p of paths) {
      try { if (existsSync(p)) unlinkSync(p) } catch {}
    }
  }

  try {
    logger.info('Aplicando cortes...')
    await concatSegments(plan.input, plan.segments, tempCut)

    logger.info(`Redimensionando para ${plan.format} (${plan.cropStrategy})...`)
    await resizeAndCrop(tempCut, tempResize, plan.format, plan.cropStrategy, config.exportCRF)
    cleanup(tempCut)

    logger.info('Normalizando áudio...')
    await normalizeAudio(tempResize, tempNorm)
    cleanup(tempResize)

    let current = tempNorm

    if (effects.length > 0) {
      logger.info(`Aplicando efeitos visuais (${effects.length})...`)
      await applyEffects(current, effects, plan.editedDuration, tempFx, config.exportCRF)
      cleanup(current)
      current = tempFx
    }

    if (plan.music && existsSync(plan.music)) {
      logger.info(`Adicionando música: ${plan.music}`)
      await mixMusic(current, plan.music, tempMusic, plan.videoVolume, plan.musicVolume, plan.editedDuration)
      cleanup(current)
      current = tempMusic
    }

    if (plan.captions && plan.captionFile && existsSync(plan.captionFile)) {
      if (captionStyle) {
        logger.info(`Aplicando legendas animadas (${captionStyle.animation})...`)
        const srtContent = readFileSync(plan.captionFile, 'utf-8')
        const { w, h } = FORMAT_DIMS[plan.format]
        const assContent = convertSrtToAss(srtContent, captionStyle, w, h)
        writeFileSync(tempAss, assContent, 'utf-8')
        await burnAssSubtitles(current, tempAss, tempSub, config.exportCRF)
        cleanup(tempAss)
      } else {
        logger.info('Aplicando legendas...')
        await burnSubtitles(current, plan.captionFile, tempSub)
      }
      cleanup(current)
      current = tempSub
    }

    if (overlays.length > 0) {
      logger.info(`Aplicando ${overlays.length} overlay(s)...`)
      await applyOverlays(current, overlays, plan.editedDuration, tempOverlay, config.exportCRF)
      cleanup(current)
      current = tempOverlay
    }

    logger.info(`Exportando para ${plan.output}...`)
    await exportFinal(current, plan.output, config.exportCRF)
    cleanup(current)

    logger.success(`Concluído: ${plan.output}`)
    logger.info(`Duração: ${plan.originalDuration.toFixed(1)}s → ${plan.editedDuration.toFixed(1)}s`)
    plan.analysisNotes.forEach((note) => logger.info(note))
  } catch (err) {
    cleanup(tempCut, tempResize, tempNorm, tempFx, tempMusic, tempSub, tempOverlay, tempAss)
    throw err
  }
}
