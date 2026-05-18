# Presets — Color Grading + Zoom (Fase 3a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar efeitos visuais (color grading via `eq` e zoom via `scale+crop`) ao sistema de presets, aplicados em trechos configuráveis via `enable='between(t,...)'`.

**Architecture:** Funções puras (`buildColorFilter`, `buildZoomFilter`, `buildEffectVf`) em `src/presets/effects.ts` montam a string `-vf` completa. `applyEffects` em `src/ffmpeg/effectTools.ts` executa o FFmpeg. A etapa é inserida entre `normalizeAudio` e `mixMusic` em `applyEditPlan`. Backward compatible: `effects: []` não re-encoda.

**Tech Stack:** FFmpeg `eq` filter, FFmpeg `scale`+`crop` com `enable`, TypeScript, vitest

---

## File Map

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| Modificar | `src/config/types.ts` | Adicionar `ColorEffect`, `ZoomEffect`, `EffectConfig`; campo `effects?` em `PresetConfig`; campo `effects` em `EditPlan` |
| Criar | `src/presets/effects.ts` | `filterActiveEffects`, `buildColorFilter`, `buildZoomFilter`, `buildEffectVf` |
| Criar | `tests/presets/effects.test.ts` | Testes unitários das funções puras |
| Criar | `src/ffmpeg/effectTools.ts` | `applyEffects` — executa FFmpeg com `-vf` de efeitos |
| Modificar | `src/auto/generateEditPlan.ts` | `resolvePresetEffects` → incluir `effects` no `EditPlan` |
| Modificar | `src/auto/applyEditPlan.ts` | Etapa `applyEffects` entre `normalizeAudio` e `mixMusic` |

---

## ✅ Task 1: Tipos — CONCLUÍDA (commit c27cefd)

**Files:**
- Modify: `src/config/types.ts`
- Modify: `src/auto/generateEditPlan.ts` (apenas placeholder `effects: []`)

- [x] **Step 1: Adicionar tipos em `src/config/types.ts`**

Após a interface `OverlayConfig` (que termina com `height?: number`), adicionar:

```typescript
export interface ColorEffect {
  type: 'color'
  from: OverlayTime
  to: OverlayTime
  brightness?: number   // -1.0 a 1.0, padrão: 0
  contrast?: number     // 0 a 2, padrão: 1
  saturation?: number   // 0 a 3, padrão: 1
  gamma?: number        // 0.1 a 10, padrão: 1
}

export interface ZoomEffect {
  type: 'zoom'
  from: OverlayTime
  to: OverlayTime
  factor: number        // > 1 para zoom in (ex: 1.3 = 30% mais próximo)
}

export type EffectConfig = ColorEffect | ZoomEffect
```

Em `PresetConfig`, adicionar campo `effects?`:

```typescript
export interface PresetConfig {
  overlays: OverlayConfig[]
  captions?: CaptionStyle
  effects?: EffectConfig[]
}
```

Em `EditPlan`, adicionar campo `effects` após `overlays`:

```typescript
  overlays: OverlayConfig[]
  effects: EffectConfig[]
```

- [x] **Step 2: Adicionar placeholder em `src/auto/generateEditPlan.ts`**

No return de `generateEditPlan`, adicionar `effects: []` após `overlays`:

```typescript
    overlays,
    effects: [],
```

- [ ] **Step 3: Verificar compile e testes**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test && npx tsc --noEmit
```

Resultado esperado: 88 testes PASS, TypeScript limpo.

- [ ] **Step 4: Commit**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && git add src/config/types.ts src/auto/generateEditPlan.ts && git commit -m "feat: add effect types (ColorEffect, ZoomEffect) to config"
```

---

## Task 2: Funções puras de efeitos com TDD

**Files:**
- Create: `src/presets/effects.ts`
- Create: `tests/presets/effects.test.ts`

- [ ] **Step 1: Criar `tests/presets/effects.test.ts`**

