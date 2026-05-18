# Presets — Overlays de Imagem (Fase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar um sistema de presets nomeados em `auto-video.config.ts` que aplica overlays de imagem com timing fixo ou relativo no pipeline automático.

**Architecture:** Funções puras (`resolveTime`, `filterActiveOverlays`, `buildOverlayFilterComplex`) em `src/presets/overlays.ts` convertem a configuração de overlay em um `filter_complex` FFmpeg. A função `applyOverlays` em `src/ffmpeg/overlayTools.ts` executa o FFmpeg. O plano de edição (`EditPlan`) carrega os overlays do preset ativo e `applyEditPlan` executa a etapa após legendas.

**Tech Stack:** FFmpeg `overlay` filter com `enable='between(t,...)'`, TypeScript, vitest

---

## File Map

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| Modificar | `src/config/types.ts` | Novos tipos: `OverlayPosition`, `OverlayTime`, `OverlayConfig`, `PresetConfig`; campos em `EditPlan` e `AutoVideoConfig` |
| Modificar | `src/config/defaultConfig.ts` | Defaults: `activePreset: null`, `presets: {}` |
| Criar | `src/presets/overlays.ts` | `resolveTime`, `positionToFFmpeg`, `filterActiveOverlays`, `buildOverlayFilterComplex` |
| Criar | `tests/presets/overlays.test.ts` | Testes unitários das funções puras |
| Criar | `src/ffmpeg/overlayTools.ts` | `applyOverlays` — executa FFmpeg com filter_complex de overlays |
| Modificar | `src/auto/generateEditPlan.ts` | Resolver preset ativo → incluir `overlays` no `EditPlan` |
| Modificar | `src/auto/applyEditPlan.ts` | Etapa `applyOverlays` após `burnSubtitles` |

---

## Task 1: Tipos e defaults

**Files:**
- Modify: `src/config/types.ts`
- Modify: `src/config/defaultConfig.ts`

- [ ] **Step 1: Atualizar `src/config/types.ts`**

Substituir o conteúdo completo do arquivo por:

```typescript
export type FormatPreset = 'vertical' | 'square' | 'youtube'
export type TemplateType = 'clean' | 'reels' | 'educational'
export type CropStrategy = 'center-crop' | 'blur-background'
export type OverlayPosition =
  | 'top-left' | 'top-right' | 'top-center'
  | 'bottom-left' | 'bottom-right' | 'bottom-center'
  | 'center'
export type OverlayTime = number | 'start' | 'end'

export interface VideoInfo {
  path: string
  filename: string
  duration: number
  width: number
  height: number
  fps: number
  ratio: string
  hasAudio: boolean
  bitrate: number
  avgVolume: number | null
}

export interface SilenceSegment {
  start: number
  end: number
  duration: number
}

export interface EditSegment {
  start: number
  end: number
}

export interface OverlayConfig {
  image: string
  position: OverlayPosition
  from: OverlayTime
  to: OverlayTime
}

export interface PresetConfig {
  overlays: OverlayConfig[]
}

export interface EditPlan {
  input: string
  output: string
  format: FormatPreset
  template: TemplateType
  segments: EditSegment[]
  removedSilences: SilenceSegment[]
  originalDuration: number
  editedDuration: number
  title: string
  captions: boolean
  captionFile: string | null
  music: string | null
  musicVolume: number
  videoVolume: number
  cropStrategy: CropStrategy
  overlays: OverlayConfig[]
  analysisNotes: string[]
  createdAt: string
}

export interface AutoVideoConfig {
  defaultFormat: FormatPreset
  defaultTemplate: TemplateType | 'auto'
  removeSilence: boolean
  silenceThreshold: number
  minSilenceDuration: number
  silencePadding: number
  captions: boolean
  transcriptionLanguage: string
  music: boolean
  musicVolume: number
  videoVolume: number
  cropStrategy: 'auto' | CropStrategy
  exportCRF: number
  inputDir: string
  outputDir: string
  plansDir: string
  tempDir: string
  activePreset: string | null
  presets: Record<string, PresetConfig>
}
```

- [ ] **Step 2: Atualizar `src/config/defaultConfig.ts`**

Substituir o conteúdo completo por:

```typescript
import type { AutoVideoConfig } from './types.js'

export const DEFAULT_CONFIG: AutoVideoConfig = {
  defaultFormat: 'vertical',
  defaultTemplate: 'auto',
  removeSilence: true,
  silenceThreshold: -35,
  minSilenceDuration: 0.3,
  silencePadding: 0.1,
  captions: true,
  transcriptionLanguage: 'pt',
  music: true,
  musicVolume: 0.12,
  videoVolume: 1.0,
  cropStrategy: 'auto',
  exportCRF: 23,
  inputDir: 'input',
  outputDir: 'output',
  plansDir: 'plans',
  tempDir: 'temp',
  activePreset: null,
  presets: {},
}
```

- [ ] **Step 3: Verificar que compila e testes passam**

```bash
npm test
```

Resultado esperado: 48 testes PASS (nenhum mudou — só tipos foram adicionados)

- [ ] **Step 4: Commit**

```bash
git add src/config/types.ts src/config/defaultConfig.ts
git commit -m "feat: add overlay and preset types to config"
```

---

## Task 2: Funções puras de overlay com TDD

**Files:**
- Create: `src/presets/overlays.ts`
- Create: `tests/presets/overlays.test.ts`

- [ ] **Step 1: Criar `tests/presets/overlays.test.ts`**

```typescript
import { describe, it, expect } from 'vitest'
import {
  resolveTime,
  positionToFFmpeg,
  filterActiveOverlays,
  buildOverlayFilterComplex,
} from '../../src/presets/overlays.js'
import type { OverlayConfig } from '../../src/config/types.js'

const makeOverlay = (
  from: OverlayConfig['from'],
  to: OverlayConfig['to'],
  position: OverlayConfig['position'] = 'bottom-right'
): OverlayConfig => ({ image: 'test.png', position, from, to })

describe('resolveTime', () => {
  it("'start' retorna 0", () => {
    expect(resolveTime('start', 30)).toBe(0)
  })

  it("'end' retorna a duração", () => {
    expect(resolveTime('end', 30)).toBe(30)
  })

  it('0 retorna 0', () => {
    expect(resolveTime(0, 30)).toBe(0)
  })

  it('número positivo retorna o valor', () => {
    expect(resolveTime(10, 30)).toBe(10)
  })

  it('número positivo é limitado à duração', () => {
    expect(resolveTime(50, 30)).toBe(30)
  })

  it('número negativo é relativo ao fim', () => {
    expect(resolveTime(-5, 30)).toBe(25)
  })

  it('número negativo maior que duração é limitado a 0', () => {
    expect(resolveTime(-40, 30)).toBe(0)
  })
})

describe('positionToFFmpeg', () => {
  it('top-left', () => expect(positionToFFmpeg('top-left')).toBe('x=20:y=20'))
  it('top-right', () => expect(positionToFFmpeg('top-right')).toBe('x=W-w-20:y=20'))
  it('top-center', () => expect(positionToFFmpeg('top-center')).toBe('x=(W-w)/2:y=20'))
  it('bottom-left', () => expect(positionToFFmpeg('bottom-left')).toBe('x=20:y=H-h-20'))
  it('bottom-right', () => expect(positionToFFmpeg('bottom-right')).toBe('x=W-w-20:y=H-h-20'))
  it('bottom-center', () => expect(positionToFFmpeg('bottom-center')).toBe('x=(W-w)/2:y=H-h-20'))
  it('center', () => expect(positionToFFmpeg('center')).toBe('x=(W-w)/2:y=(H-h)/2'))
})

describe('filterActiveOverlays', () => {
  it('retorna todos quando from < to', () => {
    const overlays = [makeOverlay(0, 5), makeOverlay(10, 20)]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(2)
  })

  it('remove overlay onde from >= to após resolução', () => {
    const overlays = [makeOverlay(10, 5)]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(0)
  })

  it('mantém overlay com timing relativo válido', () => {
    const overlays = [makeOverlay(-5, 'end')]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(1)
  })

  it('remove overlay com from e to iguais', () => {
    const overlays = [makeOverlay('end', 'end')]
    expect(filterActiveOverlays(overlays, 30)).toHaveLength(0)
  })
})

describe('buildOverlayFilterComplex', () => {
  it('retorna string vazia para array vazio', () => {
    expect(buildOverlayFilterComplex([], 30)).toBe('')
  })

  it('gera filtro correto para 1 overlay', () => {
    const overlay = makeOverlay(0, 4, 'bottom-right')
    const filter = buildOverlayFilterComplex([overlay], 30)
    expect(filter).toBe(
      "[0:v][1:v]overlay=x=W-w-20:y=H-h-20:enable='between(t,0.000,4.000)'[out]"
    )
  })

  it('encadeia corretamente 2 overlays', () => {
    const overlays = [makeOverlay(0, 4, 'bottom-right'), makeOverlay(-3, 'end', 'bottom-center')]
    const filter = buildOverlayFilterComplex(overlays, 30)
    expect(filter).toContain('[0:v][1:v]overlay=')
    expect(filter).toContain('[tmp1]')
    expect(filter).toContain('[tmp1][2:v]overlay=')
    expect(filter).toContain('[out]')
  })
})
```

