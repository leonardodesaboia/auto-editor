import type { AutoVideoConfig } from './types.js'

export const DEFAULT_CONFIG: AutoVideoConfig = {
  defaultFormat: 'vertical',
  defaultTemplate: 'auto',
  removeSilence: true,
  silenceThreshold: -35,
  minSilenceDuration: 0.3,
  silencePadding: 0.1,
  captions: true,
  transcriptionLanguage: 'pt',
  music: true,
  musicVolume: 0.12,
  videoVolume: 1.0,
  cropStrategy: 'auto',
  exportCRF: 23,
  inputDir: 'input',
  outputDir: 'output',
  plansDir: 'plans',
  tempDir: 'temp',
  activePreset: null,
  presets: {},
}
