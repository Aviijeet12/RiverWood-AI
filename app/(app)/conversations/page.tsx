'use client'

import { useState, useEffect } from 'react'
import { fetchConversations, fetchConversationById, sendChatMessage } from '@/lib/mockApi'
import { Conversation, Message } from '@/lib/mockApi'
import ConversationList from '@/components/ConversationList'
import ConversationThread from '@/components/ConversationThread'

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedMessages, setSelectedMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadConversations = async () => {
      try {
        const data = await fetchConversations()
        setConversations(data)
        if (data.length > 0) {
          setSelectedId(data[0].id)
          const threadData = await fetchConversationById(data[0].id)
          setSelectedMessages(threadData.messages)
        }
      } catch (error) {
        console.error('Failed to load conversations:', error)
      } finally {
        setLoading(false)
      }
    }
    loadConversations()
  }, [])

  const handleSelectConversation = async (conversationId: string) => {
    setSelectedId(conversationId)
    try {
      const threadData = await fetchConversationById(conversationId)
      setSelectedMessages(threadData.messages)
    } catch (error) {
      console.error('Failed to load conversation:', error)
    }
  }

  const handleSendMessage = async (conversationId: string, message: string) => {
    const conversation = conversations.find((item) => item.id === conversationId)
    if (!conversation) return

    try {
      await sendChatMessage({
        conversationId,
        message,
        language: 'English',
        customerName: conversation.customerName,
        villaId: conversation.villaId,
        stage: 'Final Inspection',
      })

      const threadData = await fetchConversationById(conversationId)
      setSelectedMessages(threadData.messages)

      const updatedConversations = await fetchConversations()
      setConversations(updatedConversations)
    } catch (error) {
      console.error('Failed to send message:', error)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="px-4 md:px-8 py-8 max-w-7xl mx-auto">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Customer Conversations</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor all AI customer interactions</p>
        </div>

        {/* Two-panel layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
          {/* Left Panel - Conversation List */}
          <div className="lg:col-span-1">
            <ConversationList
              conversations={conversations}
              selectedId={selectedId}
              loading={loading}
              onSelect={handleSelectConversation}
            />
          </div>

          {/* Right Panel - Conversation Thread */}
          <div className="lg:col-span-2">
            {selectedId ? (
              <ConversationThread
                conversation={conversations.find(c => c.id === selectedId)!}
                messages={selectedMessages}
                onSendMessage={handleSendMessage}
              />
            ) : (
              <div className="rounded border border-border bg-card p-8 h-full flex items-center justify-center">
                <p className="text-muted-foreground">Select a conversation to view details</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
