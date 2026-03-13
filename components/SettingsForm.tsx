'use client'

import { useEffect, useState } from 'react'
import { AgentSettings, synthesizeSpeech } from '@/lib/mockApi'
import { RotateCcw, Save, Volume2 } from 'lucide-react'

interface SettingsFormProps {
  initialSettings: AgentSettings
  onSave: (settings: AgentSettings) => void
  saving: boolean
}

const voiceModelOptions = [
  { label: 'Eleven Multilingual V2', value: 'eleven_multilingual_v2' },
  { label: 'Eleven Turbo V2.5', value: 'eleven_turbo_v2_5' },
]

const voiceOptions = [
  'Female - Human',
  'Female - Professional',
  'Female - Friendly',
  'Male - Professional',
  'Male - Friendly',
]

const voiceIdsByLabel: Record<string, string> = {
  'Female - Human': '21m00Tcm4TlvDq8ikWAM',
  'Female - Professional': '21m00Tcm4TlvDq8ikWAM',
  'Female - Friendly': 'EXAVITQu4vr4xnSDxMaL',
  'Male - Professional': 'pNInz6obpgDQGcFmaJgB',
  'Male - Friendly': 'ErXwobaYiN019PkySvjV',
}

export default function SettingsForm({ initialSettings, onSave, saving }: SettingsFormProps) {
  const [formData, setFormData] = useState(initialSettings)
  const [testingVoice, setTestingVoice] = useState(false)
  const [statusText, setStatusText] = useState('')

  useEffect(() => {
    setFormData(initialSettings)
  }, [initialSettings])

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }))
  }

  const handleSliderChange = (name: string, value: number) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSave = () => {
    setStatusText('Saving settings...')
    onSave(formData)
  }

  const handleReset = () => {
    setFormData(initialSettings)
    setStatusText('Settings reset to the last saved values.')
  }

  const handleTestVoice = async () => {
    setTestingVoice(true)
    setStatusText('Testing the current voice configuration...')

    try {
      const previewText =
        formData.language === 'Hindi'
          ? 'Namaste, main Riverwood support se bol rahi hoon. Yeh aapki current voice setting ka preview hai.'
          : 'Hello, this is Riverwood support. This is a preview of your current voice setting.'

      const audioBlob = await synthesizeSpeech(previewText, {
        voiceId: voiceIdsByLabel[formData.voice] || voiceIdsByLabel['Female - Human'],
        modelId: formData.voiceModel,
      })

      if (audioBlob) {
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        audio.onended = () => URL.revokeObjectURL(audioUrl)
        await audio.play()
        setStatusText('Voice preview played successfully.')
      } else {
        setStatusText('Voice preview could not be generated with the current TTS provider.')
      }
    } catch (error) {
      console.error('Failed to test voice:', error)
      setStatusText('Voice preview failed. Please verify your TTS configuration.')
    } finally {
      setTestingVoice(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded border border-border bg-card p-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">Agent Settings</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Agent Name</label>
            <input
              type="text"
              name="agentName"
              value={formData.agentName}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Language</label>
            <select
              name="language"
              value={formData.language}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Voice</label>
            <select
              name="voice"
              value={formData.voice}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              {voiceOptions.map((voice) => (
                <option key={voice} value={voice}>
                  {voice}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Voice Model</label>
            <select
              name="voiceModel"
              value={formData.voiceModel}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              {voiceModelOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <label className="block text-sm font-medium text-foreground">Greeting Message</label>
          <textarea
            name="greetingMessage"
            value={formData.greetingMessage}
            onChange={handleChange}
            rows={4}
            className="w-full px-4 py-2.5 rounded-lg bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all"
          />
          <p className="text-xs text-muted-foreground">
            You can use placeholders like <code>{'{customerName}'}</code>, <code>{'{villaId}'}</code>, and <code>{'{stage}'}</code>.
          </p>
        </div>

        <button
          onClick={handleTestVoice}
          disabled={testingVoice}
          className="mt-4 flex items-center justify-center gap-2 px-6 py-2.5 rounded border border-border bg-muted/50 text-foreground font-medium hover:bg-muted transition-all disabled:opacity-50"
        >
          <Volume2 size={18} />
          {testingVoice ? 'Testing Voice...' : 'Test Voice'}
        </button>
      </div>

      <div className="rounded border border-border bg-card p-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">LLM Settings</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Model</label>
            <select
              name="llmModel"
              value={formData.llmModel}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              <option value="GPT-4o">GPT-4o</option>
              <option value="GPT-4">GPT-4</option>
              <option value="Gemini">Gemini</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Max Tokens</label>
            <input
              type="number"
              name="maxTokens"
              value={formData.maxTokens}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-medium text-foreground">Temperature</label>
            <span className="text-sm font-bold text-foreground">{formData.temperature.toFixed(2)}</span>
          </div>
          <input
            type="range"
            name="temperature"
            min="0"
            max="1"
            step="0.1"
            value={formData.temperature}
            onChange={(e) => handleSliderChange('temperature', Number(e.target.value))}
            className="w-full h-2 rounded-lg bg-muted/30 border border-border appearance-none cursor-pointer accent-primary"
          />
          <p className="text-xs text-muted-foreground">Lower is more focused. Higher is more flexible.</p>
        </div>
      </div>

      <div className="rounded border border-border bg-card p-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">Call Settings</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Twilio Phone Number</label>
            <input
              type="text"
              name="twilioNumber"
              value={formData.twilioNumber}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Retry Attempts</label>
            <input
              type="number"
              name="callRetryAttempts"
              value={formData.callRetryAttempts}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Call Timeout (seconds)</label>
            <input
              type="number"
              name="callTimeout"
              value={formData.callTimeout}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>
      </div>

      <div className="rounded border border-border bg-card p-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">Integration Settings</h2>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">ElevenLabs API Key</label>
            <input
              type="password"
              name="elevenLabsKey"
              value={formData.elevenLabsKey}
              onChange={handleChange}
              placeholder="Enter your ElevenLabs API key"
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">OpenAI API Key</label>
            <input
              type="password"
              name="openaiKey"
              value={formData.openaiKey}
              onChange={handleChange}
              placeholder="Enter your OpenAI API key"
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Twilio Account SID</label>
            <input
              type="password"
              name="twilioSID"
              value={formData.twilioSID}
              onChange={handleChange}
              placeholder="Enter your Twilio Account SID"
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">Twilio Auth Token</label>
            <input
              type="password"
              name="twilioAuthToken"
              value={formData.twilioAuthToken}
              onChange={handleChange}
              placeholder="Enter your Twilio Auth Token"
              className="w-full px-4 py-2.5 rounded bg-input border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>
      </div>

      {statusText && (
        <div className="rounded border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          {statusText}
        </div>
      )}

      <div className="flex gap-3 flex-col sm:flex-row">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
        >
          <Save size={18} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
        <button
          onClick={handleReset}
          className="flex-1 px-6 py-3 rounded border border-border bg-muted/50 text-foreground font-medium hover:bg-muted transition-all"
        >
          <RotateCcw size={18} className="inline mr-2" />
          Reset
        </button>
      </div>
    </div>
  )
}
