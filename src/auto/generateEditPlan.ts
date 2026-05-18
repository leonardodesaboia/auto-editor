import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { titleFromFilename, stemName } from '../utils/pathUtils.js'
import type {
  VideoInfo,
  SilenceSegment,
  EditPlan,
  EditSegment,
  FormatPreset,
  TemplateType,
  CropStrategy,
  AutoVideoConfig,
  OverlayConfig,
  CaptionStyle,
  EffectConfig,
} from '../config/types.js'

const EDUCATIONAL_KEYWORDS = [
  'aula', 'tutorial', 'dica', 'explicacao', 'estudo',
  'como', 'aprenda', 'entenda',
]

export function selectTemplate(filename: string, format: FormatPreset): TemplateType {
  const base = filename.toLowerCase()
  if (EDUCATIONAL_KEYWORDS.some((k) => base.includes(k))) return 'educational'
  if (format === 'vertical') return 'reels'
  return 'clean'
}

export function selectCropStrategy(
  ratio: string,
  format: FormatPreset,
  strategy: 'auto' | CropStrategy
): CropStrategy {
  if (strategy !== 'auto') return strategy
  if (format === 'vertical' && (ratio === '16:9' || ratio === '4:3')) return 'blur-background'
  return 'center-crop'
}

export function silencesToSegments(
  silences: SilenceSegment[],
  duration: number,
  padding: number,
  minSilenceDuration = 0.3
): EditSegment[] {
  if (silences.length === 0) return [{ start: 0, end: duration }]

  const significant = silences.filter(
    (s) => s.duration >= minSilenceDuration || s.end === -1
  )

  if (significant.length === 0) return [{ start: 0, end: duration }]

  const segments: EditSegment[] = []
  let cursor = 0

  for (const silence of significant) {
    const segEnd = Math.min(silence.start + padding, duration)
    if (segEnd > cursor + 0.1) {
      segments.push({ start: cursor, end: segEnd })
    }
    const nextStart =
      silence.end === -1 ? duration : Math.max(0, silence.end - padding)
    cursor = nextStart
  }

  if (cursor < duration - 0.1) {
    segments.push({ start: cursor, end: duration })
  }

  return segments.filter((s) => s.end - s.start > 0.1)
}

function resolvePresetOverlays(config: AutoVideoConfig): OverlayConfig[] {
  if (!config.activePreset) return []
  const preset = config.presets[config.activePreset]
  if (!preset) {
    throw new Error(
      `Preset "${config.activePreset}" não encontrado em config.presets`
    )
  }
  return preset.overlays.map((o) => ({
    ...o,
    width:  o.width  ?? config.overlayWidth,
    height: o.height ?? config.overlayHeight,
  }))
}

function resolvePresetCaptionStyle(config: AutoVideoConfig): CaptionStyle | null {
  if (!config.activePreset) return null
  const preset = config.presets[config.activePreset]
  if (!preset) return null
  return preset.captions ?? null
}

function resolvePresetEffects(config: AutoVideoConfig): EffectConfig[] {
  if (!config.activePreset) return []
  const preset = config.presets[config.activePreset]
  if (!preset) return []
  return preset.effects ?? []
}

export function generateEditPlan(
  info: VideoInfo,
  silences: SilenceSegment[],
  config: AutoVideoConfig,
  forceFormat?: FormatPreset,
  captionFile?: string | null,
  musicFile?: string | null
): EditPlan {
  const format = forceFormat ?? config.defaultFormat

  const segments = config.removeSilence
    ? silencesToSegments(
        silences,
        info.duration,
        config.silencePadding,
        config.minSilenceDuration
      )
    : [{ start: 0, end: info.duration }]

  const editedDuration = segments.reduce((sum, s) => sum + (s.end - s.start), 0)

  const template =
    config.defaultTemplate === 'auto'
      ? selectTemplate(info.filename, format)
      : (config.defaultTemplate as TemplateType)

  const cropStrategy = selectCropStrategy(info.ratio, format, config.cropStrategy)
  const overlays = resolvePresetOverlays(config)
  const captionStyle = resolvePresetCaptionStyle(config)
  const effects = resolvePresetEffects(config)

  const notes: string[] = []
  if (config.removeSilence) {
    const removed = silences.filter(
      (s) => s.duration >= config.minSilenceDuration
    ).length
    notes.push(`Removidos ${removed} silêncios`)
  }
  notes.push(`Crop: ${cropStrategy} (${info.ratio} → ${format})`)
  if (!captionFile) notes.push('Legenda: não encontrada')
  if (captionStyle) notes.push(`Legenda animada: ${captionStyle.animation}`)
  if (effects.length > 0) notes.push(`Efeitos visuais: ${effects.length} (cor/zoom)`)
  if (overlays.length > 0) notes.push(`Preset: ${config.activePreset} (${overlays.length} overlays)`)

  return {
    input: info.path,
    output: join(config.outputDir, `${stemName(info.filename)}-final.mp4`),
    format,
    template,
    segments,
    removedSilences: silences,
    originalDuration: info.duration,
    editedDuration,
    title: titleFromFilename(info.filename),
    captions: config.captions && !!captionFile,
    captionFile: captionFile ?? null,
    captionStyle,
    music: musicFile ?? null,
    musicVolume: config.musicVolume,
    videoVolume: config.videoVolume,
    cropStrategy,
    overlays,
    effects,
    analysisNotes: notes,
    createdAt: new Date().toISOString(),
  }
}

export function saveEditPlan(plan: EditPlan, plansDir: string): string {
  mkdirSync(plansDir, { recursive: true })
  const planPath = join(plansDir, `${stemName(plan.input)}-edit-plan.json`)
  writeFileSync(planPath, JSON.stringify(plan, null, 2))
  return planPath
}
