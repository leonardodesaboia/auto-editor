import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { pathToFileURL } from 'url'
import { validateConfig, resolveTextStyle } from '../utils/videoConfig.js'
import { PRESETS } from '../presets/formats.js'
import type { VideoConfig } from '../utils/videoConfig.js'
import type { VideoCompositionProps } from '../remotion/VideoComposition.js'
import type { PresetName } from '../presets/formats.js'

async function render(): Promise<void> {
  const configPath = resolve(process.cwd(), 'video.config.ts')
  if (!existsSync(configPath)) {
    throw new Error('video.config.ts não encontrado.')
  }

  const { default: config } = await import(pathToFileURL(configPath).href) as { default: VideoConfig }
  validateConfig(config)

  const presetArg = process.argv[2] as PresetName | undefined
  const presetName: PresetName = presetArg && PRESETS[presetArg] ? presetArg : config.preset
  const format = PRESETS[presetName]

  const metadataPath = resolve(process.cwd(), 'temp/metadata.json')
  if (!existsSync(metadataPath)) {
    throw new Error(
      'temp/metadata.json não encontrado.\n' +
      'Rode "npm run preprocess" antes de renderizar.'
    )
  }

  const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'))

  if (!metadata.durationInFrames || metadata.durationInFrames <= 0) {
    throw new Error(
      'temp/metadata.json inválido ou corrompido.\n' +
      'Rode "npm run preprocess" novamente para regenerar.'
    )
  }

  const inputProps: VideoCompositionProps = {
    durationInFrames: metadata.durationInFrames,
    videoVolume: config.videoVolume ?? 1,
    title: config.title,
    subtitle: config.subtitle,
    bottomText: config.bottomText,
    captionsEnabled: config.captions?.enabled ?? false,
    captions: metadata.captions ?? [],
    musicSrc: config.music?.file,
    musicVolume: config.music?.volume ?? 0.3,
    textStyle: resolveTextStyle(config.textStyle),
  }

  console.log(`📦  Bundling composição (pode demorar ~30s na primeira vez)...`)

  const bundled = await bundle({
    entryPoint: resolve(process.cwd(), 'src/remotion/Root.tsx'),
    onProgress: (p) => {
      process.stdout.write(`\r   Bundle: ${p}%`)
    },
  })

  console.log(`\n🎬  Selecionando composição: ${format.compositionId}`)

  const composition = await selectComposition({
    serveUrl: bundled,
    id: format.compositionId,
    inputProps: inputProps as any,
  })

  const outputPath = config.output

  console.log(`🎥  Renderizando ${format.width}×${format.height} → ${outputPath}`)

  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps: inputProps as any,
    onProgress: ({ progress }) => {
      const pct = Math.round(progress * 100)
      process.stdout.write(`\r   Progresso: ${pct}%`)
    },
  })

  console.log(`\n✅  Vídeo salvo em: ${outputPath}`)
}

render().catch((err: Error) => {
  console.error('❌  Erro:', err.message)
  process.exit(1)
})