- [ ] **Step 2: Rodar e confirmar falha**

```bash
npm test -- tests/presets/overlays.test.ts
```

Resultado esperado: FAIL com "Cannot find module '../../src/presets/overlays.js'"

- [ ] **Step 3: Criar `src/presets/overlays.ts`**

```typescript
import type { OverlayConfig, OverlayPosition, OverlayTime } from '../config/types.js'

export function resolveTime(value: OverlayTime, duration: number): number {
  if (value === 'start') return 0
  if (value === 'end') return duration
  if (value < 0) return Math.max(0, duration + value)
  return Math.min(value, duration)
}

export function positionToFFmpeg(position: OverlayPosition): string {
  const MAP: Record<OverlayPosition, string> = {
    'top-left':      'x=20:y=20',
    'top-right':     'x=W-w-20:y=20',
    'top-center':    'x=(W-w)/2:y=20',
    'bottom-left':   'x=20:y=H-h-20',
    'bottom-right':  'x=W-w-20:y=H-h-20',
    'bottom-center': 'x=(W-w)/2:y=H-h-20',
    'center':        'x=(W-w)/2:y=(H-h)/2',
  }
  return MAP[position]
}

export function filterActiveOverlays(overlays: OverlayConfig[], duration: number): OverlayConfig[] {
  return overlays.filter((o) => {
    const from = resolveTime(o.from, duration)
    const to = resolveTime(o.to, duration)
    return to > from
  })
}

export function buildOverlayFilterComplex(
  activeOverlays: OverlayConfig[],
  duration: number
): string {
  if (activeOverlays.length === 0) return ''

  const parts: string[] = []
  for (let i = 0; i < activeOverlays.length; i++) {
    const o = activeOverlays[i]
    const from = resolveTime(o.from, duration).toFixed(3)
    const to   = resolveTime(o.to, duration).toFixed(3)
    const pos  = positionToFFmpeg(o.position)
    const inLabel  = i === 0 ? '[0:v]' : `[tmp${i}]`
    const imgLabel = `[${i + 1}:v]`
    const outLabel = i === activeOverlays.length - 1 ? '[out]' : `[tmp${i + 1}]`
    parts.push(`${inLabel}${imgLabel}overlay=${pos}:enable='between(t,${from},${to})'${outLabel}`)
  }

  return parts.join(';')
}
```

- [ ] **Step 4: Rodar testes e confirmar que passam**

```bash
npm test -- tests/presets/overlays.test.ts
```

Resultado esperado: todos os testes PASS

- [ ] **Step 5: Rodar suite completa**

```bash
npm test
```

Resultado esperado: todos os 48 + novos testes PASS

- [ ] **Step 6: Commit**

```bash
git add src/presets/overlays.ts tests/presets/overlays.test.ts
git commit -m "feat: add overlay pure functions (resolveTime, buildOverlayFilterComplex)"
```

---

## Task 3: `applyOverlays` FFmpeg wrapper

**Files:**
- Create: `src/ffmpeg/overlayTools.ts`

- [ ] **Step 1: Criar `src/ffmpeg/overlayTools.ts`**

