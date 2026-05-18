import { runFFprobe, runFFmpeg } from './ffmpegRunner.js'
import { basename } from 'path'
import type { VideoInfo } from '../config/types.js'

function parseFPS(fpsStr: string): number {
  const parts = fpsStr.split('/')
  if (parts.length === 2) {
    const num = parseFloat(parts[0])
    const den = parseFloat(parts[1])
    return den > 0 ? num / den : 0
  }
  return parseFloat(fpsStr) || 0
}

function detectRatio(w: number, h: number): string {
  if (w === 0 || h === 0) return 'unknown'
  const r = w / h
  if (Math.abs(r - 16 / 9) < 0.1) return '16:9'
  if (Math.abs(r - 9 / 16) < 0.1) return '9:16'
  if (Math.abs(r - 1) < 0.05) return '1:1'
  if (Math.abs(r - 4 / 3) < 0.1) return '4:3'
  return 'other'
}

export async function getVideoInfo(filePath: string): Promise<VideoInfo> {
  const raw = await runFFprobe([
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ])

  const data = JSON.parse(raw)
  const videoStream = data.streams?.find((s: any) => s.codec_type === 'video')
  const audioStream = data.streams?.find((s: any) => s.codec_type === 'audio')
  const fmt = data.format ?? {}

  const width = videoStream?.width ?? 0
  const height = videoStream?.height ?? 0
  const fps = parseFPS(videoStream?.r_frame_rate ?? '30/1')
  const duration = parseFloat(fmt.duration ?? '0')
  const bitrate = Math.round(parseInt(fmt.bit_rate ?? '0') / 1000)

  return {
    path: filePath,
    filename: basename(filePath),
    duration,
    width,
    height,
    fps: Math.round(fps * 100) / 100,
    ratio: detectRatio(width, height),
    hasAudio: !!audioStream,
    bitrate,
    avgVolume: null,
  }
}

export async function getAvgVolume(filePath: string): Promise<number | null> {
  const { stderr } = await runFFmpeg([
    '-i', filePath,
    '-af', 'volumedetect',
    '-f', 'null', '-',
  ], { silent: true })
  const match = stderr.match(/mean_volume: ([-\d.]+) dB/)
  return match ? parseFloat(match[1]) : null
}
