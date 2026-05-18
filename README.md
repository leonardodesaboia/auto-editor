# Auto-Editor

Ferramenta local de edição automática de vídeos para redes sociais.

**Modo automático:** `npm run auto` — coloca vídeos em `input/`, recebe vídeos editados em `output/`.

**Modo manual:** `npm run preprocess` + `npm run dev` + `npm run render` — controle total via `video.config.ts`.

**Stack:** Node.js 20+ · TypeScript · FFmpeg · Remotion

---

## Pré-requisitos

### Node.js 20+
```bash
node --version  # deve ser 20+
```

### FFmpeg

**Windows:**
1. Baixe em [github.com/BtbN/FFmpeg-Builds/releases](https://github.com/BtbN/FFmpeg-Builds/releases) → `ffmpeg-master-latest-win64-gpl-shared.zip`
2. Extraia e localize a pasta `bin/` (contém `ffmpeg.exe` e `ffprobe.exe`)
3. Configure no `.env` na raiz do projeto:

```
FFMPEG_PATH=C:\caminho\para\ffmpeg\bin
```

---

## Instalação

```bash
cd C:\Users\User\Documents\auto-editor
npm install
```

---

## Modo Automático

### Como usar

1. Coloque os vídeos `.mp4` em `input/`
2. Opcionalmente, coloque músicas (`.mp3`) em `assets/music/`
3. Rode:

```bash
npm run auto
```

4. Vídeos editados aparecem em `output/`

### O que acontece automaticamente

Para cada vídeo, o sistema:

1. **Analisa** — duração, resolução, fps, presença de áudio, volume médio
2. **Detecta silêncios** — usa FFmpeg para encontrar pausas longas
3. **Busca legenda** — procura `mesmo-nome.srt` em `input/`; se não encontrar, tenta Whisper (se instalado)
4. **Busca música** — escolhe um arquivo aleatório de `assets/music/` (se houver)
5. **Gera plano** — salva `plans/video-edit-plan.json` com todas as decisões
6. **Aplica cortes** — remove silêncios, junta trechos úteis
7. **Redimensiona** — adapta para o formato escolhido (blur background se necessário)
8. **Normaliza áudio** — EBU R128 loudnorm
9. **Mixa música** — com fade in/out, volume reduzido
10. **Aplica legendas** — via filtro FFmpeg
11. **Exporta** — `output/nome-final.mp4`

### Comandos por formato

```bash
npm run auto             # vertical 9:16 (padrão)
npm run auto:vertical    # 1080×1920 — Reels, TikTok, Shorts
npm run auto:square      # 1080×1080 — Feed Instagram
npm run auto:youtube     # 1920×1080 — YouTube
```

### Comandos auxiliares

```bash
npm run analyze          # Só analisa e gera planos (sem renderizar)
npm run render:plans     # Renderiza a partir dos planos existentes
npm run clean            # Limpa arquivos temporários
```

---

## Configuração (`auto-video.config.ts`)

Edite o arquivo `auto-video.config.ts` na raiz do projeto:

```ts
const config: Partial<AutoVideoConfig> = {
  // FORMATO
  defaultFormat: 'vertical',     // 'vertical' | 'square' | 'youtube'

  // SILÊNCIO
  removeSilence: true,
  silenceThreshold: -35,         // dB — abaixo disso é silêncio
  minSilenceDuration: 0.3,       // mínimo para cortar (segundos)
  silencePadding: 0.1,           // margem antes/depois da fala

  // LEGENDAS
  captions: true,
  transcriptionLanguage: 'pt',   // 'pt', 'en', 'es', etc.

  // MÚSICA
  music: true,
  musicVolume: 0.12,             // 0.0 a 1.0
  videoVolume: 1.0,

  // QUALIDADE
  exportCRF: 23,                 // menor = melhor (18-28 é boa faixa)
}
```

---

## Planos de edição

Cada vídeo processado gera um arquivo JSON em `plans/`:

```json
{
  "input": "input/video.mp4",
  "output": "output/video-final.mp4",
  "format": "vertical",
  "segments": [
    { "start": 0.5, "end": 12.3 },
    { "start": 14.1, "end": 27.0 }
  ],
  "title": "Nome Do Video",
  "music": "assets/music/trilha.mp3",
  "analysisNotes": ["Removidos 2 silêncios", "Crop: blur-background (16:9 → vertical)"]
}
```

Para re-renderizar sem re-analisar:
```bash
npm run render:plans
```

---

## Whisper (legendas automáticas)

Se não houver arquivo `.srt` com o mesmo nome do vídeo em `input/`, o sistema tentará usar o Whisper.

**Instalação:**
```bash
pip install openai-whisper
```

O Whisper baixa o modelo (~140MB) na primeira execução. Requer Python 3.8+.

Se o Whisper não estiver instalado, o sistema continua sem legendas — não quebra.

**Legenda manual:** coloque `video.srt` ao lado de `video.mp4` em `input/`.

---

## Modo Manual

Para controle total sobre um vídeo específico:

```ts
// video.config.ts
const config = {
  input: 'input/video.mp4',
  output: 'output/resultado.mp4',
  preset: 'vertical',
  trim: { start: 2, end: 58 },
  title: 'Meu Título',
  captions: { enabled: true, file: 'input/legenda.srt' },
  music: { file: 'assets/music/trilha.mp3', volume: 0.3 },
}
```

```bash
npm run preprocess    # FFmpeg: corta e redimensiona → public/processed.mp4
npm run dev           # Remotion Studio: preview no browser (localhost:3000)
npm run render        # Exporta o vídeo final
```

---

## Todos os comandos npm

| Comando | Ação |
|---------|------|
| `npm run auto` | Processa todos os vídeos (formato padrão) |
| `npm run auto:vertical` | Força 9:16 (1080×1920) |
| `npm run auto:square` | Força 1:1 (1080×1080) |
| `npm run auto:youtube` | Força 16:9 (1920×1080) |
| `npm run analyze` | Analisa e gera planos sem renderizar |
| `npm run render:plans` | Renderiza a partir dos planos em `plans/` |
| `npm run clean` | Remove arquivos de `temp/` |
| `npm run preprocess` | Pré-processa um vídeo (modo manual) |
| `npm run dev` | Abre Remotion Studio |
| `npm run render` | Renderiza (modo manual) |
| `npm test` | Roda os testes unitários |

---

## Estrutura do projeto

```
auto-editor/
├── auto-video.config.ts   ← configuração do modo automático
├── video.config.ts        ← configuração do modo manual
├── .env                   ← FFMPEG_PATH
│
├── input/                 ← coloque seus vídeos aqui
├── output/                ← vídeos editados
├── plans/                 ← planos de edição JSON
├── temp/                  ← arquivos temporários (automático)
├── assets/music/          ← músicas de fundo (.mp3)
│
└── src/
    ├── index.ts           ← CLI entry point
    ├── auto/              ← pipeline automático
    │   ├── autoEdit.ts
    │   ├── batchProcess.ts
    │   ├── analyzeVideo.ts
    │   ├── detectSilence.ts
    │   ├── generateEditPlan.ts
    │   └── applyEditPlan.ts
    ├── ffmpeg/            ← wrappers FFmpeg
    │   ├── ffmpegRunner.ts
    │   ├── videoInfo.ts
    │   ├── audioTools.ts
    │   ├── renderTools.ts
    │   └── subtitleTools.ts
    ├── transcription/     ← integração Whisper
    ├── config/            ← tipos e defaults
    ├── utils/             ← utilitários
    └── remotion/          ← templates visuais (modo manual + Remotion)
```

---

## Problemas comuns

### FFmpeg não encontrado
Configure o `.env`:
```
FFMPEG_PATH=C:\caminho\para\ffmpeg\bin
```

### Nenhum vídeo encontrado
Confirme que os arquivos `.mp4` estão na pasta `input/` (não em subpastas).

### Vídeo com bordas pretas
Configure `cropStrategy: 'blur-background'` no `auto-video.config.ts`.

### Silêncios não detectados
Ajuste `silenceThreshold` para um valor menos negativo (ex: `-30`).

### Renderização lenta (modo manual)
Normal — Remotion renderiza frame a frame. `npm run auto` usa FFmpeg direto, que é muito mais rápido.
