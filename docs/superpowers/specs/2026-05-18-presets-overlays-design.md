# Design: Sistema de Presets — Fase 1 (Overlays de Imagem)

**Date:** 2026-05-18  
**Status:** Approved  
**Scope:** Fase 1 — presets nomeados com overlays de imagem. Fase 2 (texto) e Fase 3 (efeitos visuais) são specs separadas.

## Objetivo

Permitir que o usuário defina presets nomeados em `auto-video.config.ts`, onde cada preset contém overlays de imagem com posicionamento e timing configuráveis (fixo ou relativo à duração do vídeo). O preset ativo é aplicado automaticamente no pipeline automático.

## Configuração do Usuário

Em `auto-video.config.ts`:

```ts
const config: Partial<AutoVideoConfig> = {
  activePreset: 'reels-padrao',  // null = sem preset
  presets: {
    'reels-padrao': {
      overlays: [
        {
          image: 'assets/overlays/logo.png',
          position: 'bottom-right',
          from: 0,      // fixo: segundo 0
          to: 4,        // fixo: segundo 4
        },
        {
          image: 'assets/overlays/cta.png',
          position: 'bottom-center',
          from: -5,     // relativo: 5s antes do fim
          to: 'end',    // relativo: até o fim do vídeo
        },
      ]
    },
    'youtube-padrao': {
      overlays: [
        {
          image: 'assets/overlays/logo.png',
          position: 'top-right',
          from: 'start',
          to: 'end',
        },
      ]
    }
  }
}
```

## Timing

| Valor | Significado |
|-------|-------------|
| `0` ou `'start'` | Início do vídeo (segundo 0) |
| `N` (positivo) | Segundo N a partir do início |
| `-N` (negativo) | N segundos antes do fim |
| `'end'` | Fim do vídeo |

A função `resolveTime(value, duration): number` converte todos os casos para segundos absolutos.

## Posições Disponíveis

| Nome | Expressão FFmpeg |
|------|-----------------|
| `top-left` | `x=20:y=20` |
| `top-right` | `x=W-w-20:y=20` |
| `top-center` | `x=(W-w)/2:y=20` |
| `bottom-left` | `x=20:y=H-h-20` |
| `bottom-right` | `x=W-w-20:y=H-h-20` |
| `bottom-center` | `x=(W-w)/2:y=H-h-20` |
| `center` | `x=(W-w)/2:y=(H-h)/2` |

Margem fixa de 20px nas bordas.

## Tipos (src/config/types.ts)

```ts
export type OverlayPosition =
  | 'top-left' | 'top-right' | 'top-center'
  | 'bottom-left' | 'bottom-right' | 'bottom-center'
  | 'center'

export type OverlayTime = number | 'start' | 'end'

export interface OverlayConfig {
  image: string         // caminho para o arquivo de imagem
  position: OverlayPosition
  from: OverlayTime
  to: OverlayTime
}

export interface PresetConfig {
  overlays: OverlayConfig[]
}

// Adicionado em AutoVideoConfig:
//   activePreset: string | null
//   presets: Record<string, PresetConfig>
```

## Tipos adicionados ao EditPlan (src/config/types.ts)

```ts
// Adicionado em EditPlan:
//   overlays: OverlayConfig[]   (array vazio se sem preset ou sem overlays)
```

## Arquitetura

### Novos arquivos

**`src/presets/overlays.ts`**  
Funções puras, testáveis sem FFmpeg:
- `resolveTime(value: OverlayTime, duration: number): number` — converte timing relativo para segundos absolutos
- `positionToFFmpeg(position: OverlayPosition): string` — converte posição nomeada para expressão FFmpeg
- `buildOverlayFilterComplex(overlays: OverlayConfig[], duration: number): string` — monta o `filter_complex` completo para N overlays em cadeia

**`src/ffmpeg/overlayTools.ts`**  
- `applyOverlays(inputPath: string, overlays: OverlayConfig[], duration: number, outputPath: string): Promise<void>` — executa FFmpeg com o filter_complex de overlays

### Arquivos modificados

| Arquivo | Mudança |
|---------|---------|
| `src/config/types.ts` | Adicionar `OverlayPosition`, `OverlayTime`, `OverlayConfig`, `PresetConfig`; adicionar campos em `AutoVideoConfig` e `EditPlan` |
| `src/config/defaultConfig.ts` | `activePreset: null`, `presets: {}` |
| `src/auto/generateEditPlan.ts` | Resolver preset ativo → incluir `overlays` no `EditPlan` |
| `src/auto/applyEditPlan.ts` | Adicionar etapa `applyOverlays` após `burnSubtitles`, antes de `exportFinal` |

## Pipeline atualizado

```
concatSegments → resizeAndCrop → normalizeAudio → mixMusic → burnSubtitles → applyOverlays → exportFinal
```

`applyOverlays` é pulada se `plan.overlays` for array vazio.

## filter_complex para overlays

Para N overlays em cadeia:

```
[0:v][1:v]overlay=x=...:y=...:enable='between(t,S1,E1)'[tmp1];
[tmp1][2:v]overlay=x=...:y=...:enable='between(t,S2,E2)'[tmp2];
...
[tmpN-1][N:v]overlay=...[out]
```

Cada imagem é um input adicional (`-i image.png`). Para 1 overlay:
```
[0:v][1:v]overlay=x=W-w-20:y=H-h-20:enable='between(t,0,4)'[out]
```

## Edge Cases

| Situação | Comportamento |
|----------|--------------|
| `activePreset: null` | `plan.overlays = []`, etapa pulada |
| Preset referenciado não existe | Erro com mensagem clara na geração do plano |
| Imagem não encontrada no disco | Erro no FFmpeg com mensagem clara |
| `from >= to` após resolução | Overlay ignorado (não adicionado ao filtro) |
| Nenhum overlay no preset | `plan.overlays = []`, etapa pulada |

## Testes

Funções puras em `src/presets/overlays.ts` são totalmente testáveis sem FFmpeg:
- `resolveTime` — todos os casos: 0, N, -N, 'start', 'end'
- `positionToFFmpeg` — todas as 7 posições
- `buildOverlayFilterComplex` — 1 overlay, N overlays, array vazio

`applyOverlays` e `generateEditPlan` changes são testadas manualmente rodando o pipeline.

## O que NÃO está nessa fase

- Efeitos de texto (call-to-action animado) — Fase 2
- Efeitos visuais (zoom, speed, color grading) — Fase 3
- Posições customizadas via coordenadas absolutas (x, y numérico)
- Redimensionamento de overlay via config
