# Auto-Editor — CLAUDE.md

Projeto local de edição automática de vídeos para redes sociais. Stack: Node.js + TypeScript + FFmpeg + Remotion.

## Dois modos de uso

### Modo automático (principal)
```bash
npm run auto            # processa todos os vídeos em input/
npm run auto:vertical   # força 9:16
npm run auto:square     # força 1:1
npm run auto:youtube    # força 16:9
npm run merge           # junta todos os vídeos de input/ em um só e processa
npm run merge:vertical  # merge + força 9:16
npm run merge:square    # merge + força 1:1
npm run merge:youtube   # merge + força 16:9
npm run analyze         # gera planos sem renderizar
npm run render:plans    # renderiza a partir dos planos em plans/
npm run clean           # limpa temp/
npm run typecheck       # verifica tipos TypeScript sem compilar
```

### Modo manual (Remotion)
```bash
npm run preprocess      # FFmpeg: corta e redimensiona → public/processed.mp4
npm run dev             # Remotion Studio no browser (localhost:3000)
npm run render          # exporta vídeo final via Remotion
```

## Pipeline automático

```
input/*.mp4
  → analyzeVideo (ffprobe)
  → detectSilence (ffmpeg silencedetect)
  → transcribeVideo (Whisper opcional, fallback gracioso)
  → findMusicFile (assets/music/ aleatório)
  → generateEditPlan → plans/*.json
  → applyEditPlan:
      1. concatSegments (filter_complex trim+concat)
      2. resizeAndCrop (blur-background ou center-crop)
      3. normalizeAudio (loudnorm EBU R128)
      4. mixMusic (amix + fade in/out)
      5. burnSubtitles (subtitles filter)
      6. applyOverlays (overlay filter com enable='between(t,...)')
      7. exportFinal
  → output/*-final.mp4
```

### Pipeline merge

```
input/*.mp4 (vários)
  → mergeVideos (filter_complex concat de N inputs) → temp/merged.mp4
  → autoEdit(temp/merged.mp4) → pipeline normal acima
```

## Estrutura de pastas

```
src/
  index.ts              ← CLI entry point (flags: --merge, --analyze-only, --from-plans)
  auto/                 ← pipeline automático
    autoEdit.ts         ← orquestra um vídeo
    batchProcess.ts     ← processa todos em input/
    analyzeVideo.ts     ← ffprobe wrapper
    detectSilence.ts    ← silencedetect → SilenceSegment[]
    generateEditPlan.ts ← cria EditPlan JSON (inclui resolvePresetOverlays)
    applyEditPlan.ts    ← executa todos os passos FFmpeg
    mergeInputs.ts      ← buildMergeFilter + mergeVideos (N inputs → 1 arquivo)
  ffmpeg/               ← wrappers FFmpeg baixo nível
    ffmpegRunner.ts     ← execa wrapper (lê FFMPEG_PATH do .env, cross-platform)
    videoInfo.ts        ← ffprobe queries
    audioTools.ts       ← normalizeAudio, mixMusic, findMusicFile
    renderTools.ts      ← concatSegments, resizeAndCrop, exportFinal
    subtitleTools.ts    ← burnSubtitles
    overlayTools.ts     ← applyOverlays (imagens sobre o vídeo com timing)
  presets/
    formats.ts          ← FormatPreset para Remotion (modo manual)
    overlays.ts         ← resolveTime, positionToFFmpeg, filterActiveOverlays, buildOverlayFilterComplex
  transcription/        ← integração Whisper (opcional)
  config/
    types.ts            ← interfaces: VideoInfo, EditPlan, AutoVideoConfig, OverlayConfig, etc.
    defaultConfig.ts    ← defaults do AutoVideoConfig
  utils/
    fileScanner.ts      ← scanVideoFiles
    logger.ts           ← logger com emojis
    pathUtils.ts        ← stemName, titleFromFilename, ensureDir, outputPath, tempPath
  remotion/             ← modo manual
    Root.tsx            ← entry point Remotion (requer registerRoot)
    VideoComposition.tsx
    components/         ← VideoLayer, TitleOverlay, Captions, BackgroundMusic
    templates/          ← CleanTemplate, ReelsTemplate, EducationalTemplate
  scripts/              ← modo manual
    prepare.ts          ← FFmpeg preprocess → public/processed.mp4
    render.ts           ← renderização programática via @remotion/renderer
docs/
  superpowers/
    specs/              ← design docs de features
    plans/              ← planos de implementação
```

## Configuração do usuário

- **Modo automático:** `auto-video.config.ts` na raiz
- **Modo manual:** `video.config.ts` na raiz
- **FFmpeg path:** `.env` com `FFMPEG_PATH=/caminho/para/ffmpeg/bin` (Linux) ou `FFMPEG_PATH=C:\caminho\para\ffmpeg\bin` (Windows)

## Variáveis de ambiente

```
# Linux (FFmpeg instalado via apt: sudo apt install ffmpeg)
# Sem .env necessário — usa ffmpeg do PATH automaticamente

# Windows
FFMPEG_PATH=C:\Users\User\Downloads\ffmpeg-master-latest-win64-gpl-shared\bin
```

