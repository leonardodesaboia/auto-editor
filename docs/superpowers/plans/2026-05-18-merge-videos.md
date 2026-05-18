# Merge Videos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar `npm run merge` que junta todos os vídeos de `input/` em um único arquivo e roda o pipeline completo no resultado.

**Architecture:** Nova função `mergeVideos` em `src/auto/mergeInputs.ts` constrói um `filter_complex` FFmpeg com N entradas e hard cuts. O `index.ts` detecta a flag `--merge`, executa o merge em `temp/merged.mp4` e chama `autoEdit` normalmente. A lógica pura de construção do filtro (`buildMergeFilter`) é extraída para facilitar testes unitários.

**Tech Stack:** FFmpeg filter_complex, execa, vitest

---

## File Map

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| Criar | `src/auto/mergeInputs.ts` | `buildMergeFilter` + `mergeVideos` |
| Criar | `tests/auto/mergeInputs.test.ts` | Testes unitários de `buildMergeFilter` |
| Modificar | `src/index.ts` | Tratar flag `--merge` |
| Modificar | `package.json` | Adicionar scripts `merge`, `merge:vertical`, etc. |

---

## Task 1: `buildMergeFilter` com TDD

**Files:**
- Create: `src/auto/mergeInputs.ts`
- Create: `tests/auto/mergeInputs.test.ts`

- [ ] **Step 1: Criar o arquivo de teste**

Criar `tests/auto/mergeInputs.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { buildMergeFilter } from '../../src/auto/mergeInputs.js'

describe('buildMergeFilter', () => {
  it('constrói filtro correto para 2 vídeos com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[vout][aout]')
  })

  it('constrói filtro correto para 3 vídeos com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, true, true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[vout][aout]')
  })

  it('constrói filtro sem áudio quando nenhum vídeo tem áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([false, false])
    expect(hasAudio).toBe(false)
    expect(filter).toBe('[0:v][1:v]concat=n=2:v=1:a=0[vout]')
  })

  it('descarta áudio quando mix de vídeos com e sem áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true, false])
    expect(hasAudio).toBe(false)
    expect(filter).toBe('[0:v][1:v]concat=n=2:v=1:a=0[vout]')
  })

  it('funciona com um único vídeo com áudio', () => {
    const { filter, hasAudio } = buildMergeFilter([true])
    expect(hasAudio).toBe(true)
    expect(filter).toBe('[0:v][0:a]concat=n=1:v=1:a=1[vout][aout]')
  })
})
```

- [ ] **Step 2: Rodar o teste e confirmar que falha**

```bash
npm test -- tests/auto/mergeInputs.test.ts
```

Resultado esperado: FAIL com "Cannot find module '../../src/auto/mergeInputs.js'"

- [ ] **Step 3: Criar `src/auto/mergeInputs.ts` com `buildMergeFilter`**

```typescript
import { runFFmpeg } from '../ffmpeg/ffmpegRunner.js'
import { getVideoInfo } from '../ffmpeg/videoInfo.js'
import { ensureDir } from '../utils/pathUtils.js'
import { dirname } from 'path'
import { mkdirSync } from 'fs'

export function buildMergeFilter(hasAudioFlags: boolean[]): { filter: string; hasAudio: boolean } {
  const n = hasAudioFlags.length
  const allHaveAudio = hasAudioFlags.every(Boolean)

  if (allHaveAudio) {
    const inputs = hasAudioFlags.map((_, i) => `[${i}:v][${i}:a]`).join('')
    return {
      filter: `${inputs}concat=n=${n}:v=1:a=1[vout][aout]`,
      hasAudio: true,
    }
  }

  const inputs = hasAudioFlags.map((_, i) => `[${i}:v]`).join('')
  return {
    filter: `${inputs}concat=n=${n}:v=1:a=0[vout]`,
    hasAudio: false,
  }
}

export async function mergeVideos(paths: string[], outputPath: string): Promise<void> {
  mkdirSync(dirname(outputPath), { recursive: true })

  const infos = await Promise.all(paths.map(getVideoInfo))
  const hasAudioFlags = infos.map((i) => i.hasAudio)

  const { filter, hasAudio } = buildMergeFilter(hasAudioFlags)

  const inputArgs = paths.flatMap((p) => ['-i', p])
  const mapArgs = hasAudio
    ? ['-map', '[vout]', '-map', '[aout]', '-c:a', 'aac']
    : ['-map', '[vout]']

  await runFFmpeg([
    ...inputArgs,
    '-filter_complex', filter,
    ...mapArgs,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-y',
    outputPath,
  ])
}
```

