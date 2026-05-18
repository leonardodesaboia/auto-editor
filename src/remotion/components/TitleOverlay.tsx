import { AbsoluteFill } from 'remotion'
import type { TextStyle } from '../../utils/videoConfig.js'

interface TitleOverlayProps {
  title?: string
  subtitle?: string
  bottomText?: string
  style: TextStyle
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  title,
  subtitle,
  bottomText,
  style,
}) => {
  const titleStyle: React.CSSProperties = {
    fontFamily: style.fontFamily,
    fontSize: style.titleFontSize,
    color: style.color,
    textShadow: `2px 2px 4px ${style.strokeColor}, -2px -2px 4px ${style.strokeColor}`,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 1.2,
    padding: '0 80px',
    wordBreak: 'break-word',
  }

  const subtitleStyle: React.CSSProperties = {
    ...titleStyle,
    fontSize: Math.round(style.titleFontSize * 0.6),
    fontWeight: 'normal',
    marginTop: 16,
  }

  const bottomStyle: React.CSSProperties = {
    ...titleStyle,
    fontSize: Math.round(style.titleFontSize * 0.55),
    fontWeight: 'normal',
  }

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Top block: title + subtitle */}
      {(title || subtitle) && (
        <div
          style={{
            position: 'absolute',
            top: 80,
            left: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          {title && <div style={titleStyle}>{title}</div>}
          {subtitle && <div style={subtitleStyle}>{subtitle}</div>}
        </div>
      )}

      {/* Bottom text */}
      {bottomText && (
        <div
          style={{
            position: 'absolute',
            bottom: 80,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div style={bottomStyle}>{bottomText}</div>
        </div>
      )}
    </AbsoluteFill>
  )
}
