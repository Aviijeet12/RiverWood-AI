'use client'

import { useState, useEffect } from 'react'
import { Conversation } from '@/lib/mockApi'
import { Search, CheckCircle2, Clock, AlertCircle } from 'lucide-react'

interface ConversationListProps {
  conversations: Conversation[]
  selectedId: string | null
  loading: boolean
  onSelect: (id: string) => void
}

interface ConversationWithFormatted extends Conversation {
  formattedTime?: string
}

export default function ConversationList({
  conversations,
  selectedId,
  loading,
  onSelect,
}: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [formattedConversations, setFormattedConversations] = useState<ConversationWithFormatted[]>([])

  useEffect(() => {
    setFormattedConversations(
      conversations.map(conv => ({
        ...conv,
        formattedTime: conv.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }))
    )
  }, [conversations])

  const filtered = formattedConversations.filter(conv =>
    conv.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.villaId.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Completed':
        return <CheckCircle2 size={16} className="text-green-600" />
      case 'Pending':
        return <Clock size={16} className="text-primary" />
      case 'Missed':
        return <AlertCircle size={16} className="text-destructive" />
      default:
        return null
    }
  }

  return (
    <div className="rounded border border-border bg-card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-lg font-semibold text-foreground mb-4">All Conversations</h2>
        
        {/* Search Bar */}
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search customers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-2 p-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="p-4 rounded-lg bg-muted/20 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            <p>No conversations found</p>
          </div>
        ) : (
          <div className="space-y-2 p-4">
            {filtered.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => onSelect(conversation.id)}
                className={`w-full text-left p-4 rounded transition-all ${
                  selectedId === conversation.id
                    ? 'bg-primary/10 border border-primary'
                    : 'bg-muted/20 border border-border hover:bg-muted/30'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="font-semibold text-foreground text-sm">{conversation.customerName}</p>
                    <p className="text-xs text-muted-foreground">{conversation.villaId}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {getStatusIcon(conversation.callStatus)}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                  {conversation.lastMessage}
                </p>
                <div className="flex items-center justify-between">
                  <span className={`text-xs px-2 py-1 rounded font-medium ${
                    conversation.callStatus === 'Completed'
                      ? 'bg-green-500/20 text-green-600'
                      : conversation.callStatus === 'Pending'
                      ? 'bg-primary/10 text-primary'
                      : 'bg-destructive/20 text-destructive'
                  }`}>
                    {conversation.callStatus}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {conversation.formattedTime}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
