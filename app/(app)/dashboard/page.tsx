'use client'

import { useEffect, useRef, useState } from 'react'
import VoiceOrb from '@/components/VoiceOrb'
import ConversationPanel from '@/components/ConversationPanel'
import AnalyticsCards from '@/components/AnalyticsCards'
import ControlPanel from '@/components/ControlPanel'
import CustomerProfilePanel from '@/components/CustomerProfilePanel'
import {
  checkBackendHealth,
  AgentSettings,
  AnalyticsData,
  bootstrapConversation,
  Conversation,
  CustomerProfile,
  endCallWithDuration,
  fetchAnalytics,
  fetchCustomerProfile,
  fetchConversationById,
  fetchSettings,
  Message,
  sendPreparedMessage,
  sendChatMessage,
  startCall,
  synthesizeSpeech,
} from '@/lib/mockApi'

type ChatMessage = {
  id: number
  sender: 'AI' | 'Customer'
  content: string
  timestamp: Date
}

const DEFAULT_GREETING =
  'Hi {customerName}, this is Ananya from Riverwood. I wanted to personally share the latest update on your plot at {villaId}. Is this still a good time for a quick update?'

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export default function Dashboard() {
  const [isCallActive, setIsCallActive] = useState(false)
  const [isStartingCall, setIsStartingCall] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isMicMuted, setIsMicMuted] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [apiStatus, setApiStatus] = useState<'connected' | 'reconnecting' | 'offline'>('reconnecting')
  const [transcript, setTranscript] = useState('')
  const [language, setLanguage] = useState<'English' | 'Hindi'>('English')
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null)
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null)
  const [settings, setSettings] = useState<AgentSettings | null>(null)
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null)
  const [callDurationSeconds, setCallDurationSeconds] = useState(0)
  const recognitionRef = useRef<any>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ttsBlockedRef = useRef(false)
  const lastSendRef = useRef<{ text: string; at: number }>({ text: '', at: 0 })
  const lastProcessedSpeechRef = useRef<{ text: string; at: number }>({ text: '', at: 0 })
  const isSpeakingRef = useRef(false)
  const isListeningRef = useRef(false)
  const isCallActiveRef = useRef(false)
  const isMicMutedRef = useRef(false)
  const resumeListeningAfterSpeechRef = useRef(false)
  const activeConversationRef = useRef<Conversation | null>(null)
  const callDurationRef = useRef(0)
  const requestInFlightRef = useRef(false)
  const recognitionRestartTimeoutRef = useRef<number | null>(null)
  const preferredVoicesRef = useRef<SpeechSynthesisVoice[]>([])
  const [voiceInputAvailable, setVoiceInputAvailable] = useState(true)
  const startCallWatchdogRef = useRef<number | null>(null)

  const mapMessages = (rows: Message[]) =>
    rows.map((row) => ({
      id: row.id,
      sender: row.sender,
      content: row.content,
      timestamp: row.timestamp,
    }))

  const mapVoicePreference = (voice: string) => {
    switch (voice) {
      case 'Male - Professional':
        return { voiceId: 'pNInz6obpgDQGcFmaJgB', modelId: 'eleven_turbo_v2_5' }
      case 'Male - Friendly':
        return { voiceId: 'ErXwobaYiN019PkySvjV', modelId: 'eleven_turbo_v2_5' }
      case 'Female - Friendly':
        return { voiceId: 'EXAVITQu4vr4xnSDxMaL', modelId: 'eleven_turbo_v2_5' }
      case 'Female - Human':
      case 'Female - Professional':
      default:
        return { voiceId: 'EXAVITQu4vr4xnSDxMaL', modelId: 'eleven_turbo_v2_5' }
    }
  }

  const stopRecognition = () => {
    const recognition = recognitionRef.current
    if (!recognition) {
      return
    }

    try {
      recognition.stop()
    } catch {
      // Ignore browsers that throw when stop is called while already idle.
    }
  }

  const startRecognition = () => {
    const recognition = recognitionRef.current
    if (!recognition || !isCallActiveRef.current || isMicMutedRef.current || !isListeningRef.current) return

    try {
      recognition.lang = language === 'Hindi' ? 'hi-IN' : 'en-US'
      recognition.start()
      setTranscript(language === 'Hindi' ? 'Sun raha hoon...' : 'Listening...')
    } catch {
      if (recognitionRestartTimeoutRef.current) {
        window.clearTimeout(recognitionRestartTimeoutRef.current)
      }
      recognitionRestartTimeoutRef.current = window.setTimeout(() => {
        if (isListeningRef.current) {
          startRecognition()
        }
      }, 350)
    }
  }

  const requestMicrophoneAccess = async (timeoutMs = 1800) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setTranscript('Microphone access is not available in this browser session. You can still continue by typing.')
      return false
    }

    try {
      const stream = (await Promise.race([
        navigator.mediaDevices.getUserMedia({ audio: true }),
        new Promise<MediaStream>((_, reject) => {
          window.setTimeout(() => reject(new Error('Microphone permission timed out')), timeoutMs)
        }),
      ])) as MediaStream
      stream.getTracks().forEach((track) => track.stop())
      return true
    } catch {
      setTranscript('Microphone access is taking too long or is blocked. The call can continue, and you can unmute again when ready.')
      return false
    }
  }

  const enableVoiceInputForActiveCall = async () => {
    const micGranted = voiceInputAvailable ? await requestMicrophoneAccess() : false

    if (!isCallActiveRef.current) {
      return
    }

    if (!micGranted) {
      setIsMicMuted(true)
      isListeningRef.current = false
      setIsListening(false)
      return
    }

    setIsMicMuted(false)
    isListeningRef.current = true
    setIsListening(true)

    if (isSpeakingRef.current) {
      resumeListeningAfterSpeechRef.current = true
      return
    }

    startRecognition()
    setTranscript(language === 'Hindi' ? 'Aap bol sakte hain, main sun rahi hoon.' : 'You can speak whenever you are ready.')
  }

  const pickPreferredFemaleVoice = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      return null
    }

    const voices = preferredVoicesRef.current.length > 0 ? preferredVoicesRef.current : window.speechSynthesis.getVoices()
    const languagePrefix = language === 'Hindi' ? 'hi' : 'en'
    const scopedVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(languagePrefix))
    const preferredMatchers =
      language === 'Hindi'
        ? [/swara/i, /aditi/i, /priya/i, /kajal/i, /female/i]
        : [/aria/i, /jenny/i, /samantha/i, /ava/i, /susan/i, /zira/i, /female/i]

    for (const matcher of preferredMatchers) {
      const found = scopedVoices.find((voice) => matcher.test(voice.name))
      if (found) {
        return found
      }
    }

    return scopedVoices[0] || voices[0] || null
  }

  const buildGreeting = (conversation: Conversation) => {
    const savedGreeting = settings?.greetingMessage || ''
    const template =
      /construction assistant|riverwood ai assistant/i.test(savedGreeting) ? DEFAULT_GREETING : savedGreeting || DEFAULT_GREETING
    const greeting = template
      .replaceAll('{customerName}', conversation.customerName)
      .replaceAll('{villaId}', conversation.villaId)
      .replaceAll('{stage}', customerProfile?.currentStage || 'Final Inspection')

    const latestUpdate = customerProfile?.propertyUpdates?.[0]
    if (!latestUpdate) {
      return greeting
    }

    return `${greeting} I also wanted to let you know that ${latestUpdate.title.toLowerCase()}.`
  }

  const refreshThread = async (conversationId: string) => {
    const thread = await fetchConversationById(conversationId)
    setActiveConversation(thread.conversation)
    activeConversationRef.current = thread.conversation
    setMessages(mapMessages(thread.messages))
  }

  const ensureConversation = async () => {
    if (activeConversation) {
      return activeConversation
    }

    const created = await bootstrapConversation({
      customerId: '1',
      customerName: 'Sanyam',
      villaId: customerProfile?.propertyInformation.propertyId || 'RWE-S7-PLOT-011',
    })
    await refreshThread(created.id)
    return created
  }

  const speakTextFallback = (text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setIsSpeaking(false)
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language === 'Hindi' ? 'hi-IN' : 'en-US'
    utterance.rate = 0.95
    utterance.pitch = 1.15

    const target = pickPreferredFemaleVoice()
    if (target) {
      utterance.voice = target
    }

    resumeListeningAfterSpeechRef.current = isCallActiveRef.current && isListeningRef.current && !isMicMutedRef.current
    if (resumeListeningAfterSpeechRef.current) {
      stopRecognition()
    }

    utterance.onstart = () => {
      isSpeakingRef.current = true
      setIsSpeaking(true)
    }
    utterance.onend = () => {
      isSpeakingRef.current = false
      setIsSpeaking(false)
      if (resumeListeningAfterSpeechRef.current && recognitionRef.current && isListeningRef.current && !isMicMutedRef.current) {
        startRecognition()
      }
    }
    utterance.onerror = () => {
      isSpeakingRef.current = false
      setIsSpeaking(false)
      if (resumeListeningAfterSpeechRef.current && recognitionRef.current && isListeningRef.current && !isMicMutedRef.current) {
        startRecognition()
      }
    }

    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  const speakText = async (text: string, options?: { preferInstant?: boolean }) => {
    const shouldUseInstantFallback = options?.preferInstant || !settings?.elevenLabsKey
    if (shouldUseInstantFallback) {
      speakTextFallback(text)
      return
    }

    if (ttsBlockedRef.current) {
      speakTextFallback(text)
      return
    }

    isSpeakingRef.current = true
    setIsSpeaking(true)

    try {
      const audioBlob = await synthesizeSpeech(
        text,
        settings ? mapVoicePreference(settings.voice) : mapVoicePreference('Female - Human')
      )

      if (!audioBlob) {
        ttsBlockedRef.current = true
        speakTextFallback(text)
        return
      }
      const audioUrl = URL.createObjectURL(audioBlob)

      if (audioRef.current) {
        audioRef.current.pause()
      }

      const audio = new Audio(audioUrl)
      audioRef.current = audio
      audio.onended = () => {
        isSpeakingRef.current = false
        setIsSpeaking(false)
        URL.revokeObjectURL(audioUrl)
        if (resumeListeningAfterSpeechRef.current && recognitionRef.current && isListeningRef.current && !isMicMutedRef.current) {
          startRecognition()
        }
      }
      audio.onerror = () => {
        isSpeakingRef.current = false
        setIsSpeaking(false)
        URL.revokeObjectURL(audioUrl)
        speakTextFallback(text)
      }

      resumeListeningAfterSpeechRef.current = isCallActiveRef.current && isListeningRef.current && !isMicMutedRef.current
      if (resumeListeningAfterSpeechRef.current) {
        stopRecognition()
      }

      if (!isListeningRef.current) {
        isSpeakingRef.current = false
        setIsSpeaking(false)
        URL.revokeObjectURL(audioUrl)
        return
      }

      await audio.play()
    } catch (_error) {
      ttsBlockedRef.current = true
      speakTextFallback(text)
    }
  }

  const appendMessage = (message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        timestamp: new Date(),
        ...message,
      },
    ])
  }

  const upsertMessage = (message: ChatMessage) => {
    setMessages((prev) => {
      const duplicate = prev.find(
        (entry) =>
          entry.sender === message.sender &&
          entry.content.trim().toLowerCase() === message.content.trim().toLowerCase() &&
          Math.abs(entry.timestamp.getTime() - message.timestamp.getTime()) < 60000
      )

      if (duplicate) {
        return prev
      }

      return [...prev, message]
    })
  }

  const handleSendMessage = async (message: string) => {
    const normalized = message.trim()
    if (!normalized || requestInFlightRef.current) return

    const now = Date.now()
    const isDuplicateBurst =
      lastSendRef.current.text.toLowerCase() === normalized.toLowerCase() &&
      now - lastSendRef.current.at < 1800
    if (isDuplicateBurst) {
      return
    }
    lastSendRef.current = { text: normalized, at: now }

    const conversation = await ensureConversation()
    appendMessage({ sender: 'Customer', content: normalized })

    requestInFlightRef.current = true
    setIsProcessing(true)
    setApiStatus('reconnecting')
    try {
      const result = await sendChatMessage({
        conversationId: conversation.id,
        customerName: conversation.customerName,
        villaId: conversation.villaId,
        stage: customerProfile?.currentStage || 'Final Inspection',
        message: normalized,
        language,
      })
      const reply = result.reply
      if (result.customerProfile) {
        setCustomerProfile(result.customerProfile)
      }
      await refreshThread(conversation.id)
      upsertMessage({
        id: Date.now(),
        sender: 'AI',
        content: reply,
        timestamp: new Date(),
      })
      await speakText(reply)
      setApiStatus('connected')
    } catch (error) {
      console.error('Failed to chat with AI:', error)
      setApiStatus('offline')
      appendMessage({
        sender: 'AI',
        content:
          language === 'Hindi'
            ? 'Maaf kijiye, response generate karne mein issue aaya. Kripya dobara try karein.'
            : 'Sorry, I had trouble generating a response. Please try again.',
      })
    } finally {
      requestInFlightRef.current = false
      setIsProcessing(false)
    }
  }

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const healthy = await checkBackendHealth()
        if (!healthy) {
          throw new Error('health failed')
        }
        setApiStatus('connected')
      } catch (_error) {
        setApiStatus((prev) => (prev === 'offline' ? 'offline' : 'reconnecting'))
      }
    }

    void checkHealth()
    const intervalId = setInterval(() => {
      void checkHealth()
    }, 15000)

    return () => clearInterval(intervalId)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return

    const loadVoices = () => {
      preferredVoicesRef.current = window.speechSynthesis.getVoices()
    }

    loadVoices()
    window.speechSynthesis.onvoiceschanged = loadVoices

    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  useEffect(() => {
    const loadRuntimeSettings = async () => {
    try {
      const data = await fetchSettings()
      setSettings(data)
      setLanguage(data.language)
      } catch (error) {
        console.error('Failed to load runtime settings:', error)
      }
    }

    void loadRuntimeSettings()
  }, [])

  useEffect(() => {
    const loadCustomerProfile = async () => {
      try {
        const profile = await fetchCustomerProfile('1')
        setCustomerProfile(profile)
      } catch (error) {
        console.error('Failed to load customer profile:', error)
      }
    }

    void loadCustomerProfile()
  }, [])

  useEffect(() => {
    if (!customerProfile) {
      return
    }

    void ensureConversation()
  }, [customerProfile?.id])

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const data = await fetchAnalytics()
        setAnalytics(data)
      } catch (error) {
        console.error('Failed to load analytics:', error)
      }
    }

    void loadAnalytics()
  }, [])

  useEffect(() => {
    if (!callStartedAt || !isCallActive) {
      return
    }

    const intervalId = window.setInterval(() => {
      setCallDurationSeconds(Math.max(0, Math.floor((Date.now() - callStartedAt) / 1000)))
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [callStartedAt, isCallActive])

  useEffect(() => {
    activeConversationRef.current = activeConversation
  }, [activeConversation])

  useEffect(() => {
    isCallActiveRef.current = isCallActive
  }, [isCallActive])

  useEffect(() => {
    isMicMutedRef.current = isMicMuted
  }, [isMicMuted])

  useEffect(() => {
    if (isCallActive && isStartingCall) {
      setIsStartingCall(false)
    }
  }, [isCallActive, isStartingCall])

  useEffect(() => {
    callDurationRef.current = callDurationSeconds
  }, [callDurationSeconds])

  useEffect(() => {
    if (!isCallActive || !settings?.callTimeout) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      void handleEndCall()
    }, settings.callTimeout * 1000)

    return () => window.clearTimeout(timeoutId)
  }, [isCallActive, settings?.callTimeout])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SpeechRecognitionAPI) {
      setVoiceInputAvailable(false)
      return
    }

    setVoiceInputAvailable(true)

    const recognition = new SpeechRecognitionAPI()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.lang = language === 'Hindi' ? 'hi-IN' : 'en-US'

    recognition.onresult = (event: any) => {
      const result = event.results[event.results.length - 1]
      const text = result[0]?.transcript?.trim() || ''
      setTranscript(text)

      if (isSpeakingRef.current) {
        return
      }

      if (result.isFinal && text) {
        const speechNow = Date.now()
        const lastSpeech = lastProcessedSpeechRef.current
        const isDuplicateSpeech =
          lastSpeech.text.toLowerCase() === text.toLowerCase() && speechNow - lastSpeech.at < 2500

        if (isDuplicateSpeech) {
          return
        }

        lastProcessedSpeechRef.current = { text, at: speechNow }
        void handleSendMessage(text)
      }
    }

    recognition.onerror = (event: any) => {
      const code = event?.error || 'unknown'
      setTranscript(
        code === 'not-allowed'
          ? 'Microphone permission is blocked. Please allow microphone access and try again.'
          : 'Voice input had a small interruption. I am ready to listen again.'
      )
      if (code === 'not-allowed') {
        setIsMicMuted(true)
        isListeningRef.current = false
        setIsListening(false)
      }
    }

    recognition.onend = () => {
      if (isListeningRef.current && !isSpeakingRef.current && !isMicMutedRef.current) {
        startRecognition()
      }
    }

    recognitionRef.current = recognition

    return () => {
      recognition.stop()
      if (recognitionRestartTimeoutRef.current) {
        window.clearTimeout(recognitionRestartTimeoutRef.current)
      }
    }
  }, [language])

  const handleStartCall = async () => {
    if (isCallActive || isStartingCall) {
      return
    }

    setIsStartingCall(true)
    if (startCallWatchdogRef.current) {
      window.clearTimeout(startCallWatchdogRef.current)
    }
    startCallWatchdogRef.current = window.setTimeout(() => {
      setIsStartingCall(false)
    }, 2500)
    setTranscript(language === 'Hindi' ? 'Call shuru ki ja rahi hai...' : 'Starting your Riverwood call...')

    try {
      const conversation = await bootstrapConversation({
        customerId: '1',
        customerName: customerProfile?.customerName || 'Sanyam',
        villaId: customerProfile?.propertyInformation.propertyId || 'RWE-S7-PLOT-011',
      })

      setActiveConversation(conversation)
      activeConversationRef.current = conversation
      setIsCallActive(true)
      isListeningRef.current = false
      setIsListening(false)
      setIsMicMuted(voiceInputAvailable)
      setCallStartedAt(Date.now())
      setCallDurationSeconds(0)
      setTranscript(
        voiceInputAvailable
          ? 'Call started. I am bringing the microphone online, and you can also type right away if you prefer.'
          : 'Call started. Voice input is not available in this browser, so please use text replies.'
      )

      const greeting = buildGreeting(conversation)
      appendMessage({ sender: 'AI', content: greeting })

      void startCall(conversation.id)
      void refreshThread(conversation.id)
      void speakText(greeting, { preferInstant: true })

      Promise.resolve()
        .then(() =>
          sendPreparedMessage(
            conversation.id,
            greeting,
            conversation.customerName,
            conversation.villaId
          )
        )
        .then(() => refreshThread(conversation.id))
        .catch((error) => {
          console.error('Failed to persist greeting message:', error)
        })

      void enableVoiceInputForActiveCall()
    } catch (error) {
      console.error('Failed to start call:', error)
      setTranscript('I could not start the call right now. Please try again.')
      setIsCallActive(false)
      setIsMicMuted(false)
      setIsListening(false)
      isListeningRef.current = false
      setCallStartedAt(null)
      setCallDurationSeconds(0)
    } finally {
      if (startCallWatchdogRef.current) {
        window.clearTimeout(startCallWatchdogRef.current)
        startCallWatchdogRef.current = null
      }
      setIsStartingCall(false)
    }
  }

  const handleEndCall = async () => {
    const conversation = activeConversationRef.current
    const durationSeconds = callDurationRef.current

    if (conversation) {
      const updatedProfile = await endCallWithDuration(conversation.id, durationSeconds)
      await refreshThread(conversation.id)
      if (updatedProfile) {
        setCustomerProfile(updatedProfile)
      } else {
        try {
          const latestProfile = await fetchCustomerProfile(conversation.customerId)
          setCustomerProfile(latestProfile)
        } catch (error) {
          console.error('Failed to refresh customer profile after call end:', error)
        }
      }
    }

    isListeningRef.current = false
    setIsCallActive(false)
    setIsListening(false)
    setIsMicMuted(false)
    setIsProcessing(false)
    isSpeakingRef.current = false
    setIsSpeaking(false)
    setCallStartedAt(null)
    setTranscript('')

    if (recognitionRef.current) {
      stopRecognition()
    }

    if (startCallWatchdogRef.current) {
      window.clearTimeout(startCallWatchdogRef.current)
      startCallWatchdogRef.current = null
    }

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }

    try {
      const data = await fetchAnalytics()
      setAnalytics(data)
    } catch (error) {
      console.error('Failed to refresh analytics after call end:', error)
    }

    setActiveConversation(null)
    activeConversationRef.current = null
    setCallDurationSeconds(0)
    callDurationRef.current = 0
  }

  const handleMute = () => {
    if (!isCallActive) return

    if (isMicMuted) {
      void (async () => {
        const granted = await requestMicrophoneAccess()
        if (!granted) {
          return
        }
        setIsMicMuted(false)
        isListeningRef.current = true
        setIsListening(true)
        setTranscript(language === 'Hindi' ? 'Aap bol sakte hain, main sun rahi hoon.' : 'Mic is live. I am listening.')
        if (isSpeakingRef.current) {
          resumeListeningAfterSpeechRef.current = true
        } else {
          startRecognition()
        }
      })()
      return
    }

    stopRecognition()
    resumeListeningAfterSpeechRef.current = false
    setIsMicMuted(true)
    isListeningRef.current = false
    setIsListening(false)
    setTranscript('Microphone muted. You can still type your reply anytime.')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="px-4 md:px-8 py-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <h2 className="text-2xl font-bold text-foreground">Customer Care Snapshot</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs px-2 py-1 rounded border ${
                  apiStatus === 'connected'
                    ? 'bg-green-500/10 text-green-600 border-green-500/30'
                    : apiStatus === 'reconnecting'
                      ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                      : 'bg-destructive/10 text-destructive border-destructive/30'
                }`}
              >
                API: {apiStatus === 'connected' ? 'Connected' : apiStatus === 'reconnecting' ? 'Reconnecting' : 'Offline'}
              </span>
              <label className="text-sm text-muted-foreground">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'English' | 'Hindi')}
                className="px-3 py-2 rounded bg-input border border-border text-foreground"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
              </select>
              <span className="text-xs px-2 py-1 rounded border border-border text-muted-foreground">
                Live Call: {formatDuration(callDurationSeconds)}
              </span>
            </div>
          </div>
          <AnalyticsCards analytics={analytics} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <div className="rounded border border-border bg-card p-8 space-y-8">
              <VoiceOrb isListening={isListening} isProcessing={isProcessing} isSpeaking={isSpeaking} />

              <ControlPanel
                isCallActive={isCallActive}
                isStartingCall={isStartingCall}
                isMicMuted={isMicMuted}
                onStartCall={handleStartCall}
                onEndCall={handleEndCall}
                onMute={handleMute}
                transcript={transcript}
                callDurationSeconds={callDurationSeconds}
                successRate={analytics?.successRate?.[0]?.rate ?? 0}
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <ConversationPanel messages={messages} onSendMessage={handleSendMessage} />
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-2xl font-bold text-foreground mb-4">Customer Update Record</h2>
          <CustomerProfilePanel profile={customerProfile} />
        </div>
      </main>
    </div>
  )
}