```typescript
import { describe, it, expect } from 'vitest'
import {
  filterActiveEffects,
  buildColorFilter,
  buildZoomFilter,
  buildEffectVf,
} from '../../src/presets/effects.js'
import type { ColorEffect, ZoomEffect, EffectConfig } from '../../src/config/types.js'

const COLOR: ColorEffect = {
  type: 'color',
  from: 0,
  to: 10,
  brightness: 0.1,
  contrast: 1.2,
  saturation: 1.3,
  gamma: 1.0,
}

const ZOOM: ZoomEffect = {
  type: 'zoom',
  from: 5,
  to: 15,
  factor: 1.3,
}

describe('filterActiveEffects', () => {
  it('retorna todos quando from < to', () => {
    expect(filterActiveEffects([COLOR, ZOOM], 30)).toHaveLength(2)
  })

  it('remove efeito onde from >= to após resolução', () => {
    const invalid: ColorEffect = { ...COLOR, from: 10, to: 5 }
    expect(filterActiveEffects([invalid], 30)).toHaveLength(0)
  })

  it('resolve timing relativo corretamente', () => {
    const relative: ZoomEffect = { ...ZOOM, from: -5, to: 'end' }
    expect(filterActiveEffects([relative], 30)).toHaveLength(1)
  })

  it('retorna vazio para array vazio', () => {
    expect(filterActiveEffects([], 30)).toHaveLength(0)
  })
})

describe('buildColorFilter', () => {
  it('gera filtro eq com todos os campos', () => {
    const filter = buildColorFilter(COLOR, 30)
    expect(filter).toBe(
      "eq=brightness=0.1:contrast=1.2:saturation=1.3:gamma=1:enable='between(t,0.000,10.000)'"
    )
  })

  it('usa defaults quando campos opcionais ausentes', () => {
    const minimal: ColorEffect = { type: 'color', from: 0, to: 5 }
    const filter = buildColorFilter(minimal, 30)
    expect(filter).toBe(
      "eq=brightness=0:contrast=1:saturation=1:gamma=1:enable='between(t,0.000,5.000)'"
    )
  })

  it('resolve timing negativo', () => {
    const effect: ColorEffect = { ...COLOR, from: -10, to: 'end' }
    const filter = buildColorFilter(effect, 30)
    expect(filter).toContain("enable='between(t,20.000,30.000)'")
  })
})

describe('buildZoomFilter', () => {
  it('gera scale e crop corretos para fator 1.3', () => {
    const filter = buildZoomFilter(ZOOM, 30)
    expect(filter).toBe(
      "scale=iw*1.3:ih*1.3:enable='between(t,5.000,15.000)'," +
      "crop=iw/1.3:ih/1.3:(iw-iw/1.3)/2:(ih-ih/1.3)/2:enable='between(t,5.000,15.000)'"
    )
  })

  it('funciona com fator 2.0', () => {
    const effect: ZoomEffect = { type: 'zoom', from: 0, to: 5, factor: 2 }
    const filter = buildZoomFilter(effect, 30)
    expect(filter).toContain('scale=iw*2:ih*2')
    expect(filter).toContain('crop=iw/2:ih/2')
  })
})

describe('buildEffectVf', () => {
  it('retorna string vazia para array vazio', () => {
    expect(buildEffectVf([], 30)).toBe('')
  })

  it('gera filtro para 1 efeito de cor', () => {
    const vf = buildEffectVf([COLOR], 30)
    expect(vf).toContain('eq=brightness=0.1')
    expect(vf).not.toContain(',scale=')
  })

  it('gera filtro para 1 efeito de zoom', () => {
    const vf = buildEffectVf([ZOOM], 30)
    expect(vf).toContain('scale=iw*1.3')
    expect(vf).toContain('crop=iw/1.3')
    expect(vf).not.toContain('eq=')
  })

  it('concatena cor e zoom com vírgula', () => {
    const vf = buildEffectVf([COLOR, ZOOM], 30)
    expect(vf).toContain('eq=brightness=0.1')
    expect(vf).toContain(',scale=iw*1.3')
  })

  it('encadeia 2 efeitos de cor', () => {
    const color2: ColorEffect = { ...COLOR, from: 15, to: 20, saturation: 2.0 }
    const vf = buildEffectVf([COLOR, color2], 30)
    const eqCount = (vf.match(/eq=/g) ?? []).length
    expect(eqCount).toBe(2)
  })
})
```

- [ ] **Step 2: Rodar e confirmar falha**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test -- tests/presets/effects.test.ts
```

Resultado esperado: FAIL com "Cannot find module '../../src/presets/effects.js'"

- [ ] **Step 3: Criar `src/presets/effects.ts`**

```typescript
import { resolveTime } from './overlays.js'
import type { EffectConfig, ColorEffect, ZoomEffect, OverlayTime } from '../config/types.js'

export function filterActiveEffects(effects: EffectConfig[], duration: number): EffectConfig[] {
  return effects.filter((e) => {
    const from = resolveTime(e.from, duration)
    const to   = resolveTime(e.to, duration)
    return to > from
  })
}

export function buildColorFilter(effect: ColorEffect, duration: number): string {
  const from = resolveTime(effect.from, duration).toFixed(3)
  const to   = resolveTime(effect.to, duration).toFixed(3)
  const b = effect.brightness ?? 0
  const c = effect.contrast   ?? 1
  const s = effect.saturation ?? 1
  const g = effect.gamma      ?? 1
  return `eq=brightness=${b}:contrast=${c}:saturation=${s}:gamma=${g}:enable='between(t,${from},${to})'`
}

export function buildZoomFilter(effect: ZoomEffect, duration: number): string {
  const from = resolveTime(effect.from, duration).toFixed(3)
  const to   = resolveTime(effect.to, duration).toFixed(3)
  const f = effect.factor
  const enableExpr = `enable='between(t,${from},${to})'`
  const scale = `scale=iw*${f}:ih*${f}:${enableExpr}`
  const crop  = `crop=iw/${f}:ih/${f}:(iw-iw/${f})/2:(ih-ih/${f})/2:${enableExpr}`
  return `${scale},${crop}`
}

