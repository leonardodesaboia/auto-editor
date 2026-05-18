import React from 'react'
import { AbsoluteFill, useVideoConfig, useCurrentFrame } from 'remotion'
import { TitleOverlay } from '../components/TitleOverlay.js'
import { Captions } from '../components/Captions.js'
import { VideoLayer } from '../components/VideoLayer.js'
import type { SrtCue } from '../../utils/parseSrt.js'
import type { TextStyle } from '../../utils/videoConfig.js'

interface ReelsTemplateProps {
  videoVolume: number
  title?: string
  captions: SrtCue[]
  captionsEnabled: boolean
  textStyle: TextStyle
}

export const ReelsTemplate: React.FC<ReelsTemplateProps> = ({
  videoVolume,
  title,
  captions,
  captionsEnabled,
  textStyle,
}) => {
  const { durationInFrames } = useVideoConfig()
  const frame = useCurrentFrame()
  const progress = frame / durationInFrames

  return (
    <AbsoluteFill>
      <VideoLayer volume={videoVolume} />

      {/* Progress bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          height: 6,
          width: `${progress * 100}%`,
          background: 'linear-gradient(90deg, #FF6B35, #FF3366)',
          borderRadius: '0 3px 3px 0',
        }}
      />

      {title && (
        <TitleOverlay
          title={title}
          style={{ ...textStyle, titleFontSize: Math.round(textStyle.titleFontSize * 1.1) }}
        />
      )}
      {captionsEnabled && (
        <Captions
          cues={captions}
          style={{ ...textStyle, captionFontSize: Math.round(textStyle.captionFontSize * 1.05) }}
        />
      )}
    </AbsoluteFill>
  )
}
