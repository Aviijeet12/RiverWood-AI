import { Mic, MicOff, Phone } from 'lucide-react'

interface ControlPanelProps {
  isCallActive: boolean
  isStartingCall: boolean
  isMicMuted: boolean
  transcript: string
  onStartCall: () => void
  onEndCall: () => void
  onMute: () => void
  callDurationSeconds: number
  successRate: number
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export default function ControlPanel({
  isCallActive,
  isStartingCall,
  isMicMuted,
  transcript,
  onStartCall,
  onEndCall,
  onMute,
  callDurationSeconds,
  successRate,
}: ControlPanelProps) {
  return (
    <div className="space-y-6">
      {/* Control Buttons */}
      <div className="flex gap-3 flex-col">
        <button
          onClick={onStartCall}
          disabled={isCallActive || isStartingCall}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
        >
          <Phone size={18} />
          {isStartingCall ? 'Starting Call...' : 'Start Call'}
        </button>

        <button
          onClick={onEndCall}
          disabled={!isCallActive}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded border border-destructive/50 bg-destructive/10 text-destructive font-medium hover:bg-destructive/20 disabled:opacity-50 transition-all"
        >
          <Phone size={18} />
          End Call
        </button>

        <button
          onClick={onMute}
          disabled={!isCallActive}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded border border-border bg-muted/50 text-foreground font-medium hover:bg-muted transition-all"
        >
          {isMicMuted ? (
            <>
              <MicOff size={18} />
              Unmute Mic
            </>
          ) : (
            <>
              <Mic size={18} />
              Mute Mic
            </>
          )}
        </button>
      </div>

      {/* Transcript Display */}
      {transcript && (
        <div className="p-4 rounded border border-border bg-muted/30 space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Live Transcript</p>
          <p className="text-sm text-foreground leading-relaxed">{transcript}</p>
        </div>
      )}

      {/* Connection Status */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Connection</p>
          <span className={`text-xs font-medium px-2 py-1 rounded ${
            isCallActive 
              ? 'bg-green-500/20 text-green-600 border border-green-500/30' 
              : 'bg-muted text-muted-foreground border border-border'
          }`}>
            {isCallActive ? (isMicMuted ? 'Muted' : 'Connected') : 'Idle'}
          </span>
        </div>
        <div className="h-1 rounded-full bg-border overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              isCallActive 
                ? 'bg-primary w-full' 
                : 'bg-muted-foreground/30 w-0'
            }`}
          />
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded border border-border bg-muted/30">
          <p className="text-xs text-muted-foreground">Call Duration</p>
          <p className="text-lg font-bold text-foreground mt-1">{formatDuration(callDurationSeconds)}</p>
        </div>
        <div className="p-3 rounded border border-border bg-muted/30">
          <p className="text-xs text-muted-foreground">Success Rate</p>
          <p className="text-lg font-bold text-foreground mt-1">{successRate}%</p>
        </div>
      </div>
    </div>
  )
}
