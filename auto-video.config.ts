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

  // Legendas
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
  overlayWidth: 200,    // largura padrão de todos os overlays (px)
  overlayHeight: 80,    // altura padrão de todos os overlays (px)
  activePreset: 'teste',
  presets: {
    'teste': {
      overlays: [
        {
          image: 'assets/overlays/logo.png',  // aparece nos primeiros 5 segundos
          position: 'bottom-right',
          from: 0,
          to: 5,
          // width: 150, height: 60,  // opcional: sobrescreve o tamanho padrão
        },
        {
          image: 'assets/overlays/cta.png',   // aparece nos últimos 4 segundos
          position: 'bottom-center',
          from: -4,
          to: 'end',
          // width: 300, height: 100, // opcional: sobrescreve o tamanho padrão
        },
      ]
    }
  },
}

export default config
