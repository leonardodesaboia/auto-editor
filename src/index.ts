import 'dotenv/config'
import { pathToFileURL } from 'url'
import { resolve, join } from 'path'
import { existsSync } from 'fs'
import { batchProcess } from './auto/batchProcess.js'
import { DEFAULT_CONFIG } from './config/defaultConfig.js'
import { ensureDir } from './utils/pathUtils.js'
import { logger } from './utils/logger.js'
import type { AutoVideoConfig, FormatPreset } from './config/types.js'

async function loadUserConfig(): Promise<Partial<AutoVideoConfig>> {
  const configPath = resolve(process.cwd(), 'auto-video.config.ts')
  if (!existsSync(configPath)) return {}
  try {
    const { default: userConfig } = await import(pathToFileURL(configPath).href)
    return userConfig ?? {}
  } catch {
    logger.warn('Erro ao carregar auto-video.config.ts — usando defaults.')
    return {}
  }
}

async function main() {
  const args = process.argv.slice(2)
  const analyzeOnly = args.includes('--analyze-only')
  const fromPlans = args.includes('--from-plans')
  const forceFormat = args.find((a) =>
    ['vertical', 'square', 'youtube'].includes(a)
  ) as FormatPreset | undefined

  const userConfig = await loadUserConfig()
  const config: AutoVideoConfig = { ...DEFAULT_CONFIG, ...userConfig }

  ensureDir(config.inputDir)
  ensureDir(config.outputDir)
  ensureDir(config.plansDir)
  ensureDir(config.tempDir)

  console.log('\n🎬  Auto-Video Editor\n')

  if (analyzeOnly) {
    logger.info('Modo: apenas análise (sem renderizar)')
    const { scanVideoFiles } = await import('./utils/fileScanner.js')
    const { analyzeVideo } = await import('./auto/analyzeVideo.js')
    const { detectSilence } = await import('./auto/detectSilence.js')
    const { generateEditPlan, saveEditPlan } = await import('./auto/generateEditPlan.js')
    const { findMusicFile } = await import('./ffmpeg/audioTools.js')

    const videos = scanVideoFiles(config.inputDir)
    if (videos.length === 0) {
      logger.warn(`Nenhum vídeo em "${config.inputDir}/"`)
      return
    }
    for (const video of videos) {
      logger.section(video.split(/[\\/]/).pop() ?? video)
      const info = await analyzeVideo(video)
      const silences = await detectSilence(video, config.silenceThreshold, config.minSilenceDuration)
      const musicFile = config.music ? findMusicFile('assets/music') : null
      const plan = generateEditPlan(info, silences, config, forceFormat, null, musicFile)
      const planPath = saveEditPlan(plan, config.plansDir)
      logger.success(`Plano salvo: ${planPath}`)
    }
    return
  }

  if (fromPlans) {
    logger.info('Modo: renderizar a partir dos planos existentes')
    const { readdirSync, readFileSync } = await import('fs')
    const { applyEditPlan } = await import('./auto/applyEditPlan.js')
    const planFiles = readdirSync(config.plansDir).filter((f) =>
      f.endsWith('-edit-plan.json')
    )
    if (planFiles.length === 0) {
      logger.warn(`Nenhum plano encontrado em "${config.plansDir}/"`)
      return
    }
    for (const file of planFiles) {
      const plan = JSON.parse(readFileSync(`${config.plansDir}/${file}`, 'utf-8'))
      logger.section(file)
      try {
        await applyEditPlan(plan, config)
      } catch (err: any) {
        logger.error(`Falha: ${err?.message}`)
      }
    }
    return
  }

  if (args.includes('--merge')) {
    logger.info('Modo: merge — juntando todos os vídeos de input/ em um só')
    const { scanVideoFiles } = await import('./utils/fileScanner.js')
    const { mergeVideos } = await import('./auto/mergeInputs.js')
    const { autoEdit } = await import('./auto/autoEdit.js')

    const videos = scanVideoFiles(config.inputDir)
    if (videos.length === 0) {
      logger.warn(`Nenhum vídeo em "${config.inputDir}/"`)
      return
    }
    if (videos.length === 1) {
      logger.warn('Apenas 1 vídeo encontrado — merge desnecessário, processando diretamente.')
      await autoEdit(videos[0], config, forceFormat)
      return
    }

    logger.info(`${videos.length} vídeos para juntar`)
    const mergedPath = join(config.tempDir, 'merged.mp4')
    await mergeVideos(videos, mergedPath)
    logger.success(`Merge concluído: ${mergedPath}`)

    await autoEdit(mergedPath, config, forceFormat)
    return
  }

  if (forceFormat) logger.info(`Formato forçado: ${forceFormat}`)
  await batchProcess(config, forceFormat)
}

main().catch((err) => {
  console.error('❌  Erro fatal:', err?.message ?? err)
  process.exit(1)
})
