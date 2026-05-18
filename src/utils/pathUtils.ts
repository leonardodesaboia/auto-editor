import { basename, extname, join } from 'path'
import { mkdirSync } from 'fs'

export function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true })
}

export function stemName(filePath: string): string {
  return basename(filePath, extname(filePath))
}

export function titleFromFilename(filename: string): string {
  return stemName(filename)
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function outputPath(
  outputDir: string,
  input: string,
  suffix = 'final',
  ext = 'mp4'
): string {
  return join(outputDir, `${stemName(input)}-${suffix}.${ext}`)
}

export function tempPath(
  tempDir: string,
  input: string,
  suffix: string,
  ext = 'mp4'
): string {
  return join(tempDir, `${stemName(input)}-${suffix}.${ext}`)
}
