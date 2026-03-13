import { env } from '../config.js'
import { getSettings } from '../data/store.js'

let elevenLabsBlockedUntil = 0
const audioCache = new Map()
const AUDIO_CACHE_TTL_MS = 30 * 60 * 1000

const VOICE_BY_LABEL = {
  'Female - Human': 'EXAVITQu4vr4xnSDxMaL',
  'Female - Professional': '21m00Tcm4TlvDq8ikWAM',
  'Female - Friendly': 'EXAVITQu4vr4xnSDxMaL',
  'Male - Professional': 'pNInz6obpgDQGcFmaJgB',
  'Male - Friendly': 'ErXwobaYiN019PkySvjV',
}

function normalizeVoiceModel(modelId) {
  const requested = String(modelId || '').trim()
  if (!requested) {
    return 'eleven_turbo_v2_5'
  }

  if (requested === 'eleven_multilingual_v2' || requested === 'eleven_v3') {
    return 'eleven_turbo_v2_5'
  }

  return requested
}

export async function textToSpeech({ text, voiceId, modelId }) {
  if (Date.now() < elevenLabsBlockedUntil) {
    throw new Error('ELEVENLABS_TEMPORARILY_BLOCKED')
  }

  const settings = await getSettings()
  const apiKey = settings.elevenLabsKey || env.ELEVENLABS_API_KEY

  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured')
  }

  const selectedVoice =
    voiceId ||
    env.ELEVENLABS_VOICE_ID ||
    VOICE_BY_LABEL[settings.voice] ||
    VOICE_BY_LABEL['Female - Human']
  if (!selectedVoice) {
    throw new Error('ELEVENLABS_TEMPORARILY_BLOCKED')
  }

  const selectedModel = normalizeVoiceModel(modelId || settings.voiceModel)

  const cacheKey = `${selectedVoice}:${selectedModel}:${text}`
  const cached = audioCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.buffer
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${selectedVoice}?optimize_streaming_latency=4`,
    {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: selectedModel,
      voice_settings: {
        stability: 0.42,
        similarity_boost: 0.82,
        style: 0.2,
        use_speaker_boost: true,
      },
    }),
  }
  )

  if (!response.ok) {
    const errorText = await response.text()
    if (
      errorText.includes('detected_unusual_activity') ||
      errorText.includes('paid_plan_required') ||
      errorText.includes('payment_required') ||
      errorText.includes('Free users cannot use library voices')
    ) {
      elevenLabsBlockedUntil = Date.now() + 60 * 60 * 1000
      throw new Error('ELEVENLABS_TEMPORARILY_BLOCKED')
    }
    throw new Error(`ElevenLabs failed: ${errorText}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  audioCache.set(cacheKey, {
    buffer,
    expiresAt: Date.now() + AUDIO_CACHE_TTL_MS,
  })
  return buffer
}
