export type FormatPreset = 'vertical' | 'square' | 'youtube'
export type TemplateType = 'clean' | 'reels' | 'educational'
export type CropStrategy = 'center-crop' | 'blur-background'
export type OverlayPosition =
  | 'top-left' | 'top-right' | 'top-center'
  | 'bottom-left' | 'bottom-right' | 'bottom-center' | 'bottom-center-mid'
  | 'center'
export type OverlayTime = number | 'start' | 'end'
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

export interface VideoInfo {
  path: string
  filename: string
  duration: number
  width: number
  height: number
  fps: number
  ratio: string
  hasAudio: boolean
  bitrate: number
  avgVolume: number | null
}

export interface SilenceSegment {
  start: number
  end: number
  duration: number
}

export interface EditSegment {
  start: number
  end: number
}

export interface OverlayConfig {
  image: string
  position: OverlayPosition
  from: OverlayTime
  to: OverlayTime
  width?: number
  height?: number
}

export interface ColorEffect {
  type: 'color'
  from: OverlayTime
  to: OverlayTime
  brightness?: number   // -1.0 a 1.0, padrão: 0
  contrast?: number     // 0 a 2, padrão: 1
  saturation?: number   // 0 a 3, padrão: 1
  gamma?: number        // 0.1 a 10, padrão: 1
}

export interface ZoomEffect {
  type: 'zoom'
  from: OverlayTime
  to: OverlayTime
  factor: number        // > 1 para zoom in (ex: 1.3 = 30% mais próximo)
}

export type EffectConfig = ColorEffect | ZoomEffect

export interface PresetConfig {
  overlays: OverlayConfig[]
  captions?: CaptionStyle
  effects?: EffectConfig[]
}

export interface EditPlan {
  input: string
  output: string
  format: FormatPreset
  template: TemplateType
  segments: EditSegment[]
  removedSilences: SilenceSegment[]
  originalDuration: number
  editedDuration: number
  title: string
  captions: boolean
  captionFile: string | null
  captionStyle: CaptionStyle | null
  music: string | null
  musicVolume: number
  videoVolume: number
  cropStrategy: CropStrategy
  overlays: OverlayConfig[]
  effects: EffectConfig[]
  analysisNotes: string[]
  createdAt: string
}

export interface AutoVideoConfig {
  defaultFormat: FormatPreset
  defaultTemplate: TemplateType | 'auto'
  removeSilence: boolean
  silenceThreshold: number
  minSilenceDuration: number
  silencePadding: number
  captions: boolean
  transcriptionLanguage: string
  music: boolean
  musicVolume: number
  videoVolume: number
  cropStrategy: 'auto' | CropStrategy
  exportCRF: number
  inputDir: string
  outputDir: string
  plansDir: string
  tempDir: string
  activePreset: string | null
  presets: Record<string, PresetConfig>
  overlayWidth: number
  overlayHeight: number
}
