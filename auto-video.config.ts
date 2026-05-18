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
}

export default config
