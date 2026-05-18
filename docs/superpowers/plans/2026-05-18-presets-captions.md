# Presets — Legendas Animadas (Fase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar legendas animadas (fade, pop, slide-up) ao sistema de presets, convertendo SRT do Whisper para ASS com tags de animação e estilos configuráveis.

**Architecture:** Função pura `convertSrtToAss` em `src/transcription/srtToAss.ts` converte SRT→ASS com os estilos e animações do preset. `applyEditPlan` detecta `plan.captionStyle`, gera o `.ass` em `temp/`, e chama `burnAssSubtitles` (nova função sem `force_style`). Backward compatible: presets sem `captions` usam o `burnSubtitles` atual.

**Tech Stack:** ASS subtitle format, FFmpeg `subtitles` filter, TypeScript, vitest

---

## File Map

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| Modificar | `src/config/types.ts` | Adicionar `CaptionAnimation`, `CaptionPosition`, `CaptionStyle`; campo `captions?` em `PresetConfig`; campo `captionStyle` em `EditPlan` |
| Modificar | `src/ffmpeg/renderTools.ts` | Exportar `FORMAT_DIMS` |
| Criar | `src/transcription/srtToAss.ts` | `parseSrtEntries`, `colorToAss`, `buildAnimationTag`, `convertSrtToAss` |
| Criar | `tests/transcription/srtToAss.test.ts` | Testes unitários das funções puras |
| Modificar | `src/ffmpeg/subtitleTools.ts` | Adicionar `burnAssSubtitles` (sem `force_style`) |
| Modificar | `src/auto/generateEditPlan.ts` | `resolvePresetCaptionStyle` → inclui `captionStyle` no `EditPlan` |
| Modificar | `src/auto/applyEditPlan.ts` | Converter SRT→ASS quando `captionStyle` presente; chamar `burnAssSubtitles` |

---

## Task 1: Tipos e exportar FORMAT_DIMS

**Files:**
- Modify: `src/config/types.ts`
- Modify: `src/ffmpeg/renderTools.ts`

- [ ] **Step 1: Adicionar tipos em `src/config/types.ts`**

Após `export type OverlayTime = number | 'start' | 'end'`, adicionar:

```typescript
export type CaptionAnimation = 'fade' | 'pop' | 'slide-up'
export type CaptionPosition = 'bottom' | 'top' | 'middle'

export interface CaptionStyle {
  animation: CaptionAnimation
  fadeInMs: number
  fadeOutMs: number
  fontSize: number
  fontColor: string
  bold: boolean
  outline: number
  marginV: number
  background: boolean
  position: CaptionPosition
}
```

Em `PresetConfig`, adicionar campo opcional `captions`:

```typescript
export interface PresetConfig {
  overlays: OverlayConfig[]
  captions?: CaptionStyle
}
```

Em `EditPlan`, adicionar campo `captionStyle` após `captionFile`:

```typescript
  captionFile: string | null
  captionStyle: CaptionStyle | null   // ← adicionar esta linha
```

- [ ] **Step 2: Exportar `FORMAT_DIMS` em `src/ffmpeg/renderTools.ts`**

Mudar a linha:
```typescript
const FORMAT_DIMS: Record<FormatPreset, { w: number; h: number }> = {
```
Para:
```typescript
export const FORMAT_DIMS: Record<FormatPreset, { w: number; h: number }> = {
```

- [ ] **Step 3: Verificar compile e testes**

```bash
npm test && npx tsc --noEmit
```

Resultado esperado: TypeScript vai errar porque `EditPlan` agora exige `captionStyle` mas `generateEditPlan.ts` ainda não o inclui no return. Verificar o erro:

```
src/auto/generateEditPlan.ts: Property 'captionStyle' is missing...
```

Adicionar `captionStyle: null` ao return de `generateEditPlan` em `src/auto/generateEditPlan.ts` (o Task 3 vai substituir o `null` pela lógica real):

```typescript
    captionFile: captionFile ?? null,
    captionStyle: null,   // ← adicionar esta linha
```

Rodar de novo:
```bash
npm test && npx tsc --noEmit
```