export function buildEffectVf(activeEffects: EffectConfig[], duration: number): string {
  if (activeEffects.length === 0) return ''
  return activeEffects
    .map((e) => e.type === 'color' ? buildColorFilter(e, duration) : buildZoomFilter(e, duration))
    .join(',')
}
```

- [ ] **Step 4: Rodar testes e confirmar que passam**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test -- tests/presets/effects.test.ts
```

Resultado esperado: todos os testes PASS

- [ ] **Step 5: Rodar suite completa + typecheck**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 6: Commit**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && git add src/presets/effects.ts tests/presets/effects.test.ts && git commit -m "feat: add color grading and zoom effect pure functions"
```

---

## Task 3: `applyEffects` FFmpeg wrapper

**Files:**
- Create: `src/ffmpeg/effectTools.ts`

- [ ] **Step 1: Criar `src/ffmpeg/effectTools.ts`**

```typescript
import { runFFmpeg } from './ffmpegRunner.js'
import { filterActiveEffects, buildEffectVf } from '../presets/effects.js'
import { mkdirSync } from 'fs'
import { dirname } from 'path'
import type { EffectConfig } from '../config/types.js'

export async function applyEffects(
  inputPath: string,
  effects: EffectConfig[],
  duration: number,
  outputPath: string,
  crf = 23
): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const active = filterActiveEffects(effects, duration)

  if (active.length === 0) {
    await runFFmpeg(['-i', inputPath, '-c', 'copy', '-y', outputPath])
    return
  }

  const vf = buildEffectVf(active, duration)

  await runFFmpeg([
    '-i', inputPath,
    '-vf', vf,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-c:a', 'copy',
    '-y',
    outputPath,
  ])
}
```

- [ ] **Step 2: Rodar suite completa + typecheck**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 3: Commit**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && git add src/ffmpeg/effectTools.ts && git commit -m "feat: add applyEffects FFmpeg wrapper"
```

---

## Task 4: Wire em `generateEditPlan`

**Files:**
- Modify: `src/auto/generateEditPlan.ts`

- [ ] **Step 1: Atualizar `src/auto/generateEditPlan.ts`**

**1a.** Adicionar `EffectConfig` aos imports de tipos:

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
  EffectConfig,
} from '../config/types.js'
```

**1b.** Adicionar função `resolvePresetEffects` logo após `resolvePresetCaptionStyle`:

```typescript
function resolvePresetEffects(config: AutoVideoConfig): EffectConfig[] {
  if (!config.activePreset) return []
  const preset = config.presets[config.activePreset]
  if (!preset) return []
  return preset.effects ?? []
}
```

**1c.** No corpo de `generateEditPlan`, logo após `const captionStyle = resolvePresetCaptionStyle(config)`, adicionar:

```typescript
  const effects = resolvePresetEffects(config)
```

**1d.** No bloco `notes`, adicionar após a nota de captionStyle:

```typescript
  if (effects.length > 0) notes.push(`Efeitos visuais: ${effects.length} (cor/zoom)`)
```

**1e.** No return, substituir `effects: []` pelo valor resolvido:

```typescript
    overlays,
    effects,
```

- [ ] **Step 2: Rodar suite completa + typecheck**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 3: Commit**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && git add src/auto/generateEditPlan.ts && git commit -m "feat: resolve preset effects in EditPlan"
```

---

## Task 5: Wire em `applyEditPlan`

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

    if (plan.effects.length > 0) {
      logger.info(`Aplicando efeitos visuais (${plan.effects.length})...`)
      await applyEffects(current, plan.effects, plan.editedDuration, tempFx, config.exportCRF)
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
    cleanup(tempCut, tempResize, tempNorm, tempFx, tempMusic, tempSub, tempOverlay, tempAss)
    throw err
  }
}
```

- [ ] **Step 2: Rodar suite completa + typecheck**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && npm test && npx tsc --noEmit
```

Resultado esperado: todos os testes PASS, TypeScript limpo

- [ ] **Step 3: Commit**

```bash
cd /home/leonardodesaboia/Documents/auto-editor && git add src/auto/applyEditPlan.ts && git commit -m "feat: apply visual effects step between normalizeAudio and mixMusic"
```

---

## Como testar manualmente

Em `auto-video.config.ts`, adicionar ao preset:

```ts
effects: [
  {
    type: 'color',
    from: 0,
    to: -1,            // até 1s antes do fim
    brightness: 0.05,
    contrast: 1.1,
    saturation: 1.2,
  },
  {
    type: 'zoom',
    from: 0,
    to: 3,
    factor: 1.15,      // zoom sutil nos primeiros 3 segundos
  },
],
```

Colocar vídeo em `input/` e rodar `npm run auto`. O log deve mostrar: `Aplicando efeitos visuais (2)...`
