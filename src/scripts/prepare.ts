import 'dotenv/config'
import { execa } from 'execa'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { pathToFileURL } from 'url'
import { validateConfig } from '../utils/videoConfig.js'
import { parseSrtFile } from '../utils/parseSrt.js'
import { PRESETS } from '../presets/formats.js'
import type { VideoConfig } from '../utils/videoConfig.js'

const FFMPEG_BIN = process.env.FFMPEG_PATH ?? ''
const ffmpeg = FFMPEG_BIN ? `${FFMPEG_BIN}\\ffmpeg.exe` : 'ffmpeg'
const ffprobe = FFMPEG_BIN ? `${FFMPEG_BIN}\\ffprobe.exe` : 'ffprobe'
const EXECA_OPTS = { shell: false as const }

async function checkFFmpeg(): Promise<void> {
  try {
    await execa(ffmpeg, ['-version'], EXECA_OPTS)
  } catch (err: any) {
    throw new Error(
      `FFmpeg não encontrado no PATH. Erro interno: ${err.message}\n` +
      'Instale em: https://www.gyan.dev/ffmpeg/builds/ (Windows)\n' +
      'Adicione o caminho bin/ ao PATH do sistema e reinicie o terminal.'
    )
  }
}

async function getVideoDuration(inputPath: string): Promise<number> {
  const { stdout } = await execa(ffprobe, [
    '-v', 'quiet',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    inputPath,
  ], EXECA_OPTS)
  const duration = parseFloat(stdout.trim())
  if (isNaN(duration)) throw new Error('Não foi possível determinar a duração do vídeo')
  return duration
}

async function prepare(): Promise<void> {
  console.log('🔍  Lendo configuração...')

  const configPath = resolve(process.cwd(), 'video.config.ts')
  if (!existsSync(configPath)) {
    throw new Error('video.config.ts não encontrado. Crie o arquivo de configuração.')
  }

  const { default: config } = await import(pathToFileURL(configPath).href) as { default: VideoConfig }
  validateConfig(config)

  if (!existsSync(config.input)) {
    throw new Error(`Arquivo de entrada não encontrado: ${config.input}`)
  }

  await checkFFmpeg()

  mkdirSync('temp', { recursive: true })
  mkdirSync('output', { recursive: true })
  mkdirSync('public', { recursive: true })

  const duration = await getVideoDuration(config.input)
  const format = PRESETS[config.preset]
  const trimStart = config.trim?.start ?? 0
  const trimEnd = config.trim?.end ?? duration

  if (trimEnd > duration) {
    throw new Error(`trim.end (${trimEnd}s) excede a duração do vídeo (${duration.toFixed(2)}s)`)
  }

  const processingDuration = trimEnd - trimStart

  console.log(`⚙️   Processando vídeo (${processingDuration.toFixed(1)}s → ${format.width}×${format.height})...`)

  const scaleFilter = `scale=${format.width}:${format.height}:force_original_aspect_ratio=increase,crop=${format.width}:${format.height}`

  await execa(ffmpeg, [
    '-ss', String(trimStart),
    '-i', config.input,
    '-t', String(processingDuration),
    '-vf', scaleFilter,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-y',
    'public/processed.mp4',
  ], { ...EXECA_OPTS, stderr: 'inherit' })

  const durationInFrames = Math.round(processingDuration * format.fps)

  const captions = config.captions?.enabled && config.captions.file
    ? parseSrtFile(config.captions.file)
    : []

  const metadata = {
    durationSeconds: processingDuration,
    durationInFrames,
    fps: format.fps,
    width: format.width,
    height: format.height,
    captions,
  }

  const metadataJson = JSON.stringify(metadata, null, 2)
  writeFileSync('temp/metadata.json', metadataJson)
  writeFileSync('public/metadata.json', metadataJson)

  console.log(`✅  public/processed.mp4 gerado (${durationInFrames} frames a ${format.fps}fps)`)
  if (captions.length > 0) {
    console.log(`📝  ${captions.length} cues de legenda carregados`)
  }
  console.log('▶️   Rode "npm run dev" para pré-visualizar ou "npm run render" para exportar')
}

prepare().catch((err: Error) => {
  console.error('❌  Erro:', err.message)
  process.exit(1)
})
