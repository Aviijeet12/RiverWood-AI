import { useEffect, useRef } from 'react'

interface VoiceOrbProps {
  isListening: boolean
  isProcessing: boolean
  isSpeaking: boolean
}

export default function VoiceOrb({ isListening, isProcessing, isSpeaking }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId: number

    const animate = () => {
      const width = canvas.width
      const height = canvas.height
      const centerX = width / 2
      const centerY = height / 2

      // Clear canvas
      ctx.fillStyle = 'rgba(15, 17, 23, 0.1)'
      ctx.fillRect(0, 0, width, height)

      const time = Date.now() / 1000

      // Draw animated circles based on state
      if (isListening || isProcessing || isSpeaking) {
        // Outer glow rings
        for (let i = 3; i > 0; i--) {
          const radius = 70 + i * 20 + Math.sin(time * 2) * 5
          const opacity = (1 - i / 4) * 0.3
          
          ctx.strokeStyle = `rgba(59, 130, 246, ${opacity})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Waveform bars (only when listening)
        if (isListening || isSpeaking) {
          const barCount = 12
          for (let i = 0; i < barCount; i++) {
            const angle = (i / barCount) * Math.PI * 2
            const waveHeight = 20 + Math.sin(time * 4 + i * 0.5) * 15
            const x = centerX + Math.cos(angle) * (50 + waveHeight)
            const y = centerY + Math.sin(angle) * (50 + waveHeight)
            
            const nextX = centerX + Math.cos(angle) * 50
            const nextY = centerY + Math.sin(angle) * 50
            
            ctx.strokeStyle = isSpeaking ? 'rgba(248, 81, 73, 0.8)' : 'rgba(59, 130, 246, 0.8)'
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.moveTo(nextX, nextY)
            ctx.lineTo(x, y)
            ctx.stroke()
          }
        }

        // Processing animation
        if (isProcessing) {
          const rotation = time * 2
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(centerX, centerY, 60, rotation, rotation + Math.PI * 1.5)
          ctx.stroke()
        }
      }

      // Main orb
      const orbColor = isSpeaking ? 'rgba(248, 81, 73, 0.8)' : isProcessing ? 'rgba(59, 130, 246, 0.8)' : 'rgba(59, 130, 246, 0.8)'
      const orbGlowColor = isSpeaking ? 'rgba(248, 81, 73, 0.3)' : isProcessing ? 'rgba(59, 130, 246, 0.3)' : 'rgba(59, 130, 246, 0.3)'
      
      // Draw glow
      const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 50)
      gradient.addColorStop(0, orbGlowColor)
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)

      // Draw main circle
      ctx.fillStyle = orbColor
      ctx.beginPath()
      ctx.arc(centerX, centerY, 35, 0, Math.PI * 2)
      ctx.fill()

      // Draw highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.beginPath()
      ctx.arc(centerX - 12, centerY - 12, 12, 0, Math.PI * 2)
      ctx.fill()

      animationId = requestAnimationFrame(animate)
    }

    animate()
    return () => cancelAnimationFrame(animationId)
  }, [isListening, isProcessing, isSpeaking])

  const statusText = isSpeaking ? 'Speaking' : isProcessing ? 'Processing' : isListening ? 'Listening' : 'Ready'
  const statusColor = isSpeaking ? 'text-accent' : isProcessing ? 'text-secondary' : isListening ? 'text-primary' : 'text-muted-foreground'

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="relative w-full max-w-xs">
        {/* Canvas container */}
        <div className="relative aspect-square bg-card rounded-full border border-border overflow-hidden">
          <canvas
            ref={canvasRef}
            width={300}
            height={300}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Status indicator */}
      <div className="text-center space-y-2">
        <p className={`text-sm font-semibold transition-colors ${statusColor}`}>{statusText}</p>
        <p className="text-xs text-muted-foreground">Voice Agent Status</p>
      </div>
    </div>
  )
}
