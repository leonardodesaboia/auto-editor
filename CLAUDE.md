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
      4. applyEffects (color grading + zoom por preset)
      5. mixMusic (amix + fade in/out)
      6. burnSubtitles/burnAssSubtitles (subtitles filter)
      7. applyOverlays (overlay filter com scale + enable='between(t,...)')
      8. exportFinal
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
    generateEditPlan.ts ← cria EditPlan JSON (resolve preset: overlays, captions, effects)
    applyEditPlan.ts    ← executa todos os passos FFmpeg
    mergeInputs.ts      ← buildMergeFilter + mergeVideos (N inputs → 1 arquivo)
  ffmpeg/               ← wrappers FFmpeg baixo nível
    ffmpegRunner.ts     ← execa wrapper (lê FFMPEG_PATH do .env, cross-platform)
    videoInfo.ts        ← ffprobe queries
    audioTools.ts       ← normalizeAudio, mixMusic, findMusicFile
    renderTools.ts      ← concatSegments, resizeAndCrop, exportFinal, FORMAT_DIMS (exportado)
    subtitleTools.ts    ← burnSubtitles, burnAssSubtitles
    overlayTools.ts     ← applyOverlays (imagens sobre o vídeo com scale + timing)
    effectTools.ts      ← applyEffects (color grading + zoom)
  presets/
    formats.ts          ← FormatPreset para Remotion (modo manual)
    overlays.ts         ← resolveTime, positionToFFmpeg, filterActiveOverlays, buildOverlayFilterComplex
    effects.ts          ← filterActiveEffects, buildColorFilter, buildZoomFilter, buildEffectVf
  transcription/        ← integração Whisper (opcional)
    transcribe.ts       ← transcribeVideo (orquestra Whisper)
    whisper.ts          ← isWhisperAvailable, runWhisper
    srtGenerator.ts     ← srtPathForVideo
    srtToAss.ts         ← parseSrtEntries, colorToAss, buildAnimationTag, convertSrtToAss
  config/
    types.ts            ← interfaces: VideoInfo, EditPlan, AutoVideoConfig, OverlayConfig, CaptionStyle, EffectConfig, etc.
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
VideoInfo        // resultado do ffprobe: duration, width, height, fps, ratio, etc.
SilenceSegment   // { start, end, duration } em segundos
EditSegment      // { start, end } trechos a MANTER
EditPlan         // plano completo: segments, format, template, music, captions, overlays, effects, etc.
AutoVideoConfig  // configuração global (inclui activePreset, presets, overlayWidth/Height)
OverlayConfig    // { image, position, from, to, width?, height? }
CaptionStyle     // { animation, fadeInMs, fadeOutMs, fontSize, fontColor, bold, outline, marginV, background, position }
ColorEffect      // { type:'color', from, to, brightness?, contrast?, saturation?, gamma? }
ZoomEffect       // { type:'zoom', from, to, factor }
EffectConfig     // ColorEffect | ZoomEffect
PresetConfig     // { overlays, captions?, effects? }
OverlayTime      // number | 'start' | 'end' (negativo = relativo ao fim)
```

## Sistema de Presets — config completa

```ts
const config: Partial<AutoVideoConfig> = {
  activePreset: 'reels-padrao',
  overlayWidth: 500,    // tamanho padrão dos overlays (px)
  overlayHeight: 200,
  presets: {
    'reels-padrao': {
      // Fase 1: overlays de imagem
      overlays: [
        { image: 'assets/overlays/logo.png', position: 'top-right', from: 0, to: 5 },
        { image: 'assets/overlays/cta.png',  position: 'top-center', from: -4, to: 'end' },
        // width/height por overlay sobrescreve o padrão global
      ],
      // Fase 2: legendas animadas (requer captions: true + Whisper)
      captions: {
        animation: 'fade',    // 'fade' | 'pop' | 'slide-up'
        fadeInMs: 200,
        fadeOutMs: 200,
        fontSize: 48,
        fontColor: 'white',   // 'white' | 'yellow' | 'black' | '#RRGGBB'
        bold: true,
        outline: 2,
        marginV: 60,
        background: true,
        position: 'bottom',   // 'bottom' | 'top' | 'middle'
      },
      // Fase 3a: color grading + zoom
      effects: [
        { type: 'color', from: 0, to: -1, brightness: 0.05, contrast: 1.1, saturation: 1.2 },
        { type: 'zoom',  from: 0, to: 3,  factor: 1.15 },
      ],
    }
  }
}
```

## Timing dos efeitos (overlays, captions, effects)

| Valor | Significado |
|-------|-------------|
| `0` ou `'start'` | Início do vídeo |
| `N` (positivo) | Segundo N a partir do início |
| `-N` (negativo) | N segundos antes do fim |
| `'end'` | Fim do vídeo |

## Fase 3a — Color Grading + Zoom (status)

- [x] Tipos `ColorEffect`, `ZoomEffect`, `EffectConfig` em `types.ts`
- [x] `filterActiveEffects`, `buildColorFilter`, `buildZoomFilter`, `buildEffectVf` em `src/presets/effects.ts`
- [x] `applyEffects` em `src/ffmpeg/effectTools.ts`
- [x] Wire `resolvePresetEffects` em `generateEditPlan.ts`
- [x] Etapa `applyEffects` em `applyEditPlan.ts` (entre normalizeAudio e mixMusic)

Observação de compatibilidade: o zoom não usa `enable=` em `scale`, porque isso falha no FFmpeg 4.4. A implementação atual usa expressões por frame com `eval=frame`, compatíveis com Ubuntu 22.04 / FFmpeg 4.4.x.

Ver plano completo em `docs/superpowers/plans/2026-05-18-presets-effects.md`.

## Fase 3b — Velocidade

Não iniciada. Requer segmentação (trim + setpts + atempo + concat), diferente de color/zoom que usam filtros simples.

## Detecção de silêncio

Usa `ffmpeg silencedetect`. Threshold padrão `-35dB` mas WhatsApp tem ruído comprimido — ajustar:

```ts
silenceThreshold: -28,
minSilenceDuration: 0.4,
```

## Merge de vídeos

`mergeVideos` em `src/auto/mergeInputs.ts`:
- Todos com áudio: `concat=n=N:v=1:a=1`
- Algum sem áudio: `concat=n=N:v=1:a=0`
- 1 vídeo: processa diretamente sem merge
- 0 vídeos: avisa e sai

## Crop strategies

| Situação | Estratégia |
|----------|-----------|
| 16:9 → vertical | `blur-background` (fundo desfocado) |
| 9:16 → vertical | `center-crop` |
| Manual | Defina `cropStrategy` no config |

`blur-background` usa `-filter_complex` (não `-vf`) porque referencia `[0:v]` duas vezes.

## Remotion Studio (modo manual)

O Studio só funciona DEPOIS de `npm run preprocess`. Lê `public/processed.mp4`. O modo automático NÃO usa Remotion.

## Testes

```bash
npm test        # 104 testes unitários
npm run typecheck  # verifica tipos TypeScript
```

Cobrem: `parseSilenceOutput`, `silencesToSegments`, `selectTemplate`, `selectCropStrategy`, `generateEditPlan`, `pathUtils`, `buildMergeFilter`, `resolveTime`, `positionToFFmpeg`, `filterActiveOverlays`, `buildOverlayFilterComplex`, `parseSrtEntries`, `colorToAss`, `buildAnimationTag`, `convertSrtToAss`, `filterActiveEffects`, `buildColorFilter`, `buildZoomFilter`, `buildEffectVf`.

## Regras para Claude

- Nunca modificar arquivos em `input/`, `output/`, `plans/` sem permissão.
- Nunca commitar sem permissão explícita.
- `runFFmpeg` lança erro por padrão se exit code != 0. Usar `{ silent: true }` apenas para silencedetect e volumedetect.
- `blur-background` em `resizeAndCrop` usa `-filter_complex` + `-map '[out]'` — não `-vf`.
- Remotion e pipeline automático são fluxos completamente separados.
- Sempre rodar `npm test && npm run typecheck` ao modificar TypeScript — vitest não verifica tipos.
- `buildOverlayFilterComplex` recebe overlays **já filtrados** por `filterActiveOverlays`.
- `buildEffectVf` recebe effects **já filtrados** por `filterActiveEffects`.
- `buildZoomFilter` usa expressões por frame com `eval=frame`; evitar `enable=` no `scale`, porque quebra em FFmpeg 4.4.x.
- `burnAssSubtitles` usa `subtitles='path'` SEM `force_style` — o ASS tem os estilos embutidos.
- `FORMAT_DIMS` é exportado de `renderTools.ts` — usar para obter resolução do formato.
- `applyEditPlan` precisa tolerar planos antigos carregados via `--from-plans`; usar fallback para `plan.overlays`, `plan.effects` e `plan.captionStyle` ausentes.
