# Design: Merge Videos Feature

**Date:** 2026-05-18  
**Status:** Approved

## Overview

Add an `npm run merge` command that concatenates all videos in `input/` into a single file, then runs the full auto-editor pipeline on the result (silence removal, crop, audio normalization, music, subtitles).

## Flow

```
npm run merge
  → scanVideoFiles('input/')
  → mergeVideos(paths, 'temp/merged.mp4')
  → autoEdit('temp/merged.mp4', config)
  → output/merged-final.mp4
```

## Architecture

### New file: `src/auto/mergeInputs.ts`

Exports `mergeVideos(paths: string[], outputPath: string): Promise<void>`.

Uses FFmpeg `filter_complex` with multiple `-i` inputs and hard cuts between videos:

```
ffmpeg -i v1.mp4 -i v2.mp4 -i v3.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[vout][aout]" \
  -map [vout] -map [aout] -c:v libx264 -c:a aac temp/merged.mp4
```

This approach handles videos with different resolutions and codecs. Videos without audio use optional audio streams (`0:a?`).

### Changes to `src/index.ts`

Add `--merge` flag handling:
1. Load user config
2. Scan `input/`
3. Call `mergeVideos` → `temp/merged.mp4`
4. Call `autoEdit('temp/merged.mp4', config, forceFormat)`

### Changes to `package.json`

```json
"merge": "tsx src/index.ts --merge",
"merge:vertical": "tsx src/index.ts --merge vertical",
"merge:square": "tsx src/index.ts --merge square",
"merge:youtube": "tsx src/index.ts --merge youtube"
```

## Edge Cases

| Situation | Behavior |
|-----------|----------|
| 0 videos in `input/` | Warn and exit |
| 1 video in `input/` | Warn that merge is unnecessary, proceed with `autoEdit` directly (skip concat) |
| Videos without audio | Detect with `VideoInfo.hasAudio`; add silent audio stream (`aevalsrc=0`) before concat |
| Videos with different resolutions | filter_complex handles it; `resizeAndCrop` normalizes afterwards |

## What Is NOT Changed

- `npm run auto` behavior is unchanged — still processes each video independently.
- No new config options needed.
- `temp/merged.mp4` is cleaned up by `npm run clean` (already cleans all of `temp/`).
