import { PRESETS } from '../presets/formats.js'
import type { PresetName } from '../presets/formats.js'

export interface TextStyle {
  titleFontSize: number
  captionFontSize: number
  fontFamily: string
  color: string
  strokeColor: string
}

export interface VideoConfig {
  input: string
  output: string
  preset: PresetName
  trim?: {
    start?: number
    end?: number
  }
  title?: string
  subtitle?: string
  bottomText?: string
  captions?: {
    enabled: boolean
    file: string
  }
  music?: {
    file: string
    volume: number
  }
  videoVolume?: number
  textStyle?: Partial<TextStyle>
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  titleFontSize: 72,
  captionFontSize: 56,
  fontFamily: 'sans-serif',
  color: '#FFFFFF',
  strokeColor: '#000000',
}

export function validateConfig(config: VideoConfig): void {
  if (!config.input) throw new Error('config.input é obrigatório')
  if (!config.output) throw new Error('config.output é obrigatório')

  if (!PRESETS[config.preset]) {
    throw new Error(
      `Preset '${config.preset}' inválido. Use: ${Object.keys(PRESETS).join(', ')}`
    )
  }

  if (config.trim) {
    const { start = 0, end } = config.trim
    if (start < 0) throw new Error('trim.start não pode ser negativo')
    if (end !== undefined && end <= start) {
      throw new Error('trim.end deve ser maior que trim.start')
    }
  }

  if (config.music) {
    if (config.music.volume < 0 || config.music.volume > 1) {
      throw new Error('music.volume deve ser entre 0 e 1')
    }
  }

  if (config.videoVolume !== undefined) {
    if (config.videoVolume < 0 || config.videoVolume > 1) {
      throw new Error('videoVolume deve ser entre 0 e 1')
    }
  }
}

export function resolveTextStyle(style?: Partial<TextStyle>): TextStyle {
  return { ...DEFAULT_TEXT_STYLE, ...style }
}
