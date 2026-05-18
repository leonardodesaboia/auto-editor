import { execa } from 'execa'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { validateConfig } from '../utils/videoConfig.js'
import { parseSrtFile } from '../utils/parseSrt.js'
import { PRESETS } from '../presets/formats.js'
import type { VideoConfig } from '../utils/videoConfig.js'

async function checkFFmpeg(): Promise<void> {
  try {
    await execa('ffmpeg', ['-version'])
  } catch {
    throw new Error(
      'FFmpeg não encontrado no PATH.\n' +
      'Instale em: https://www.gyan.dev/ffmpeg/builds/ (Windows)\n' +
      'Adicione o caminho bin/ ao PATH do sistema e reinicie o terminal.'
    )
  }
}

async function getVideoDuration(inputPath: string): Promise<number> {
  const { stdout } = await execa('ffprobe', [
    '-v', 'quiet',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    inputPath,
  ])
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

  const { default: config } = await import(configPath) as { default: VideoConfig }
  validateConfig(config)

  if (!existsSync(config.input)) {
    throw new Error(`Arquivo de entrada não encontrado: ${config.input}`)
  }

  await checkFFmpeg()

  mkdirSync('temp', { recursive: true })
  mkdirSync('output', { recursive: true })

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

  await execa('ffmpeg', [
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
    'temp/processed.mp4',
  ], { stderr: 'inherit' })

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

  writeFileSync('temp/metadata.json', JSON.stringify(metadata, null, 2))

  console.log(`✅  temp/processed.mp4 gerado (${durationInFrames} frames a ${format.fps}fps)`)
  if (captions.length > 0) {
    console.log(`📝  ${captions.length} cues de legenda carregados`)
  }
  console.log('▶️   Rode "npm run dev" para pré-visualizar ou "npm run render" para exportar')
}

prepare().catch((err: Error) => {
  console.error('❌  Erro:', err.message)
  process.exit(1)
})