```typescript
import { runFFmpeg } from './ffmpegRunner.js'
import { filterActiveOverlays, buildOverlayFilterComplex } from '../presets/overlays.js'
import { mkdirSync } from 'fs'
import { dirname } from 'path'
import type { OverlayConfig } from '../config/types.js'

export async function applyOverlays(
  inputPath: string,
  overlays: OverlayConfig[],
  duration: number,
  outputPath: string
): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const active = filterActiveOverlays(overlays, duration)

  if (active.length === 0) {
    await runFFmpeg(['-i', inputPath, '-c', 'copy', '-y', outputPath])
    return
  }

  const filter = buildOverlayFilterComplex(active, duration)
  const imageInputs = active.flatMap((o) => ['-i', o.image])

  await runFFmpeg([
    '-i', inputPath,
    ...imageInputs,
    '-filter_complex', filter,
    '-map', '[out]',
    '-map', '0:a?',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}
```

- [ ] **Step 2: Rodar suite completa**

```bash
npm test
```

Resultado esperado: todos os testes PASS (nenhum test novo — `applyOverlays` chama FFmpeg, não tem unit test)

- [ ] **Step 3: Commit**

```bash
git add src/ffmpeg/overlayTools.ts
git commit -m "feat: add applyOverlays FFmpeg wrapper"
```

---

## Task 4: Incluir overlays no `EditPlan` via `generateEditPlan`

**Files:**
- Modify: `src/auto/generateEditPlan.ts`

- [ ] **Step 1: Atualizar `src/auto/generateEditPlan.ts`**

Substituir o conteúdo completo por:

```typescript
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { titleFromFilename, stemName } from '../utils/pathUtils.js'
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
} from '../config/types.js'

const EDUCATIONAL_KEYWORDS = [
  'aula', 'tutorial', 'dica', 'explicacao', 'estudo',
  'como', 'aprenda', 'entenda',
]

export function selectTemplate(filename: string, format: FormatPreset): TemplateType {
  const base = filename.toLowerCase()
  if (EDUCATIONAL_KEYWORDS.some((k) => base.includes(k))) return 'educational'
  if (format === 'vertical') return 'reels'
  return 'clean'
}

export function selectCropStrategy(
  ratio: string,
  format: FormatPreset,
  strategy: 'auto' | CropStrategy
): CropStrategy {
  if (strategy !== 'auto') return strategy
  if (format === 'vertical' && (ratio === '16:9' || ratio === '4:3')) return 'blur-background'
  return 'center-crop'
}

export function silencesToSegments(
  silences: SilenceSegment[],
  duration: number,
  padding: number,
  minSilenceDuration = 0.3
): EditSegment[] {
  if (silences.length === 0) return [{ start: 0, end: duration }]

  const significant = silences.filter(
    (s) => s.duration >= minSilenceDuration || s.end === -1
  )

  if (significant.length === 0) return [{ start: 0, end: duration }]

  const segments: EditSegment[] = []
  let cursor = 0

  for (const silence of significant) {
    const segEnd = Math.min(silence.start + padding, duration)
    if (segEnd > cursor + 0.1) {
      segments.push({ start: cursor, end: segEnd })
    }
    const nextStart =
      silence.end === -1 ? duration : Math.max(0, silence.end - padding)
    cursor = nextStart
  }

  if (cursor < duration - 0.1) {
    segments.push({ start: cursor, end: duration })
  }

  return segments.filter((s) => s.end - s.start > 0.1)
}

function resolvePresetOverlays(config: AutoVideoConfig): OverlayConfig[] {
  if (!config.activePreset) return []
  const preset = config.presets[config.activePreset]
  if (!preset) {
    throw new Error(
      `Preset "${config.activePreset}" não encontrado em config.presets`
    )
  }
  return preset.overlays
}

export function generateEditPlan(
  info: VideoInfo,
  silences: SilenceSegment[],
  config: AutoVideoConfig,
  forceFormat?: FormatPreset,
  captionFile?: string | null,
  musicFile?: string | null
): EditPlan {
  const format = forceFormat ?? config.defaultFormat

  const segments = config.removeSilence
    ? silencesToSegments(
        silences,
        info.duration,
        config.silencePadding,
        config.minSilenceDuration
      )
    : [{ start: 0, end: info.duration }]

  const editedDuration = segments.reduce((sum, s) => sum + (s.end - s.start), 0)

  const template =
    config.defaultTemplate === 'auto'
      ? selectTemplate(info.filename, format)
      : (config.defaultTemplate as TemplateType)

  const cropStrategy = selectCropStrategy(info.ratio, format, config.cropStrategy)
  const overlays = resolvePresetOverlays(config)

  const notes: string[] = []
  if (config.removeSilence) {
    const removed = silences.filter(
      (s) => s.duration >= config.minSilenceDuration
    ).length
    notes.push(`Removidos ${removed} silêncios`)
  }
  notes.push(`Crop: ${cropStrategy} (${info.ratio} → ${format})`)
  if (!captionFile) notes.push('Legenda: não encontrada')
  if (overlays.length > 0) notes.push(`Preset: ${config.activePreset} (${overlays.length} overlays)`)

  return {
    input: info.path,
    output: join(config.outputDir, `${stemName(info.filename)}-final.mp4`),
    format,
    template,
    segments,
    removedSilences: silences,
    originalDuration: info.duration,
    editedDuration,
    title: titleFromFilename(info.filename),
    captions: config.captions && !!captionFile,
    captionFile: captionFile ?? null,
    music: musicFile ?? null,
    musicVolume: config.musicVolume,
    videoVolume: config.videoVolume,
    cropStrategy,
    overlays,
    analysisNotes: notes,
    createdAt: new Date().toISOString(),
  }
}

export function saveEditPlan(plan: EditPlan, plansDir: string): string {
  mkdirSync(plansDir, { recursive: true })
  const planPath = join(plansDir, `${stemName(plan.input)}-edit-plan.json`)
  writeFileSync(planPath, JSON.stringify(plan, null, 2))
  return planPath
}
```

