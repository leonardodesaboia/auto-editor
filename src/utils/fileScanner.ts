import { readdirSync } from 'fs'
import { join, extname } from 'path'

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm'])

export function scanVideoFiles(inputDir: string): string[] {
  try {
    return readdirSync(inputDir)
      .filter((f) => VIDEO_EXTENSIONS.has(extname(f).toLowerCase()))
      .map((f) => join(inputDir, f))
      .sort()
  } catch {
    return []
  }
}
