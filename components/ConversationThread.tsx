'use client'

import { useState, useRef, useEffect } from 'react'
import { Conversation, Message } from '@/lib/mockApi'
import { Send, Mic } from 'lucide-react'

interface MessageWithFormatted extends Message {
  formattedTime?: string
}

interface ConversationThreadProps {
  conversation: Conversation
  messages: Message[]
  onSendMessage: (conversationId: string, message: string) => Promise<void>
}

export default function ConversationThread({
  conversation,
  messages: initialMessages,
  onSendMessage,
}: ConversationThreadProps) {
  const [messages, setMessages] = useState<MessageWithFormatted[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    setMessages(
      initialMessages.map(msg => ({
        ...msg,
        formattedTime: msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }))
    )
  }, [initialMessages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SpeechRecognitionAPI) return

    const recognition = new SpeechRecognitionAPI()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onresult = (event: any) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() || ''
      if (text) {
        setInputValue(text)
      }
      setIsRecording(false)
    }

    recognition.onerror = () => {
      setIsRecording(false)
    }

    recognition.onend = () => {
      setIsRecording(false)
    }

    recognitionRef.current = recognition

    return () => {
      recognition.stop()
    }
  }, [])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isSending) return

    // Optimistically show customer message while backend responds.
    const now = new Date()
    const newUserMessage: MessageWithFormatted = {
      id: messages.length + 1,
      sender: 'Customer',
      content: inputValue,
      timestamp: now,
      formattedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages([...messages, newUserMessage])
    setInputValue('')
    setIsSending(true)
    try {
      await onSendMessage(conversation.id, newUserMessage.content)
    } finally {
      setIsSending(false)
    }
  }

  const handleStartRecording = () => {
    if (!recognitionRef.current) {
      return
    }

    if (isRecording) {
      recognitionRef.current.stop()
      setIsRecording(false)
      return
    }

    try {
      recognitionRef.current.start()
      setIsRecording(true)
    } catch {
      setIsRecording(false)
    }
  }

  return (
    <div className="rounded border border-border bg-card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{conversation.customerName}</h2>
            <p className="text-xs text-muted-foreground mt-1">{conversation.villaId}</p>
          </div>
          <span className={`text-xs px-2 py-1 rounded font-medium ${
            conversation.callStatus === 'Completed'
              ? 'bg-green-500/20 text-green-600'
              : conversation.callStatus === 'Pending'
              ? 'bg-primary/10 text-primary'
              : 'bg-destructive/20 text-destructive'
          }`}>
            {conversation.callStatus}
          </span>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'AI' ? 'justify-start' : 'justify-end'}`}
          >
            <div
              className={`max-w-xs lg:max-w-sm px-4 py-3 rounded ${
                message.sender === 'AI'
                  ? 'bg-muted text-foreground'
                  : 'bg-primary text-primary-foreground'
              }`}
            >
              <p className="text-sm leading-relaxed">{message.content}</p>
              <p className={`text-xs mt-2 ${message.sender === 'AI' ? 'text-muted-foreground' : 'text-primary-foreground/70'}`}>
                {message.formattedTime}
              </p>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-border bg-card px-6 py-4 space-y-3">
        <div className="flex gap-3">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void handleSendMessage()
              }
            }}
            placeholder="Type your message..."
            className="flex-1 px-4 py-2 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isSending}
            className="px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center justify-center"
          >
            <Send size={18} />
          </button>
        </div>

        {/* Voice button */}
        <button
          onClick={handleStartRecording}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded transition-all ${
            isRecording
              ? 'bg-destructive text-destructive-foreground'
              : 'border border-border bg-muted/50 text-foreground hover:bg-muted'
          }`}
        >
          <Mic size={18} />
          {isRecording ? 'Recording...' : 'Voice Input'}
        </button>
      </div>
    </div>
  )
}
