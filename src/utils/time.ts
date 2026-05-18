export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps)
}

export function framesToSeconds(frames: number, fps: number): number {
  if (fps <= 0) throw new Error('fps must be greater than 0')
  return frames / fps
}
