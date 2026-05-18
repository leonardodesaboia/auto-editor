import { existsSync } from 'fs'

export function srtExists(srtPath: string): boolean {
  return existsSync(srtPath)
}

export function srtPathForVideo(videoPath: string): string {
  return videoPath.replace(/\.[^.]+$/, '.srt')
}
