'use client'

import { useState, useEffect } from 'react'
import { fetchSettings, saveSettings } from '@/lib/mockApi'
import { AgentSettings } from '@/lib/mockApi'
import SettingsForm from '@/components/SettingsForm'

export default function SettingsPage() {
  const [settings, setSettings] = useState<AgentSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [statusText, setStatusText] = useState('')

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSettings()
        setSettings(data)
      } catch (error) {
        console.error('Failed to load settings:', error)
      } finally {
        setLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleSaveSettings = async (updatedSettings: AgentSettings) => {
    setSaving(true)
    try {
      await saveSettings(updatedSettings)
      setSettings(updatedSettings)
      setStatusText('Settings saved successfully.')
    } catch (error) {
      console.error('Failed to save settings:', error)
      setStatusText('Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="px-4 md:px-8 py-8 max-w-4xl mx-auto">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-1">Configure the AI voice assistant and integrations</p>
        </div>

        {/* Settings Form */}
        {statusText && (
          <div className="mb-4 rounded border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            {statusText}
          </div>
        )}
        {loading ? (
          <div className="rounded border border-border bg-card p-8">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-12 rounded bg-muted/20 animate-pulse" />
              ))}
            </div>
          </div>
        ) : settings ? (
          <SettingsForm
            initialSettings={settings}
            onSave={handleSaveSettings}
            saving={saving}
          />
        ) : null}
      </main>
    </div>
  )
}
