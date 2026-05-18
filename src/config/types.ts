export type FormatPreset = 'vertical' | 'square' | 'youtube'
export type TemplateType = 'clean' | 'reels' | 'educational'
export type CropStrategy = 'center-crop' | 'blur-background'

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
  music: string | null
  musicVolume: number
  videoVolume: number
  cropStrategy: CropStrategy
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
}
