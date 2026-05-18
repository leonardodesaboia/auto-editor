export interface FormatPreset {
  width: number
  height: number
  fps: number
  compositionId: string
}

export const PRESETS = {
  vertical: {
    width: 1080,
    height: 1920,
    fps: 30,
    compositionId: 'VerticalVideo',
  },
  square: {
    width: 1080,
    height: 1080,
    fps: 30,
    compositionId: 'SquareVideo',
  },
  youtube: {
    width: 1920,
    height: 1080,
    fps: 30,
    compositionId: 'YouTubeVideo',
  },
} satisfies Record<string, FormatPreset>

export type PresetName = keyof typeof PRESETS
