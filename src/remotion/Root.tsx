import React from 'react'
import { Composition, registerRoot, staticFile } from 'remotion'
import { VideoComposition } from './VideoComposition.js'
import type { VideoCompositionProps } from './VideoComposition.js'
import { PRESETS } from '../presets/formats.js'
import { DEFAULT_TEXT_STYLE } from '../utils/videoConfig.js'

const DEFAULT_PROPS: VideoCompositionProps = {
  durationInFrames: 300,
  videoVolume: 1,
  title: undefined,
  subtitle: undefined,
  bottomText: undefined,
  captionsEnabled: false,
  captions: [],
  musicSrc: undefined,
  musicVolume: 0.3,
  textStyle: DEFAULT_TEXT_STYLE,
}

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id={PRESETS.vertical.compositionId}
        component={VideoComposition as any}
        width={PRESETS.vertical.width}
        height={PRESETS.vertical.height}
        fps={PRESETS.vertical.fps}
        durationInFrames={300}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={async () => {
          try {
            const res = await fetch(staticFile('metadata.json'))
            const meta = await res.json()
            return { durationInFrames: meta.durationInFrames }
          } catch {
            return { durationInFrames: 300 }
          }
        }}
      />
      <Composition
        id={PRESETS.square.compositionId}
        component={VideoComposition as any}
        width={PRESETS.square.width}
        height={PRESETS.square.height}
        fps={PRESETS.square.fps}
        durationInFrames={300}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={async () => {
          try {
            const res = await fetch(staticFile('metadata.json'))
            const meta = await res.json()
            return { durationInFrames: meta.durationInFrames }
          } catch {
            return { durationInFrames: 300 }
          }
        }}
      />
      <Composition
        id={PRESETS.youtube.compositionId}
        component={VideoComposition as any}
        width={PRESETS.youtube.width}
        height={PRESETS.youtube.height}
        fps={PRESETS.youtube.fps}
        durationInFrames={300}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={async () => {
          try {
            const res = await fetch(staticFile('metadata.json'))
            const meta = await res.json()
            return { durationInFrames: meta.durationInFrames }
          } catch {
            return { durationInFrames: 300 }
          }
        }}
      />
    </>
  )
}

registerRoot(RemotionRoot)