- [ ] **Step 2: Rodar suite completa**

```bash
npm test
```

Resultado esperado: todos os testes PASS. Os testes de `generateEditPlan` existentes devem continuar passando porque `activePreset: null` e `presets: {}` são os defaults.

- [ ] **Step 3: Commit**

```bash
git add src/auto/generateEditPlan.ts
git commit -m "feat: include preset overlays in EditPlan"
```

---

## Task 5: Executar overlays em `applyEditPlan`

**Files:**
- Modify: `src/auto/applyEditPlan.ts`

- [ ] **Step 1: Atualizar `src/auto/applyEditPlan.ts`**

Substituir o conteúdo completo por:

```typescript
import { existsSync, unlinkSync } from 'fs'
import { ensureDir, stemName, tempPath } from '../utils/pathUtils.js'
import { logger } from '../utils/logger.js'
import { concatSegments, resizeAndCrop, exportFinal } from '../ffmpeg/renderTools.js'
import { normalizeAudio, mixMusic } from '../ffmpeg/audioTools.js'
import { burnSubtitles } from '../ffmpeg/subtitleTools.js'
import { applyOverlays } from '../ffmpeg/overlayTools.js'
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
      logger.info('Aplicando legendas...')
      await burnSubtitles(current, plan.captionFile, tempSub)
      cleanup(current)
      current = tempSub
    }

    if (plan.overlays.length > 0) {
      logger.info(`Aplicando ${plan.overlays.length} overlay(s)...`)
      await applyOverlays(current, plan.overlays, plan.editedDuration, tempOverlay)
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
    cleanup(tempCut, tempResize, tempNorm, tempMusic, tempSub, tempOverlay)
    throw err
  }
}
```

- [ ] **Step 2: Rodar suite completa**

```bash
npm test
```

Resultado esperado: todos os testes PASS

- [ ] **Step 3: Commit**

```bash
git add src/auto/applyEditPlan.ts
git commit -m "feat: apply overlays step in pipeline after subtitles"
```

---

## Como testar manualmente

1. Coloque uma imagem PNG em `assets/overlays/` (ex: `logo.png`)
2. Em `auto-video.config.ts`, adicione:

```ts
activePreset: 'meu-preset',
presets: {
  'meu-preset': {
    overlays: [
      {
        image: 'assets/overlays/logo.png',
        position: 'bottom-right',
        from: 0,
        to: 5,
      },
      {
        image: 'assets/overlays/cta.png',
        position: 'bottom-center',
        from: -4,
        to: 'end',
      },
    ]
  }
}
```

3. Coloque um vídeo em `input/` e rode `npm run auto`
4. O vídeo em `output/` deve ter o overlay visível nos intervalos configurados
