# Auto-Editor — CLAUDE.md

Projeto local de edição automática de vídeos para redes sociais. Stack: Node.js + TypeScript + FFmpeg + Remotion.

## Dois modos de uso

### Modo automático (principal)
```bash
npm run auto            # processa todos os vídeos em input/
npm run auto:vertical   # força 9:16
npm run auto:square     # força 1:1
npm run auto:youtube    # força 16:9
npm run analyze         # gera planos sem renderizar
npm run render:plans    # renderiza a partir dos planos em plans/
npm run clean           # limpa temp/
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
      6. exportFinal
  → output/*-final.mp4
```

## Estrutura de pastas

```
src/
  index.ts              ← CLI entry point
  auto/                 ← pipeline automático
    autoEdit.ts         ← orquestra um vídeo
    batchProcess.ts     ← processa todos em input/
    analyzeVideo.ts     ← ffprobe wrapper
    detectSilence.ts    ← silencedetect → SilenceSegment[]
    generateEditPlan.ts ← cria EditPlan JSON
    applyEditPlan.ts    ← executa todos os passos FFmpeg
  ffmpeg/               ← wrappers FFmpeg baixo nível
    ffmpegRunner.ts     ← execa wrapper (lê FFMPEG_PATH do .env)
    videoInfo.ts        ← ffprobe queries
    audioTools.ts       ← normalizeAudio, mixMusic, findMusicFile
    renderTools.ts      ← concatSegments, resizeAndCrop, exportFinal
    subtitleTools.ts    ← burnSubtitles
  transcription/        ← integração Whisper (opcional)
  config/
    types.ts            ← interfaces: VideoInfo, EditPlan, AutoVideoConfig, etc.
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
```

## Configuração do usuário

- **Modo automático:** `auto-video.config.ts` na raiz
- **Modo manual:** `video.config.ts` na raiz
- **FFmpeg path:** `.env` com `FFMPEG_PATH=C:\caminho\para\ffmpeg\bin`

## Variáveis de ambiente

```
FFMPEG_PATH=C:\Users\User\Downloads\ffmpeg-master-latest-win64-gpl-shared\bin
```

Carregado via `dotenv/config` em `ffmpegRunner.ts` e `src/index.ts`.

## Tipos principais

```ts
// src/config/types.ts
VideoInfo       // resultado do ffprobe: duration, width, height, fps, ratio, etc.
SilenceSegment  // { start, end, duration } em segundos
EditSegment     // { start, end } trechos a MANTER
EditPlan        // plano completo: segments, format, template, music, captions, etc.
AutoVideoConfig // configuração global do modo automático
```

## Detecção de silêncio

Usa `ffmpeg silencedetect`. O threshold padrão é `-35dB` mas vídeos do WhatsApp têm ruído de fundo comprimido — ajustar para `-28` ou `-25` em `auto-video.config.ts`:

```ts
silenceThreshold: -28,
minSilenceDuration: 0.4,
```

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
npm test
```

42 testes unitários em `tests/`. Cobrem: `parseSilenceOutput`, `silencesToSegments`, `selectTemplate`, `selectCropStrategy`, `titleFromFilename`, `stemName`, `outputPath`.

## Regras para Claude

- Nunca modificar arquivos em `input/`, `output/`, `plans/` sem permissão.
- Nunca commitar sem permissão explícita.
- `runFFmpeg` lança erro por padrão se FFmpeg retornar exit code != 0. Usar `{ silent: true }` apenas para comandos que retornam 1 por design (silencedetect, volumedetect).
- `blur-background` em `resizeAndCrop` usa `-filter_complex` + `-map '[out]'` — não `-vf`.
- Remotion e o pipeline automático são fluxos completamente separados.
- O modo manual usa `public/processed.mp4`; o modo automático usa `temp/` para intermediários.