Resultado esperado: 70 testes PASS, TypeScript limpo.

- [ ] **Step 4: Commit**

```bash
git add src/config/types.ts src/ffmpeg/renderTools.ts src/auto/generateEditPlan.ts
git commit -m "feat: add caption style types and export FORMAT_DIMS"
```

---

## Task 2: `srtToAss.ts` com TDD

**Files:**
- Create: `src/transcription/srtToAss.ts`
- Create: `tests/transcription/srtToAss.test.ts`

- [ ] **Step 1: Criar `tests/transcription/srtToAss.test.ts`**

```typescript
import { describe, it, expect } from 'vitest'
import {
  parseSrtEntries,
  colorToAss,
  buildAnimationTag,
  convertSrtToAss,
} from '../../src/transcription/srtToAss.js'
import type { CaptionStyle } from '../../src/config/types.js'

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,500
Olá, como vai?

2
00:00:03,800 --> 00:00:06,200
Hoje vou mostrar algo incrível.
`

const BASE_STYLE: CaptionStyle = {
  animation: 'fade',
  fadeInMs: 200,
  fadeOutMs: 200,
  fontSize: 18,
  fontColor: 'white',
  bold: true,
  outline: 2,
  marginV: 60,
  background: true,
  position: 'bottom',
}

describe('parseSrtEntries', () => {
  it('parseia 2 entradas corretamente', () => {
    const entries = parseSrtEntries(SAMPLE_SRT)
    expect(entries).toHaveLength(2)
    expect(entries[0].start).toBe('0:00:01.00')
    expect(entries[0].end).toBe('0:00:03.50')
    expect(entries[0].text).toBe('Olá, como vai?')
  })

  it('retorna array vazio para SRT vazio', () => {
    expect(parseSrtEntries('')).toEqual([])
    expect(parseSrtEntries('   ')).toEqual([])
  })

  it('parseia timestamp com milissegundos', () => {
    const entries = parseSrtEntries(SAMPLE_SRT)
    expect(entries[1].start).toBe('0:00:03.80')
    expect(entries[1].end).toBe('0:00:06.20')
  })
})

describe('colorToAss', () => {
  it("converte 'white' para ASS BGR", () => {
    expect(colorToAss('white')).toBe('&H00FFFFFF&')
  })

  it("converte 'yellow' para ASS BGR", () => {
    expect(colorToAss('yellow')).toBe('&H0000FFFF&')
  })

  it("converte 'black' para ASS BGR", () => {
    expect(colorToAss('black')).toBe('&H00000000&')
  })

  it('converte hex CSS #RRGGBB para ASS BGR', () => {
    expect(colorToAss('#FF0000')).toBe('&H000000FF&')  // vermelho
    expect(colorToAss('#00FF00')).toBe('&H0000FF00&')  // verde
    expect(colorToAss('#0000FF')).toBe('&H00FF0000&')  // azul
  })

  it('lança erro para cor inválida', () => {
    expect(() => colorToAss('invalid')).toThrow('Cor inválida')
  })
})

describe('buildAnimationTag', () => {
  it('fade: gera \\fad com fadeIn e fadeOut', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'fade' }, 540, 1860)
    expect(tag).toBe('{\\fad(200,200)}')
  })

  it('pop: fadeIn=0, fadeOut configurado', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'pop' }, 540, 1860)
    expect(tag).toBe('{\\fad(0,200)}')
  })

  it('slide-up: \\move de y+50 para y + \\fad saída', () => {
    const tag = buildAnimationTag({ ...BASE_STYLE, animation: 'slide-up' }, 540, 1860)
    expect(tag).toBe('{\\move(540,1910,540,1860,0,200)\\fad(0,200)}')
  })
})

