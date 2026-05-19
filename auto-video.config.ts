import type { AutoVideoConfig } from './src/config/types.js'

const config: Partial<AutoVideoConfig> = {
  // Formato padrão: 'vertical' | 'square' | 'youtube'
  defaultFormat: 'vertical',

  // Template: 'auto' | 'clean' | 'reels' | 'educational'
  defaultTemplate: 'auto',

  // Remoção de silêncio
  removeSilence: true,
  silenceThreshold: -28,     // dB — abaixo disso é silêncio
  minSilenceDuration: 0.4,   // mínimo para cortar (segundos)
  silencePadding: 0.1,       // margem de fala mantida

  // Legendas (requer: pip install openai-whisper)
  captions: false,
  transcriptionLanguage: 'pt',

  // Música de fundo
  music: true,
  musicVolume: 0.12,
  videoVolume: 1.0,

  // Qualidade do vídeo
  exportCRF: 23,

  // Presets de overlays de imagem
  // Coloque as imagens em assets/overlays/ e ative o preset pelo nome
  overlayWidth: 500,    // largura padrão de todos os overlays (px)
  overlayHeight: 200,   // altura padrão de todos os overlays (px)
  activePreset: 'daily-news',
  presets: {
    'daily-news': {
      overlays: [
        {
          image: 'assets/overlays/noticia.png',
          position: 'bottom-center-mid',
          from: 3,
          to: 8,
          width: 620,
          height: 248,
        },
      ],
      captions: {
        animation: 'fade',
        fadeInMs: 150,
        fadeOutMs: 150,
        fontSize: 52,
        fontColor: 'white',
        bold: true,
        outline: 2,
        marginV: 80,
        background: true,
        position: 'bottom',
      },
      effects: [
        {
          type: 'color',
          from: 0,
          to: -1,
          brightness: 0.02,
          contrast: 1.08,
          saturation: 1.0,
        },
        {
          type: 'zoom',
          from: 12,
          to: 16,
          factor: 1.15,
        },
      ],
    },
    'teste-effects': {
      overlays: [
        {
          image: 'assets/overlays/logo.png',  // aparece nos primeiros 5 segundos
          position: 'top-right',              // topo para não colidir com legendas
          from: 0,
          to: 5,
        },
        {
          image: 'assets/overlays/cta.png',   // aparece nos últimos 4 segundos
          position: 'top-center',
          from: -4,
          to: 'end',
        },
      ],
      captions: {
        animation: 'fade',     // 'fade' | 'pop' | 'slide-up'
        fadeInMs: 200,
        fadeOutMs: 200,
        fontSize: 48,
        fontColor: 'white',
        bold: true,
        outline: 2,
        marginV: 60,
        background: true,
        position: 'bottom',
      },
      effects: [
        {
          type: 'color',
          from: 0,
          to: 5,
          brightness: 0.12,
          contrast: 1.18,
          saturation: 1.35,
          gamma: 1.05,
        },
        {
          type: 'zoom',
          from: 2,
          to: 6,
          factor: 1.18,
        },
        {
          type: 'color',
          from: -4,
          to: 'end',
          brightness: -0.03,
          contrast: 1.1,
          saturation: 0.9,
        },
        {
          type: 'zoom',
          from: -3,
          to: 'end',
          factor: 1.1,
        },
      ],
    }
  },
}

export default config
