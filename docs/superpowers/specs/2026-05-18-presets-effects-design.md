# Design: Sistema de Presets — Fase 3a (Color Grading + Zoom)

**Date:** 2026-05-18  
**Status:** Approved  
**Depende de:** Fase 1 (overlays) e Fase 2 (legendas animadas) — já implementadas  
**Fora do escopo:** Velocidade (Fase 3b — futura)

## Objetivo

Permitir que presets definam efeitos visuais (color grading e zoom) aplicados em trechos específicos do vídeo. Os efeitos usam o mesmo sistema de timing das Fases 1 e 2 (fixo ou relativo). Múltiplos efeitos podem ocorrer simultaneamente no mesmo trecho.

## Configuração do Usuário

```ts
const config: Partial<AutoVideoConfig> = {
  activePreset: 'reels-padrao',
  presets: {
    'reels-padrao': {
      overlays: [...],
      captions: {...},
      effects: [
        {
          type: 'color',
          from: 0,
          to: 10,
          brightness: 0.1,   // -1.0 a 1.0 (0 = sem mudança)
          contrast: 1.2,     // 0 a 2 (1 = sem mudança)
          saturation: 1.3,   // 0 a 3 (1 = sem mudança)
          gamma: 1.0,        // 0.1 a 10 (1 = sem mudança)
        },
        {
          type: 'zoom',
          from: 5,
          to: 15,
          factor: 1.3,       // > 1 = zoom in (1.3 = 30% mais próximo)
        },
        {
          type: 'zoom',
          from: -5,
          to: 'end',
          factor: 1.5,
        },
      ]
    }
  }
}
```

## Tipos (src/config/types.ts)

```ts
export interface ColorEffect {
  type: 'color'
  from: OverlayTime
  to: OverlayTime
  brightness?: number   // padrão: 0
  contrast?: number     // padrão: 1
  saturation?: number   // padrão: 1
  gamma?: number        // padrão: 1
}

export interface ZoomEffect {
  type: 'zoom'
  from: OverlayTime
  to: OverlayTime
  factor: number        // deve ser > 1
}

export type EffectConfig = ColorEffect | ZoomEffect

// PresetConfig atualizado:
export interface PresetConfig {
  overlays: OverlayConfig[]
  captions?: CaptionStyle
  effects?: EffectConfig[]
}

// EditPlan atualizado: adicionar campo
// effects: EffectConfig[]
```

## Timing

Reutiliza `resolveTime` de `src/presets/overlays.ts` — mesma semântica das Fases 1 e 2.

## Arquitetura

### Novo arquivo: `src/presets/effects.ts`

Funções puras testáveis sem FFmpeg:

**`filterActiveEffects(effects: EffectConfig[], duration: number): EffectConfig[]`**  
Retorna apenas efeitos onde `resolveTime(to) > resolveTime(from)`. Reutiliza `resolveTime` de `overlays.ts`.

**`buildColorFilter(effect: ColorEffect, duration: number): string`**  
Retorna a string do filtro `eq` para um `ColorEffect`, sempre incluindo todos os campos com seus valores (ou defaults se omitidos):
```
eq=brightness=0.1:contrast=1.2:saturation=1.3:gamma=1.0:enable='between(t,0.000,10.000)'
```

**`buildZoomFilter(effect: ZoomEffect, duration: number): string`**  
Retorna dois filtros encadeados para zoom in centralizado:
```
scale=iw*1.3:ih*1.3:enable='between(t,5.000,15.000)',crop=iw/1.3:ih/1.3:(iw-iw/1.3)/2:(ih-ih/1.3)/2:enable='between(t,5.000,15.000)'
```

**`buildEffectVf(effects: EffectConfig[], duration: number): string`**  
Recebe lista de efeitos **já filtrados** (active). Concatena todos os filtros com `,`:
```
eq=brightness=0.1:...:enable='between(t,0.000,10.000)',scale=iw*1.3:ih*1.3:enable='between(t,5.000,15.000)',crop=...
```
Retorna `''` para lista vazia.

### Novo arquivo: `src/ffmpeg/effectTools.ts`

**`applyEffects(inputPath, effects, duration, outputPath, crf): Promise<void>`**  
- Chama `filterActiveEffects` para obter efeitos ativos
- Se vazio: faz `-c copy` (sem re-encode)
- Se há efeitos: monta `-vf` com `buildEffectVf` e executa FFmpeg

### Arquivos modificados

| Arquivo | Mudança |
|---------|---------|
| `src/config/types.ts` | Adicionar `ColorEffect`, `ZoomEffect`, `EffectConfig`; campo `effects?` em `PresetConfig`; campo `effects: EffectConfig[]` em `EditPlan` |
| `src/auto/generateEditPlan.ts` | `resolvePresetEffects(config)` → incluir `effects` no `EditPlan` |
| `src/auto/applyEditPlan.ts` | Etapa `applyEffects` entre `normalizeAudio` e `mixMusic` |

## Pipeline atualizado

```
concatSegments → resizeAndCrop → normalizeAudio
  → applyEffects   ← nova etapa
  → mixMusic → burnSubtitles → applyOverlays → exportFinal
```

`applyEffects` é pulado se `plan.effects` for vazio (backward compatible).

## Filtro FFmpeg — Zoom

O zoom centralizado usa `scale` (ampliar) + `crop` (recortar ao tamanho original):

```
scale=iw*F:ih*F:enable='between(t,S,E)',crop=iw/F:ih/F:(iw-iw/F)/2:(ih-ih/F)/2:enable='between(t,S,E)'
```

- `scale=iw*F:ih*F` — amplia o frame por fator F (ex: 1.3x)
- `crop=iw/F:ih/F` — recorta à resolução original, centralizado
- Quando `enable=0` (fora do trecho): ambos os filtros são bypassed → frame passa sem mudança

## Edge Cases

| Situação | Comportamento |
|----------|--------------|
| `effects` não definido no preset | `plan.effects = []`, etapa pulada |
| `from >= to` após resolução | Efeito ignorado por `filterActiveEffects` |
| `factor <= 1` em ZoomEffect | Aceito — `factor=1` é zoom neutro (sem efeito visual) |
| `effects` vazios → `-c copy` | Sem re-encode desnecessário |
| Múltiplos efeitos simultâneos | Todos encadeados no mesmo `-vf` |

## Testes

`src/presets/effects.ts` tem funções puras totalmente testáveis:
- `filterActiveEffects` — efeitos válidos, `from >= to`, relativos
- `buildColorFilter` — campos presentes e ausentes, timestamps
- `buildZoomFilter` — expressões scale e crop corretas, timestamps
- `buildEffectVf` — lista vazia (`''`), 1 efeito, múltiplos efeitos encadeados

## O que NÃO está nessa fase

- Velocidade (setpts) — Fase 3b
- Zoom out (factor < 1) — não suportado (produziria bordas pretas)
- Transições suaves de zoom (easing) — não suportado
- Saturação negativa (grayscale via `saturation=0`) — suportado via `saturation: 0`
