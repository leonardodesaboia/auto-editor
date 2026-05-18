import type { VideoConfig } from './src/utils/videoConfig.js'

const config: VideoConfig = {
  // Arquivo de entrada (coloque em input/)
  input: 'input/meu-video.mp4',

  // Arquivo de saída
  output: 'output/video-final.mp4',

  // Preset: 'vertical' (9:16) | 'square' (1:1) | 'youtube' (16:9)
  preset: 'vertical',

  // Corte do vídeo em segundos (remova se não quiser cortar)
  trim: {
    start: 0,
    end: 60,
  },

  // Textos (remova ou deixe undefined para não exibir)
  title: 'Meu título aqui',
  subtitle: 'Subtítulo opcional',
  bottomText: undefined,

  // Legendas (coloque o .srt em input/)
  captions: {
    enabled: false,
    file: 'input/legenda.srt',
  },

  // Música de fundo (coloque o arquivo em assets/music/)
  music: {
    file: 'assets/music/trilha.mp3',
    volume: 0.3,
  },

  // Volume do áudio original do vídeo (0 = mudo, 1 = original)
  videoVolume: 1.0,

  // Estilo dos textos
  textStyle: {
    titleFontSize: 72,
    captionFontSize: 56,
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    strokeColor: '#000000',
  },
}

export default config
