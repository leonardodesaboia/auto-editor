import React from 'react'
import { AbsoluteFill } from 'remotion'
import { Captions } from '../components/Captions.js'
import { VideoLayer } from '../components/VideoLayer.js'
import type { SrtCue } from '../../utils/parseSrt.js'
import type { TextStyle } from '../../utils/videoConfig.js'

interface EducationalTemplateProps {
  videoVolume: number
  title?: string
  captions: SrtCue[]
  captionsEnabled: boolean
  textStyle: TextStyle
}

export const EducationalTemplate: React.FC<EducationalTemplateProps> = ({
  videoVolume,
  title,
  captions,
  captionsEnabled,
  textStyle,
}) => (
  <AbsoluteFill>
    <VideoLayer volume={videoVolume} />

    {title && (
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          background: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)',
          padding: '40px 60px 80px',
        }}
      >
        <div
          style={{
            fontFamily: textStyle.fontFamily,
            fontSize: textStyle.titleFontSize,
            color: textStyle.color,
            fontWeight: 'bold',
            textAlign: 'center',
            textShadow: `2px 2px 4px ${textStyle.strokeColor}`,
          }}
        >
          {title}
        </div>
      </div>
    )}

    {captionsEnabled && (
      <Captions
        cues={captions}
        style={{ ...textStyle, captionFontSize: Math.round(textStyle.captionFontSize * 1.1) }}
      />
    )}
  </AbsoluteFill>
)
