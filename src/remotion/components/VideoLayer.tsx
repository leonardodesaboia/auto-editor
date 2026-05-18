import { Video, AbsoluteFill } from 'remotion'

interface VideoLayerProps {
  volume: number
}

export const VideoLayer: React.FC<VideoLayerProps> = ({ volume }) => {
  return (
    <AbsoluteFill>
      <Video
        src="temp/processed.mp4"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        volume={volume}
      />
    </AbsoluteFill>
  )
}