describe('convertSrtToAss', () => {
  it('inclui [Script Info] com resolução correta', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('PlayResX: 1080')
    expect(ass).toContain('PlayResY: 1920')
  })

  it('inclui [V4+ Styles] com fonte e cor corretas', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('[V4+ Styles]')
    expect(ass).toContain('&H00FFFFFF&')  // fontColor white
    expect(ass).toContain('FontSize=18')
  })

  it('inclui [Events] com 2 linhas Dialogue', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    const dialogues = ass.match(/^Dialogue:/gm)
    expect(dialogues).toHaveLength(2)
  })

  it('aplica tag de animação em cada Dialogue', () => {
    const ass = convertSrtToAss(SAMPLE_SRT, BASE_STYLE, 1080, 1920)
    expect(ass).toContain('{\\fad(200,200)}Olá, como vai?')
    expect(ass).toContain('{\\fad(200,200)}Hoje vou mostrar algo incrível.')
  })

  it('retorna ASS com [Events] vazio para SRT vazio', () => {
    const ass = convertSrtToAss('', BASE_STYLE, 1080, 1920)
    expect(ass).toContain('[Events]')
    expect(ass).not.toContain('Dialogue:')
  })
})
```

- [ ] **Step 2: Rodar e confirmar falha**

```bash
npm test -- tests/transcription/srtToAss.test.ts
```

Resultado esperado: FAIL com "Cannot find module '../../src/transcription/srtToAss.js'"

- [ ] **Step 3: Criar `src/transcription/srtToAss.ts`**

```typescript
import type { CaptionStyle, CaptionPosition } from '../config/types.js'

interface SrtEntry {
  start: string  // ASS format: H:MM:SS.cc
  end: string
  text: string
}

const NAMED_COLORS: Record<string, string> = {
  white:  '&H00FFFFFF&',
  yellow: '&H0000FFFF&',
  black:  '&H00000000&',
}

const ALIGNMENT: Record<CaptionPosition, number> = {
  bottom: 2,
  top:    8,
  middle: 5,
}

function srtTimeToAss(srtTime: string): string {
  const [timePart, msPart] = srtTime.trim().split(',')
  const cs = Math.round(parseInt(msPart) / 10).toString().padStart(2, '0')
  const [h, m, s] = timePart.split(':')
  return `${parseInt(h)}:${m}:${s}.${cs}`
}

export function parseSrtEntries(srtContent: string): SrtEntry[] {
  const blocks = srtContent.trim().split(/\n\s*\n/)
  const entries: SrtEntry[] = []

  for (const block of blocks) {
    const lines = block.trim().split('\n')
    if (lines.length < 3) continue
    const timeLine = lines[1]
    if (!timeLine.includes('-->')) continue
    const [start, end] = timeLine.split('-->').map((t) => srtTimeToAss(t.trim()))
    const text = lines.slice(2).join(' ').trim()
    if (text) entries.push({ start, end, text })
  }

  return entries
}

export function colorToAss(color: string): string {
  if (NAMED_COLORS[color]) return NAMED_COLORS[color]
  if (/^#[0-9A-Fa-f]{6}$/.test(color)) {
    const r = color.slice(1, 3).toUpperCase()
    const g = color.slice(3, 5).toUpperCase()
    const b = color.slice(5, 7).toUpperCase()
    return `&H00${b}${g}${r}&`
  }
  throw new Error(`Cor inválida: "${color}". Use 'white', 'yellow', 'black' ou '#RRGGBB'.`)
}

function resolveAnchorY(position: CaptionPosition, videoHeight: number, marginV: number): number {
  if (position === 'bottom') return videoHeight - marginV
  if (position === 'top') return marginV
  return Math.round(videoHeight / 2)
}

export function buildAnimationTag(style: CaptionStyle, cx: number, y: number): string {
  if (style.animation === 'fade') {
    return `{\\fad(${style.fadeInMs},${style.fadeOutMs})}`
  }
  if (style.animation === 'pop') {
    return `{\\fad(0,${style.fadeOutMs})}`
  }
  // slide-up
  return `{\\move(${cx},${y + 50},${cx},${y},0,${style.fadeInMs})\\fad(0,${style.fadeOutMs})}`
}

