import { Audio, Loop, useVideoConfig } from 'remotion'

interface BackgroundMusicProps {
  src: string
  volume: number
}

export const BackgroundMusic: React.FC<BackgroundMusicProps> = ({ src, volume }) => {
  const { durationInFrames } = useVideoConfig()

  return (
    <Loop durationInFrames={durationInFrames}>
      <Audio src={src} volume={volume} />
    </Loop>
  )
}
