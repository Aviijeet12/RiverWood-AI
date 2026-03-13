'use client'

import { useState, useRef, useEffect } from 'react'
import { Send } from 'lucide-react'

interface Message {
  id: number
  sender: 'AI' | 'Customer'
  content: string
  timestamp: Date
  formattedTime?: string
}

interface ConversationPanelProps {
  messages: Message[]
  onSendMessage: (message: string) => void
}

export default function ConversationPanel({ messages, onSendMessage }: ConversationPanelProps) {
  const [inputValue, setInputValue] = useState('')
  const [formattedMessages, setFormattedMessages] = useState<Message[]>([])
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setFormattedMessages(
      messages.map(msg => ({
        ...msg,
        formattedTime: msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }))
    )
  }, [messages])

  useEffect(() => {
    const container = messagesContainerRef.current
    if (container) {
      container.scrollTop = container.scrollHeight
    }
  }, [formattedMessages])

  const handleSend = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue)
      setInputValue('')
      requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="rounded border border-border bg-card flex flex-col h-full min-h-96 overflow-hidden">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <h2 className="text-lg font-semibold text-foreground">Conversation History</h2>
        <p className="text-xs text-muted-foreground mt-1">Real-time chat with customer</p>
      </div>

      {/* Messages Area */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {formattedMessages.map((message) => (
          <div
            key={message.id}
            className="animate-in fade-in duration-300"
          >
            <div className={`flex ${message.sender === 'AI' ? 'justify-start' : 'justify-end'}`}>
              <div
                className={`max-w-xs lg:max-w-md px-4 py-3 rounded ${
                  message.sender === 'AI'
                    ? 'bg-muted text-foreground'
                    : 'bg-primary text-primary-foreground'
                }`}
              >
                <p className="text-sm leading-relaxed">{message.content}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {message.formattedTime}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="border-t border-border bg-card px-6 py-4">
        <div className="flex gap-3">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            className="flex-1 px-4 py-2 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center justify-center"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