- [ ] **Step 4: Rodar os testes e confirmar que passam**

```bash
npm test -- tests/auto/mergeInputs.test.ts
```

Resultado esperado: 5 testes PASS

- [ ] **Step 5: Rodar a suite completa para garantir sem regressões**

```bash
npm test
```

Resultado esperado: todos os testes existentes continuam passando

- [ ] **Step 6: Commit**

```bash
git add src/auto/mergeInputs.ts tests/auto/mergeInputs.test.ts
git commit -m "feat: add mergeVideos and buildMergeFilter"
```

---

## Task 2: Flag `--merge` no `index.ts`

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Adicionar o bloco `--merge` em `src/index.ts`**

Após o bloco `if (fromPlans) { ... return }` (linha 86) e antes de `if (forceFormat)...` (linha 88), adicionar:

```typescript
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
    const mergedPath = `${config.tempDir}/merged.mp4`
    await mergeVideos(videos, mergedPath)
    logger.success(`Merge concluído: ${mergedPath}`)

    await autoEdit(mergedPath, config, forceFormat)
    return
  }
```

O trecho completo do `main()` após a edição fica assim para referência (linhas 23–95 de `src/index.ts`):

```typescript
async function main() {
  const args = process.argv.slice(2)
  const analyzeOnly = args.includes('--analyze-only')
  const fromPlans = args.includes('--from-plans')
  const forceFormat = args.find((a) =>
    ['vertical', 'square', 'youtube'].includes(a)
  ) as FormatPreset | undefined

  const userConfig = await loadUserConfig()
  const config: AutoVideoConfig = { ...DEFAULT_CONFIG, ...userConfig }

  ensureDir(config.outputDir)
  ensureDir(config.plansDir)
  ensureDir(config.tempDir)

  console.log('\n🎬  Auto-Video Editor\n')

  if (analyzeOnly) {
    // ... bloco existente inalterado ...
    return
  }

  if (fromPlans) {
    // ... bloco existente inalterado ...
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
    const mergedPath = `${config.tempDir}/merged.mp4`
    await mergeVideos(videos, mergedPath)
    logger.success(`Merge concluído: ${mergedPath}`)

    await autoEdit(mergedPath, config, forceFormat)
    return
  }

  if (forceFormat) logger.info(`Formato forçado: ${forceFormat}`)
  await batchProcess(config, forceFormat)
}
```

- [ ] **Step 2: Confirmar que os testes continuam passando**

```bash
npm test
```

Resultado esperado: todos os testes PASS

- [ ] **Step 3: Commit**

```bash
git add src/index.ts
git commit -m "feat: handle --merge flag in CLI"
```

---

## Task 3: Scripts no `package.json`

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Adicionar scripts de merge**

No bloco `"scripts"` do `package.json`, adicionar após `"render:plans"`:

```json
"merge": "tsx src/index.ts --merge",
"merge:vertical": "tsx src/index.ts --merge vertical",
"merge:square": "tsx src/index.ts --merge square",
"merge:youtube": "tsx src/index.ts --merge youtube",
```

- [ ] **Step 2: Verificar que os scripts são reconhecidos**

```bash
npm run merge -- --help 2>&1 | head -5
```

O comando vai falhar por não ter vídeos, mas não deve dar erro de "script not found". Resultado esperado: aparece `🎬  Auto-Video Editor` ou aviso de "Nenhum vídeo".

- [ ] **Step 3: Commit**

```bash
git add package.json
git commit -m "feat: add npm run merge scripts"
```