export function convertSrtToAss(
  srtContent: string,
  style: CaptionStyle,
  videoWidth: number,
  videoHeight: number
): string {
  const entries = parseSrtEntries(srtContent)
  const primaryColour = colorToAss(style.fontColor)
  const backColour = style.background ? '&H80000000&' : '&H00000000&'
  const bold = style.bold ? -1 : 0
  const alignment = ALIGNMENT[style.position]
  const cx = Math.round(videoWidth / 2)
  const y = resolveAnchorY(style.position, videoHeight, style.marginV)

  const scriptInfo = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    `PlayResX: ${videoWidth}`,
    `PlayResY: ${videoHeight}`,
  ].join('\n')

  const stylesHeader = 'Format: Name, Fontname, FontSize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding'
  const styleValues = `Style: Default,Arial,${style.fontSize},${primaryColour},&H000000FF&,&H00000000&,${backColour},${bold},0,0,0,100,100,0,0,1,${style.outline},1,${alignment},10,10,${style.marginV},1`
  const v4Styles = `[V4+ Styles]\n${stylesHeader}\n${styleValues}`

  const eventsHeader = 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
  const dialogues = entries.map((e) => {
    const tag = buildAnimationTag(style, cx, y)
    return `Dialogue: 0,${e.start},${e.end},Default,,0,0,0,,${tag}${e.text}`
  })
  const events = `[Events]\n${eventsHeader}\n${dialogues.join('\n')}`

  return `${scriptInfo}\n\n${v4Styles}\n\n${events}\n`
}
```

- [ ] **Step 4: Rodar testes e confirmar que passam**

```bash
npm test -- tests/transcription/srtToAss.test.ts
```

Resultado esperado: todos os testes PASS

- [ ] **Step 5: Rodar suite completa + typecheck**

```bash
npm test && npx tsc --noEmit
```

Resultado esperado: 70 + novos testes PASS, TypeScript limpo

- [ ] **Step 6: Commit**

```bash
git add src/transcription/srtToAss.ts tests/transcription/srtToAss.test.ts
git commit -m "feat: add SRT to ASS converter with animation support"
```

---

## Task 3: `burnAssSubtitles` + wire em `generateEditPlan`

**Files:**
- Modify: `src/ffmpeg/subtitleTools.ts`
- Modify: `src/auto/generateEditPlan.ts`

- [ ] **Step 1: Adicionar `burnAssSubtitles` em `src/ffmpeg/subtitleTools.ts`**

Adicionar após a função `burnSubtitles` existente:

```typescript
export async function burnAssSubtitles(
  inputPath: string,
  assPath: string,
  outputPath: string,
  crf = 23
): Promise<void> {
  const absPath = resolve(assPath).replace(/\\/g, '/').replace(/:/g, '\\:')
  await runFFmpeg([
    '-i', inputPath,
    '-vf', `subtitles='${absPath}'`,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}
```

- [ ] **Step 2: Atualizar `resolvePresetCaptionStyle` em `src/auto/generateEditPlan.ts`**

Adicionar import do novo tipo após os imports existentes:

```typescript
import type {
  VideoInfo,
  SilenceSegment,
  EditPlan,
  EditSegment,
  FormatPreset,
  TemplateType,
  CropStrategy,
  AutoVideoConfig,
  OverlayConfig,
  CaptionStyle,
} from '../config/types.js'
```

Adicionar função `resolvePresetCaptionStyle` logo após `resolvePresetOverlays`:

```typescript
function resolvePresetCaptionStyle(config: AutoVideoConfig): CaptionStyle | null {
  if (!config.activePreset) return null
  const preset = config.presets[config.activePreset]
  if (!preset) return null
  return preset.captions ?? null
}
```

Substituir `captionStyle: null` no return de `generateEditPlan` pela chamada real:

```typescript
    captionFile: captionFile ?? null,
    captionStyle: resolvePresetCaptionStyle(config),
```

E adicionar nota de análise quando captionStyle está presente. Localizar o bloco de `notes` e adicionar após a nota de overlays:

```typescript
  if (overlays.length > 0) notes.push(`Preset: ${config.activePreset} (${overlays.length} overlays)`)
  const captionStyle = resolvePresetCaptionStyle(config)
  if (captionStyle) notes.push(`Legenda animada: ${captionStyle.animation}`)
```

Atenção: `captionStyle` já é computada antes do `return`, então use a variável já calculada:

```typescript
  const overlays = resolvePresetOverlays(config)
  const captionStyle = resolvePresetCaptionStyle(config)

  const notes: string[] = []
  // ... (notas existentes)
  if (overlays.length > 0) notes.push(`Preset: ${config.activePreset} (${overlays.length} overlays)`)
  if (captionStyle) notes.push(`Legenda animada: ${captionStyle.animation}`)

  return {
    // ...
    captionFile: captionFile ?? null,
    captionStyle,
    // ...
  }
```

- [ ] **Step 3: Rodar suite completa + typecheck**

```bash
npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 4: Commit**

```bash
git add src/ffmpeg/subtitleTools.ts src/auto/generateEditPlan.ts
git commit -m "feat: add burnAssSubtitles and resolve captionStyle in EditPlan"
```

---

## Task 4: Wire em `applyEditPlan`

**Files:**
- Modify: `src/auto/applyEditPlan.ts`

- [ ] **Step 1: Atualizar `src/auto/applyEditPlan.ts`**

Substituir o conteúdo completo por:

```typescript
import { existsSync, unlinkSync, readFileSync, writeFileSync } from 'fs'
import { ensureDir, stemName, tempPath } from '../utils/pathUtils.js'
import { logger } from '../utils/logger.js'
import { concatSegments, resizeAndCrop, exportFinal, FORMAT_DIMS } from '../ffmpeg/renderTools.js'
import { normalizeAudio, mixMusic } from '../ffmpeg/audioTools.js'
import { burnSubtitles, burnAssSubtitles } from '../ffmpeg/subtitleTools.js'
import { applyOverlays } from '../ffmpeg/overlayTools.js'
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
  const tempMusic   = tempPath(tempDir, plan.input, 'music')
  const tempSub     = tempPath(tempDir, plan.input, 'sub')
  const tempOverlay = tempPath(tempDir, plan.input, 'overlay')
  const tempAss     = tempPath(tempDir, plan.input, 'captions', 'ass')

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

    if (plan.music && existsSync(plan.music)) {
      logger.info(`Adicionando música: ${plan.music}`)
      await mixMusic(current, plan.music, tempMusic, plan.videoVolume, plan.musicVolume, plan.editedDuration)
      cleanup(current)
      current = tempMusic
    }

    if (plan.captions && plan.captionFile && existsSync(plan.captionFile)) {
      if (plan.captionStyle) {
        logger.info(`Aplicando legendas animadas (${plan.captionStyle.animation})...`)
        const srtContent = readFileSync(plan.captionFile, 'utf-8')
        const { w, h } = FORMAT_DIMS[plan.format]
        const assContent = convertSrtToAss(srtContent, plan.captionStyle, w, h)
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

    if (plan.overlays.length > 0) {
      logger.info(`Aplicando ${plan.overlays.length} overlay(s)...`)
      await applyOverlays(current, plan.overlays, plan.editedDuration, tempOverlay, config.exportCRF)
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
    cleanup(tempCut, tempResize, tempNorm, tempMusic, tempSub, tempOverlay, tempAss)
    throw err
  }
}
```

- [ ] **Step 2: Rodar suite completa + typecheck**

```bash
npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 3: Commit**

```bash
git add src/auto/applyEditPlan.ts
git commit -m "feat: apply animated captions via SRT→ASS conversion in pipeline"
```

---

## Como testar manualmente

1. Instalar Whisper: `pip install openai-whisper`
2. Em `auto-video.config.ts`, ativar legendas e preset com animação:

```ts
captions: true,
activePreset: 'reels-animado',
presets: {
  'reels-animado': {
    overlays: [],
    captions: {
      animation: 'fade',
      fadeInMs: 200,
      fadeOutMs: 200,
      fontSize: 18,
      fontColor: 'white',
      bold: true,
      outline: 2,
      marginV: 60,
      background: true,
      position: 'bottom',
    }
  }
}
```

3. Colocar vídeo em `input/` e rodar `npm run auto`
4. O log deve mostrar: `Aplicando legendas animadas (fade)...`
5. O vídeo em `output/` deve ter legendas com fade suave
