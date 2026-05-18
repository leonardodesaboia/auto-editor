import { AbsoluteFill } from 'remotion'
import { VideoLayer } from './components/VideoLayer.js'
import { TitleOverlay } from './components/TitleOverlay.js'
import { Captions } from './components/Captions.js'
import { BackgroundMusic } from './components/BackgroundMusic.js'
import type { SrtCue } from '../utils/parseSrt.js'
import type { TextStyle } from '../utils/videoConfig.js'

export interface VideoCompositionProps {
  durationInFrames: number
  videoVolume: number
  title?: string
  subtitle?: string
  bottomText?: string
  captionsEnabled: boolean
  captions: SrtCue[]
  musicSrc?: string
  musicVolume: number
  textStyle: TextStyle
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  videoVolume,
  title,
  subtitle,
  bottomText,
  captionsEnabled,
  captions,
  musicSrc,
  musicVolume,
  textStyle,
}) => {
  const hasText = title || subtitle || bottomText

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <VideoLayer volume={videoVolume} />

      {hasText && (
        <TitleOverlay
          title={title}
          subtitle={subtitle}
          bottomText={bottomText}
          style={textStyle}
        />
      )}

      {captionsEnabled && captions.length > 0 && (
        <Captions cues={captions} style={textStyle} />
      )}

      {musicSrc && (
        <BackgroundMusic src={musicSrc} volume={musicVolume} />
      )}
    </AbsoluteFill>
  )
}