Carregado via `dotenv/config` em `ffmpegRunner.ts` e `src/index.ts`. O `ffmpegRunner.ts` detecta o SO automaticamente (`platform() === 'win32'`) e usa `ffmpeg.exe` no Windows ou `ffmpeg` no Linux.

## Tipos principais

```ts
// src/config/types.ts
VideoInfo       // resultado do ffprobe: duration, width, height, fps, ratio, etc.
SilenceSegment  // { start, end, duration } em segundos
EditSegment     // { start, end } trechos a MANTER
EditPlan        // plano completo: segments, format, template, music, captions, overlays, etc.
AutoVideoConfig // configuração global do modo automático (inclui activePreset, presets)
OverlayConfig   // { image, position, from, to } — overlay de imagem com timing
PresetConfig    // { overlays: OverlayConfig[] } — preset nomeado
OverlayPosition // 'top-left' | 'top-right' | 'top-center' | 'bottom-left' | 'bottom-right' | 'bottom-center' | 'center'
OverlayTime     // number | 'start' | 'end' (negativo = relativo ao fim)
```

## Sistema de Presets (Fase 1 — Overlays de Imagem)

Presets nomeados definidos em `auto-video.config.ts`. O preset ativo é aplicado automaticamente no pipeline.

```ts
const config: Partial<AutoVideoConfig> = {
  activePreset: 'reels-padrao',   // null = sem preset
  presets: {
    'reels-padrao': {
      overlays: [
        { image: 'assets/overlays/logo.png', position: 'bottom-right', from: 0, to: 5 },
        { image: 'assets/overlays/cta.png',  position: 'bottom-center', from: -4, to: 'end' },
      ]
    }
  }
}
```

**Timing de overlays:**
- Número positivo → segundos a partir do início
- Número negativo → segundos antes do fim (`-4` = 4s antes do fim)
- `'start'` → segundo 0
- `'end'` → fim do vídeo

**Posições:** `top-left`, `top-right`, `top-center`, `bottom-left`, `bottom-right`, `bottom-center`, `center` (margem fixa de 20px)

**Imagens:** coloque em `assets/overlays/`. PNG com transparência funciona corretamente.

## Detecção de silêncio

Usa `ffmpeg silencedetect`. O threshold padrão é `-35dB` mas vídeos do WhatsApp têm ruído de fundo comprimido — ajustar para `-28` ou `-25` em `auto-video.config.ts`:

```ts
silenceThreshold: -28,
minSilenceDuration: 0.4,
```

## Merge de vídeos

`mergeVideos` em `src/auto/mergeInputs.ts` usa `filter_complex` com N inputs:
- Se todos os vídeos têm áudio: `concat=n=N:v=1:a=1`
- Se algum não tem áudio: `concat=n=N:v=1:a=0` (áudio descartado de todos)
- 1 vídeo em `input/`: avisa e processa diretamente sem merge
- 0 vídeos: avisa e sai

## Crop strategies

| Situação | Estratégia |
|----------|-----------|
| 16:9 → vertical (9:16) | `blur-background` (fundo desfocado) |
| 9:16 → vertical | `center-crop` |
| Qualquer → manual | Defina `cropStrategy` no config |

`blur-background` usa `-filter_complex` (não `-vf`) porque referencia `[0:v]` duas vezes.

## Remotion Studio (modo manual)

O Studio só funciona DEPOIS de `npm run preprocess`. Ele lê `public/processed.mp4` via `staticFile()`. O modo automático NÃO usa Remotion — é FFmpeg puro.

## Testes

```bash
npm test        # 69 testes unitários
npm run typecheck  # verifica tipos TypeScript
```

Testes em `tests/`. Cobrem: `parseSilenceOutput`, `silencesToSegments`, `selectTemplate`, `selectCropStrategy`, `titleFromFilename`, `stemName`, `outputPath`, `buildMergeFilter`, `resolveTime`, `positionToFFmpeg`, `filterActiveOverlays`, `buildOverlayFilterComplex`.

## Regras para Claude

- Nunca modificar arquivos em `input/`, `output/`, `plans/` sem permissão.
- Nunca commitar sem permissão explícita.
- `runFFmpeg` lança erro por padrão se FFmpeg retornar exit code != 0. Usar `{ silent: true }` apenas para comandos que retornam 1 por design (silencedetect, volumedetect).
- `blur-background` em `resizeAndCrop` usa `-filter_complex` + `-map '[out]'` — não `-vf`.
- Remotion e o pipeline automático são fluxos completamente separados.
- O modo manual usa `public/processed.mp4`; o modo automático usa `temp/` para intermediários.
- Sempre rodar `npm test && npm run typecheck` ao modificar código TypeScript — o vitest não verifica tipos.
- `buildOverlayFilterComplex` recebe overlays **já filtrados** por `filterActiveOverlays` — não filtra internamente.
- Fases 2 (efeitos de texto) e 3 (zoom/speed/color grading) do sistema de presets ainda não foram implementadas.
