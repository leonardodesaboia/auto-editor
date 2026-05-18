import React from 'react'
import { AbsoluteFill } from 'remotion'
import { TitleOverlay } from '../components/TitleOverlay.js'
import { Captions } from '../components/Captions.js'
import { VideoLayer } from '../components/VideoLayer.js'
import type { SrtCue } from '../../utils/parseSrt.js'
import type { TextStyle } from '../../utils/videoConfig.js'

interface CleanTemplateProps {
  videoVolume: number
  title?: string
  captions: SrtCue[]
  captionsEnabled: boolean
  textStyle: TextStyle
}

export const CleanTemplate: React.FC<CleanTemplateProps> = ({
  videoVolume,
  title,
  captions,
  captionsEnabled,
  textStyle,
}) => (
  <AbsoluteFill>
    <VideoLayer volume={videoVolume} />
    {title && <TitleOverlay title={title} style={textStyle} />}
    {captionsEnabled && <Captions cues={captions} style={textStyle} />}
  </AbsoluteFill>
)
