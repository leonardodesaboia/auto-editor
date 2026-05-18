# Auto-Editor

Ferramenta local para transformar vídeos brutos em Reels, TikTok, Shorts e Stories.

**Stack:** Node.js + TypeScript + Remotion + FFmpeg

---

## Pré-requisitos

### 1. Node.js 20+

Baixe em [nodejs.org](https://nodejs.org).

Confirme a instalação:
```bash
node --version
```

### 2. FFmpeg

O FFmpeg é necessário para cortar e redimensionar o vídeo antes da composição.

**Windows:**
1. Acesse [gyan.dev/ffmpeg/builds](https://www.gyan.dev/ffmpeg/builds/)
2. Baixe **ffmpeg-release-essentials.zip**
3. Extraia em `C:\ffmpeg\`
4. Adicione `C:\ffmpeg\bin` ao PATH do sistema:
   - Pesquise "variáveis de ambiente" no Windows
   - Em "Variáveis do sistema", edite `Path`
   - Clique em "Novo" e adicione `C:\ffmpeg\bin`
   - Clique OK em tudo
5. Abra um **novo** terminal e confirme:
```bash
ffmpeg -version
```

---

## Instalação

```bash
cd C:\Users\User\Documents\auto-editor
npm install
```

---

## Fluxo de uso

### 1. Adicionar arquivos

| Arquivo | Pasta | Obrigatório |
|---------|-------|-------------|
| Vídeo original (.mp4) | `input/` | ✅ |
| Legendas (.srt) | `input/` | ❌ opcional |
| Música de fundo (.mp3) | `assets/music/` | ❌ opcional |

### 2. Configurar

Edite o arquivo `video.config.ts` na raiz do projeto. Esse é o único arquivo que você precisa editar.

**Exemplo mínimo:**
```ts
const config: VideoConfig = {
  input: 'input/meu-video.mp4',
  output: 'output/video-final.mp4',
  preset: 'vertical',
}
```

**Exemplo completo:**
```ts
const config: VideoConfig = {
  input: 'input/meu-video.mp4',
  output: 'output/video-final.mp4',
  preset: 'vertical',
  trim: { start: 2, end: 58 },
  title: 'Meu Título',
  subtitle: 'Subtítulo opcional',
  captions: { enabled: true, file: 'input/legenda.srt' },
  music: { file: 'assets/music/trilha.mp3', volume: 0.3 },
  videoVolume: 1.0,
  textStyle: {
    titleFontSize: 72,
    captionFontSize: 56,
    color: '#FFFFFF',
    strokeColor: '#000000',
  },
}
```

### 3. Pré-processar

```bash
npm run preprocess
```

O que acontece:
- Verifica FFmpeg no PATH
- Corta o vídeo nos tempos configurados (precisão de milissegundos)
- Redimensiona para o preset escolhido com crop automático
- Salva em `temp/processed.mp4`
- Parseia as legendas e salva em `temp/metadata.json`

> **Atenção:** Rode `npm run preprocess` sempre que mudar o vídeo, o preset ou o trim.

### 4. Pré-visualizar (opcional)

```bash
npm run dev
```

Abre o **Remotion Studio** no navegador em `http://localhost:3000`.

Você pode ver o vídeo, navegar pelo timeline, e verificar textos e layout antes de renderizar.

> **Nota:** No Studio, as legendas ficam ocultas porque `captionsEnabled: false` nos defaultProps. Para pré-visualizá-las, defina `captionsEnabled: true` no `video.config.ts` e rode `npm run preprocess` antes.

### 5. Renderizar

```bash
npm run render
```

Gera o vídeo final. Pode demorar 3-8 minutos por minuto de vídeo (Remotion renderiza frame a frame).

**Comandos por preset:**
```bash
npm run render:vertical   # 1080×1920 (9:16) — Reels, TikTok, Shorts
npm run render:square     # 1080×1080 (1:1)  — Feed Instagram
npm run render:youtube    # 1920×1080 (16:9) — YouTube
```

O arquivo final é salvo em `output/` com o nome configurado em `video.config.ts`.

---

## Referência de configuração

Todos os campos do `video.config.ts`:

```ts
interface VideoConfig {
  // OBRIGATÓRIOS
  input: string            // caminho do vídeo em input/
  output: string           // caminho do arquivo final em output/
  preset: 'vertical' | 'square' | 'youtube'

  // CORTE (opcional)
  trim?: {
    start?: number         // segundos para iniciar (padrão: 0)
    end?: number           // segundos para terminar (padrão: duração total)
  }

  // TEXTOS (todos opcionais)
  title?: string           // texto no topo com destaque
  subtitle?: string        // texto menor abaixo do título
  bottomText?: string      // texto na parte inferior

  // LEGENDAS (opcional)
  captions?: {
    enabled: boolean       // true para ativar
    file: string           // caminho do .srt em input/
  }

  // ÁUDIO (opcional)
  music?: {
    file: string           // caminho em assets/music/
    volume: number         // 0.0 = mudo, 1.0 = volume total
  }
  videoVolume?: number     // volume do áudio original (padrão: 1.0)

  // ESTILO DOS TEXTOS (todos opcionais)
  textStyle?: {
    titleFontSize?: number     // tamanho da fonte do título (padrão: 72)
    captionFontSize?: number   // tamanho das legendas (padrão: 56)
    fontFamily?: string        // família de fonte CSS (padrão: 'sans-serif')
    color?: string             // cor do texto em hex (padrão: '#FFFFFF')
    strokeColor?: string       // cor do contorno em hex (padrão: '#000000')
  }
}
```

---

## Presets de formato

| Preset | Resolução | Proporção | Plataformas |
|--------|-----------|-----------|-------------|
| `vertical` | 1080×1920 | 9:16 | Reels, TikTok, Shorts, Stories |
| `square` | 1080×1080 | 1:1 | Feed Instagram/Facebook |
| `youtube` | 1920×1080 | 16:9 | YouTube horizontal |

---

## Comandos npm

| Comando | Ação |
|---------|------|
| `npm run preprocess` | Pré-processa com FFmpeg → `temp/processed.mp4` + `temp/metadata.json` |
| `npm run dev` | Abre Remotion Studio para preview (localhost:3000) |
| `npm run render` | Renderiza usando o preset do `video.config.ts` |
| `npm run render:vertical` | Renderiza forçando preset vertical (9:16) |
| `npm run render:square` | Renderiza forçando preset square (1:1) |
| `npm run render:youtube` | Renderiza forçando preset youtube (16:9) |
| `npm test` | Roda os testes unitários |

---

## Formato das legendas (.srt)

Coloque o arquivo `.srt` em `input/` e configure o caminho em `video.config.ts`:

```srt
1
00:00:01,000 --> 00:00:03,500
Primeira legenda aqui

2
00:00:05,200 --> 00:00:08,000
Segunda legenda
pode ter duas linhas

3
00:00:10,000 --> 00:00:12,000
Tchau!
```

O formato é: `HH:MM:SS,mmm --> HH:MM:SS,mmm` onde `mmm` são milissegundos.

---

## Problemas comuns

### ❌ `FFmpeg não encontrado no PATH`

**Solução:** Siga as instruções de instalação do FFmpeg. Lembre de abrir um **novo terminal** depois de editar o PATH.

Teste: `ffmpeg -version` deve retornar a versão instalada.

### ❌ `temp/metadata.json não encontrado`

**Solução:** Rode `npm run preprocess` antes de `npm run render`.

O prepare deve ser rodado toda vez que você trocar o vídeo, o preset ou os tempos de corte.

### ❌ `trim.end excede a duração do vídeo`

**Solução:** Verifique a duração real do vídeo com:
```bash
ffprobe -v quiet -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 input/meu-video.mp4
```
Ajuste `trim.end` para um valor menor ou igual à duração.

### ❌ `Arquivo de entrada não encontrado`

**Solução:** Confirme que o arquivo existe em `input/` e que o caminho em `config.input` está correto.

Caminhos são relativos à raiz do projeto. Exemplo: `'input/video.mp4'`.

### ❌ Vídeo com bordas pretas

**Causa:** O vídeo de entrada tem proporção muito diferente do preset, e o crop automático não foi suficiente.

**Solução:** Tente outro preset ou pré-processe o vídeo antes de usar com outra ferramenta.

### ❌ Renderização muito lenta

**Normal.** Remotion renderiza frame a frame (React → PNG → MP4). Um vídeo de 60 segundos a 30fps = 1800 frames a renderizar, o que pode levar 5-10 minutos.

Deixe o terminal aberto e aguarde. O progresso em % é exibido em tempo real.

### ❌ Legendas não aparecem no Remotion Studio

**Esperado.** O Studio usa as `defaultProps` da composição, que não incluem as legendas do seu arquivo `.srt`. As legendas aparecem corretamente no vídeo final após `npm run render`.

---

## Estrutura do projeto

```
auto-editor/
├── video.config.ts        ← ÚNICO arquivo que você edita
│
├── input/                 ← coloque seu vídeo e .srt aqui
├── output/                ← vídeo final gerado aqui
├── temp/                  ← arquivos intermediários (automático, não edite)
│
├── assets/
│   ├── music/             ← músicas de fundo (.mp3)
│   └── fonts/             ← fontes customizadas (futuro)
│
└── src/
    ├── remotion/
    │   ├── Root.tsx                    ← registra composições Remotion
    │   ├── VideoComposition.tsx        ← composição principal
    │   └── components/
    │       ├── VideoLayer.tsx          ← layer do vídeo base
    │       ├── TitleOverlay.tsx        ← textos (título, subtítulo, rodapé)
    │       ├── Captions.tsx            ← legendas sincronizadas
    │       └── BackgroundMusic.tsx     ← música de fundo
    ├── presets/
    │   └── formats.ts                  ← definições de formato (9:16, 1:1, 16:9)
    ├── utils/
    │   ├── videoConfig.ts              ← tipos e validação do config
    │   ├── parseSrt.ts                 ← parser de arquivos .srt
    │   └── time.ts                     ← conversões de frames e segundos
    └── scripts/
        ├── prepare.ts                  ← pré-processamento FFmpeg
        └── render.ts                   ← renderização via Remotion
```

---

## Melhorias futuras

Funcionalidades planejadas para versões futuras:

- **Whisper AI** — geração automática de legendas a partir do áudio do vídeo
- **Detecção de silêncios** — corte automático em pausas longas
- **Highlights automáticos** — identificação de momentos de pico para cortes
- **Templates visuais** — estilos prontos (podcast, news, motivacional, etc.)
- **Interface web** — upload de vídeo, preview, download sem linha de comando
- **Processamento em lote** — processar múltiplos vídeos de uma vez
