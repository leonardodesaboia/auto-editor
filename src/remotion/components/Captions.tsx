import { useCurrentFrame, useVideoConfig, AbsoluteFill } from 'remotion'
import type { SrtCue } from '../../utils/parseSrt.js'
import type { TextStyle } from '../../utils/videoConfig.js'

interface CaptionsProps {
  cues: SrtCue[]
  style: TextStyle
}

export const Captions: React.FC<CaptionsProps> = ({ cues, style }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const currentTimeSeconds = frame / fps

  const activeCue = cues.find(
    (cue) => currentTimeSeconds >= cue.start && currentTimeSeconds < cue.end
  )

  if (!activeCue) return null

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          bottom: '20%',
          left: '5%',
          right: '5%',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            borderRadius: 12,
            padding: '12px 24px',
            maxWidth: '90%',
            textAlign: 'center',
            fontFamily: style.fontFamily,
            fontSize: style.captionFontSize,
            color: style.color,
            fontWeight: 'bold',
            lineHeight: 1.3,
            whiteSpace: 'pre-line',
          }}
        >
          {activeCue.text}
        </div>
      </div>
    </AbsoluteFill>
  )
}
