'use client'

import { useEffect, useState } from 'react'
import { Wand2 } from 'lucide-react'
import {
  Conversation,
  fetchConversationById,
  fetchConversations,
  generateAIMessage,
  sendPreparedMessage,
} from '@/lib/mockApi'

export default function UpdateForm() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [generatedMessage, setGeneratedMessage] = useState('')
  const [lastCustomerMessage, setLastCustomerMessage] = useState('')
  const [statusText, setStatusText] = useState('')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversationId, setSelectedConversationId] = useState<string>('')
  const [formData, setFormData] = useState({
    customerName: '',
    projectId: '',
    constructionStage: 'Structural Completion',
  })

  useEffect(() => {
    fetchConversations()
      .then((data) => {
        setConversations(data)
        if (data.length > 0) {
          const first = data[0]
          setSelectedConversationId(first.id)
          setFormData({
            customerName: first.customerName,
            projectId: first.villaId,
            constructionStage: 'Structural Completion',
          })
        }
      })
      .catch(() => {
        setFormData({
          customerName: 'Riverwood Customer',
          projectId: 'VILLA-NEW-001',
          constructionStage: 'Structural Completion',
        })
      })
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadLatestCustomerContext = async () => {
      if (!selectedConversationId) {
        if (isMounted) {
          setLastCustomerMessage('')
        }
        return
      }

      try {
        const thread = await fetchConversationById(selectedConversationId)
        const latestCustomer = [...thread.messages].reverse().find((msg) => msg.sender === 'Customer')
        if (isMounted) {
          setLastCustomerMessage(latestCustomer?.content || '')
        }
      } catch (_error) {
        if (isMounted) {
          setLastCustomerMessage('')
        }
      }
    }

    void loadLatestCustomerContext()
    const intervalId = window.setInterval(() => {
      void loadLatestCustomerContext()
    }, 3000)

    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [selectedConversationId])

  const handleConversationSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value
    setSelectedConversationId(id)
    const conv = conversations.find((c) => c.id === id)
    if (conv) {
      setFormData((prev) => ({
        ...prev,
        customerName: conv.customerName,
        projectId: conv.villaId,
      }))
      setGeneratedMessage('')
      setStatusText('')
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    setStatusText('Generating a tailored update from live customer and project data...')
    try {
      const message = await generateAIMessage(
        formData.customerName,
        formData.projectId,
        formData.constructionStage,
        selectedConversationId || undefined
      )
      setGeneratedMessage(message)
      setStatusText('Draft ready. You can edit the message before sending it to the customer.')
    } catch (error) {
      console.error('Failed to generate AI update:', error)
      setStatusText('Failed to generate update. Please retry.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSendToCustomer = async () => {
    if (!generatedMessage || !selectedConversationId) {
      return
    }

    setIsSending(true)
    setStatusText('Sending message to the live conversation...')
    try {
      await sendPreparedMessage(selectedConversationId, generatedMessage)
      const thread = await fetchConversationById(selectedConversationId)
      const latestCustomer = [...thread.messages].reverse().find((msg) => msg.sender === 'Customer')
      setLastCustomerMessage(latestCustomer?.content || '')
      setStatusText('Message sent to customer conversation successfully.')
    } catch (error) {
      console.error('Failed to send prepared message:', error)
      setStatusText('Failed to send message. Please retry.')
    } finally {
      setIsSending(false)
    }
  }

  const stages = [
    'Foundation',
    'Structural Completion',
    'MEP Installation',
    'Finishing',
    'Final Inspection',
    'Handover',
  ]

  return (
    <div className="rounded border border-border bg-card p-8">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-foreground">Generate AI Update</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Select a customer, keep watching the latest customer context, and generate a personalized Riverwood update.
        </p>
      </div>

      {conversations.length > 0 && (
        <div className="mb-4 space-y-2">
          <label className="block text-sm font-medium text-foreground">Select Customer</label>
          <select
            value={selectedConversationId}
            onChange={handleConversationSelect}
            className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          >
            {conversations.map((conv) => (
              <option key={conv.id} value={conv.id} className="bg-card text-foreground">
                {conv.customerName} - {conv.villaId}
              </option>
            ))}
          </select>
        </div>
      )}

      {lastCustomerMessage && (
        <div className="mb-4 p-4 rounded border border-border bg-muted/30">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">
            Latest Customer Context
          </p>
          <p className="text-sm text-foreground">{lastCustomerMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Customer Name</label>
          <input
            type="text"
            name="customerName"
            value={formData.customerName}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            placeholder="Enter customer name"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Project / Villa ID</label>
          <input
            type="text"
            name="projectId"
            value={formData.projectId}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            placeholder="Enter project ID"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Construction Stage</label>
          <select
            name="constructionStage"
            value={formData.constructionStage}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          >
            {stages.map((stage) => (
              <option key={stage} value={stage} className="bg-card text-foreground">
                {stage}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-px bg-border mb-6" />

      <div className="mb-6 p-5 rounded border border-border bg-muted/30 space-y-3 min-h-24">
        <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">AI Generated Message</p>
        <textarea
          value={generatedMessage}
          onChange={(e) => setGeneratedMessage(e.target.value)}
          placeholder='Click "Generate AI Update" to create a personalized message for the selected customer.'
          className="min-h-28 w-full resize-y rounded border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>

      {statusText && <p className="text-sm text-muted-foreground mb-4">{statusText}</p>}

      <div className="flex gap-3 flex-col sm:flex-row">
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !formData.customerName || !formData.projectId}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
        >
          <Wand2 size={18} />
          {isGenerating ? 'Generating...' : 'Generate AI Update'}
        </button>
        <button
          onClick={handleSendToCustomer}
          disabled={!generatedMessage || !selectedConversationId || isSending}
          className="flex-1 px-6 py-3 rounded border border-border bg-muted/50 text-foreground font-medium hover:bg-muted disabled:opacity-50 transition-all"
        >
          {isSending ? 'Sending...' : 'Send to Customer'}
        </button>
      </div>
    </div>
  )
}
