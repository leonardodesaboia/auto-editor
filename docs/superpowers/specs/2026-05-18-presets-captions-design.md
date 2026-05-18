# Design: Sistema de Presets — Fase 2 (Legendas Animadas)

**Date:** 2026-05-18  
**Status:** Approved  
**Depende de:** Fase 1 (overlays de imagem) — já implementada

## Objetivo

Permitir que presets definam estilo e animação para as legendas geradas pelo Whisper. As frases aparecem e somem com animação configurável (fade, pop, slide-up), cor, fonte e fundo customizáveis. Backward compatible: presets sem `captions` continuam usando o `burnSubtitles` atual sem animação.

## Configuração do Usuário

```ts
const config: Partial<AutoVideoConfig> = {
  captions: true,           // Whisper deve estar habilitado
  activePreset: 'reels-animado',
  presets: {
    'reels-animado': {
      overlays: [...],
      captions: {
        animation: 'fade',   // 'fade' | 'pop' | 'slide-up'
        fadeInMs: 200,       // duração do fade de entrada (ms)
        fadeOutMs: 200,      // duração do fade de saída (ms)
        fontSize: 18,
        fontColor: 'white',  // 'white' | 'yellow' | '#RRGGBB'
        bold: true,
        outline: 2,          // espessura da borda do texto (px)
        marginV: 60,         // margem vertical em relação à borda
        background: true,    // fundo semitransparente atrás do texto
        position: 'bottom',  // 'bottom' | 'top' | 'middle'
      }
    }
  }
}
```

## Animações

| Tipo | Comportamento | ASS tag |
|------|--------------|---------|
| `fade` | Fade in + fade out | `{\fad(fadeInMs,fadeOutMs)}` |
| `pop` | Aparece instantâneo + fade out | `{\fad(0,fadeOutMs)}` |
| `slide-up` | Sobe 50px durante fadeInMs + fade out | `{\move(cx,y+50,cx,y,0,fadeInMs)\fad(0,fadeOutMs)}` |

## Cores

`fontColor` aceita:
- Nomes: `'white'`, `'yellow'`, `'black'`
- Hex CSS: `'#FF0000'` → convertido para ASS BGR: `&H000000FF&`

## Tipos (src/config/types.ts)

```ts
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

// PresetConfig atualizado:
export interface PresetConfig {
  overlays: OverlayConfig[]
  captions?: CaptionStyle   // opcional — sem isso usa burnSubtitles atual
}

// EditPlan atualizado:
// captionStyle: CaptionStyle | null  (null = sem estilo animado)
```

## Arquitetura

### Novo arquivo: `src/transcription/srtToAss.ts`

Funções puras, testáveis sem FFmpeg:

**`parseSrtEntries(srtContent: string): SrtEntry[]`**
```ts
interface SrtEntry { index: number; start: string; end: string; text: string }
```
Parseia o conteúdo SRT em entradas estruturadas.

**`colorToAss(color: string): string`**
Converte cor para formato ASS BGR: `'white'` → `'&H00FFFFFF&'`, `'#FF0000'` → `'&H000000FF&'`.

**`buildAnimationTag(style: CaptionStyle, cx: number, y: number): string`**
Retorna a tag ASS de animação para cada linha de diálogo:
- `fade`: `{\fad(200,200)}`
- `pop`: `{\fad(0,200)}`
- `slide-up`: `{\move(540,1010,540,960,0,200)\fad(0,200)}` (usando cx e y resolvidos)

**`convertSrtToAss(srtContent: string, style: CaptionStyle, videoWidth: number, videoHeight: number): string`**
Orquestra as funções acima e retorna o conteúdo completo do arquivo ASS:
- `[Script Info]` — resolução do vídeo
- `[V4+ Styles]` — fonte, cor, borda, fundo, alinhamento
- `[Events]` — uma linha `Dialogue` por entrada SRT com a tag de animação

### Arquivos modificados

| Arquivo | Mudança |
|---------|---------|
| `src/config/types.ts` | Adicionar `CaptionAnimation`, `CaptionPosition`, `CaptionStyle`; campo `captions?` em `PresetConfig`; campo `captionStyle: CaptionStyle \| null` em `EditPlan` |
| `src/config/defaultConfig.ts` | Sem mudança (captionStyle vem do preset) |
| `src/auto/generateEditPlan.ts` | `resolvePresetCaptionStyle(config)` → inclui `captionStyle` no `EditPlan` |
| `src/auto/applyEditPlan.ts` | Se `captionStyle` presente: `convertSrtToAss` → salva temp `.ass` → `burnSubtitles(ass)` |

## Pipeline atualizado

```
... → burnSubtitles:
  se plan.captionStyle && plan.captionFile:
    content = readFile(plan.captionFile)
    ass = convertSrtToAss(content, plan.captionStyle, w, h)
    writeFile(tempAss, ass)
    burnSubtitles(current, tempAss, tempSub)
  senão se plan.captions && plan.captionFile:
    burnSubtitles(current, plan.captionFile, tempSub)  ← sem animação
→ applyOverlays → exportFinal
```

A resolução `(w, h)` vem de `FORMAT_DIMS[plan.format]` (já definido em `renderTools.ts`):
- `vertical` → 1080×1920
- `square` → 1080×1080
- `youtube` → 1920×1080

## ASS — Estrutura do arquivo gerado

```
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Outline, Shadow, Alignment, MarginV
Style: Default,Arial,18,&H00FFFFFF&,&H00000000&,&H80000000&,1,2,1,2,60

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,{\fad(200,200)}Olá, hoje vou mostrar...
Dialogue: 0,0:00:03.80,0:00:06.20,Default,,0,0,0,,{\fad(200,200)}como editar vídeos automaticamente
```

## Posições (ASS Alignment)

| `position` | ASS Alignment |
|------------|--------------|
| `bottom` | 2 (centro-baixo) |
| `top` | 8 (centro-cima) |
| `middle` | 5 (centro-meio) |

## Edge Cases

| Situação | Comportamento |
|----------|--------------|
| `captions: false` no config | Legenda não gerada, etapa pulada |
| Whisper não disponível | `captionFile: null`, etapa pulada (comportamento atual) |
| Preset sem campo `captions` | `captionStyle: null`, usa `burnSubtitles` sem animação |
| SRT vazio | Retorna ASS com `[Events]` vazio, `burnSubtitles` não renderiza nada |
| Cor inválida em `fontColor` | Lança erro com mensagem clara |

## Testes

Funções puras em `src/transcription/srtToAss.ts` totalmente testáveis:
- `parseSrtEntries` — SRT com 1 entrada, múltiplas entradas, SRT vazio
- `colorToAss` — nomes conhecidos, hex CSS, cor inválida lança erro
- `buildAnimationTag` — todas as 3 animações com valores corretos
- `convertSrtToAss` — verifica `[Script Info]`, `[V4+ Styles]`, `[Events]` no output

## O que NÃO está nessa fase

- Efeitos visuais no vídeo (zoom, speed, color grading) — Fase 3
- Legenda palavra-por-palavra (karaokê) — requer Whisper com `--word_timestamps`
- Fontes customizadas além das do sistema
