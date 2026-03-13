import express from 'express'
import cors from 'cors'
import Redis from 'ioredis'
import { Pool } from 'pg'
import twilio from 'twilio'
import { z } from 'zod'
import { env } from './config.js'
import {
  addMessage,
  bootstrapConversation,
  createCallRecord,
  getAnalytics,
  getCustomerProfileByConversationId,
  getCustomerProfileById,
  getCustomerProfiles,
  getConversationById,
  getConversations,
  getSettings,
  markCallEnded,
  markCallStarted,
  revealNextPropertyUpdate,
  saveSettings,
  syncConversationOutcome,
} from './data/store.js'
import { generateContextualReply, generateMessage } from './services/ai.js'
import { textToSpeech } from './services/voice.js'

const app = express()
const redisClient = env.REDIS_URL ? new Redis(env.REDIS_URL) : null
const pgPool = env.DATABASE_URL ? new Pool({ connectionString: env.DATABASE_URL }) : null
const conversationMemory = new Map()

app.use(cors({ origin: env.CORS_ORIGIN }))
app.use(express.json({ limit: '2mb' }))

const rateState = new Map()
app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'OPTIONS') {
    return next()
  }

  const key = req.ip || 'global'
  const now = Date.now()
  const windowStart = now - env.RATE_LIMIT_WINDOW_MS
  const routeKey = `${key}:${req.method}:${req.path}`
  const baseLimit = env.RATE_LIMIT_MAX_REQUESTS
  const routeLimit = req.path.startsWith('/api/chat') ? baseLimit * 5 : baseLimit * 3

  const requests = (rateState.get(routeKey) || []).filter((timestamp) => timestamp > windowStart)
  requests.push(now)
  rateState.set(routeKey, requests)

  if (requests.length > routeLimit) {
    res.setHeader('Retry-After', '2')
    return res.status(429).json({ error: 'Rate limit exceeded' })
  }

  return next()
})

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'riverwood-backend',
    nodeEnv: env.NODE_ENV,
    startedAt: new Date().toISOString(),
    integrations: {
      openai: Boolean(env.OPENAI_API_KEY),
      gemini: Boolean(env.GEMINI_API_KEY),
      elevenlabs: Boolean(env.ELEVENLABS_API_KEY),
      twilio: Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN),
      redis: Boolean(redisClient),
      postgres: Boolean(pgPool),
    },
  })
})

app.get('/health/dependencies', async (_req, res) => {
  const results = {
    redis: 'not-configured',
    postgres: 'not-configured',
  }

  try {
    if (redisClient) {
      await redisClient.ping()
      results.redis = 'ok'
    }
  } catch (_error) {
    results.redis = 'error'
  }

  try {
    if (pgPool) {
      await pgPool.query('select 1')
      results.postgres = 'ok'
    }
  } catch (_error) {
    results.postgres = 'error'
  }

  const ok = Object.values(results).every((status) => status === 'ok' || status === 'not-configured')
  res.status(ok ? 200 : 503).json({ ok, results })
})

app.get('/api/conversations', async (_req, res) => {
  const rows = await getConversations()
  res.json(rows)
})

app.get('/api/conversations/:id', async (req, res) => {
  const result = await getConversationById(req.params.id)
  if (!result) {
    return res.status(404).json({ error: 'Conversation not found' })
  }
  return res.json(result)
})

app.get('/api/customers', async (_req, res) => {
  const profiles = await getCustomerProfiles()
  return res.json(profiles)
})

app.get('/api/customers/:id', async (req, res) => {
  const profile = await getCustomerProfileById(req.params.id)
  if (!profile) {
    return res.status(404).json({ error: 'Customer not found' })
  }
  return res.json(profile)
})

const bootstrapConversationSchema = z.object({
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  villaId: z.string().optional(),
})

app.post('/api/conversations/bootstrap', async (req, res) => {
  try {
    const payload = bootstrapConversationSchema.parse(req.body || {})
    const conversation = await bootstrapConversation(payload)
    return res.status(201).json(conversation)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: error.message || 'Failed to bootstrap conversation' })
  }
})

const generateSchema = z.object({
  customerName: z.string().min(1),
  villaId: z.string().min(1),
  stage: z.string().min(1),
  conversationId: z.string().optional(),
})

app.post('/api/messages/generate', async (req, res) => {
  try {
    const payload = generateSchema.parse(req.body)
    const existing = payload.conversationId ? await getConversationById(payload.conversationId) : null
    const content = await generateMessage({
      ...payload,
      history: existing?.messages || [],
    })

    if (payload.conversationId) {
      await addMessage(payload.conversationId, { sender: 'AI', content })
    }

    return res.json({ content })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }

    return res.status(500).json({ error: error.message || 'Failed to generate message' })
  }
})

const sendMessageSchema = z.object({
  conversationId: z.string().min(1),
  content: z.string().min(1),
})

app.post('/api/messages/send', async (req, res) => {
  try {
    const payload = sendMessageSchema.parse(req.body)
    const thread = await getConversationById(payload.conversationId)
    if (!thread) {
      return res.status(404).json({ error: 'Conversation not found' })
    }

    const saved = await addMessage(payload.conversationId, {
      sender: 'AI',
      content: payload.content,
    })

    return res.status(201).json(saved)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: error.message || 'Failed to send message' })
  }
})

const chatSchema = z.object({
  conversationId: z.string().min(1),
  message: z.string().min(1),
  language: z.enum(['English', 'Hindi']).default('English'),
  customerName: z.string().default('Customer'),
  villaId: z.string().default('VILLA-2024-156'),
  stage: z.string().default('Structural'),
})

app.post('/api/chat', async (req, res) => {
  try {
    const payload = chatSchema.parse(req.body)
    const existing = await getConversationById(payload.conversationId)
    let customerProfile = await getCustomerProfileByConversationId(payload.conversationId)
    const baseHistory = existing?.messages || []
    const history = conversationMemory.get(payload.conversationId) || baseHistory
    let surfacedUpdate = null

    if (/update|progress|latest|construction|status|property update|project update/i.test(payload.message)) {
      const revealed = await revealNextPropertyUpdate(customerProfile.id)
      customerProfile = revealed.profile
      surfacedUpdate = revealed.update
    }

    const nextHistory = [
      ...history,
      {
        sender: 'Customer',
        content: payload.message,
        timestamp: new Date().toISOString(),
      },
    ]

    const reply = await generateContextualReply({
      message: payload.message,
      history: nextHistory,
      language: payload.language,
      customerName: payload.customerName,
      villaId: payload.villaId,
      stage: payload.stage,
      customerProfile,
      surfacedUpdate,
    })

    const finalHistory = [
      ...nextHistory,
      {
        sender: 'AI',
        content: reply,
        timestamp: new Date().toISOString(),
      },
    ]

    conversationMemory.set(payload.conversationId, finalHistory)
    await Promise.all([
      addMessage(payload.conversationId, { sender: 'Customer', content: payload.message }),
      addMessage(payload.conversationId, { sender: 'AI', content: reply }),
    ])
    const syncedProfile = await syncConversationOutcome(payload.conversationId)

    return res.json({ reply, customerProfile: syncedProfile })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: error.message || 'Failed to process chat' })
  }
})

app.get('/api/settings', async (_req, res) => {
  const settings = await getSettings()
  res.json(settings)
})

app.put('/api/settings', async (req, res) => {
  const settingsSchema = z.object({
    agentName: z.string(),
    greetingMessage: z.string(),
    language: z.enum(['English', 'Hindi']),
    voice: z.string(),
    elevenLabsKey: z.string(),
    voiceModel: z.string(),
    llmModel: z.string(),
    temperature: z.number(),
    maxTokens: z.number(),
    twilioNumber: z.string(),
    callRetryAttempts: z.number(),
    callTimeout: z.number(),
    openaiKey: z.string(),
    twilioSID: z.string(),
    twilioAuthToken: z.string(),
  })

  try {
    const parsed = settingsSchema.parse(req.body)
    const updated = await saveSettings(parsed)
    return res.json(updated)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: 'Failed to save settings' })
  }
})

app.get('/api/analytics', async (_req, res) => {
  try {
    const analytics = await getAnalytics()
    return res.json(analytics)
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to fetch analytics' })
  }
})

app.post('/api/calls/start', async (req, res) => {
  const schema = z.object({
    to: z.string().optional(),
    conversationId: z.string().optional(),
  })
  try {
    const payload = schema.parse(req.body)
    const destination = payload.to || payload.conversationId || 'unknown'
    const settings = await getSettings()
    const runtimeTwilioSid = settings.twilioSID || env.TWILIO_ACCOUNT_SID
    const runtimeTwilioToken = settings.twilioAuthToken || env.TWILIO_AUTH_TOKEN
    const runtimeTwilioNumber = settings.twilioNumber || env.TWILIO_PHONE_NUMBER
    const twilioClient =
      runtimeTwilioSid && runtimeTwilioToken ? twilio(runtimeTwilioSid, runtimeTwilioToken) : null

    if (payload.conversationId) {
      void markCallStarted(payload.conversationId)
    }

    if (twilioClient && payload.to && runtimeTwilioNumber) {
      const maxAttempts = Math.max(1, Number(settings.callRetryAttempts || 1))
      const createTwilioCall = async (attempt = 1) => {
        try {
          return await twilioClient.calls.create({
            to: payload.to,
            from: runtimeTwilioNumber,
            url: `${env.TWILIO_WEBHOOK_BASE_URL}/api/twilio/voice`,
          })
        } catch (error) {
          if (attempt >= maxAttempts) {
            throw error
          }
          return createTwilioCall(attempt + 1)
        }
      }

      createTwilioCall()
        .then((call) => res.status(201).json({ sid: call.sid, to: call.to, status: call.status }))
        .catch((error) => res.status(500).json({ error: error.message || 'Twilio call failed' }))
      return
    }

    const call = createCallRecord(destination)
    return res.status(201).json(call)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: 'Failed to start call' })
  }
})

app.post('/api/twilio/voice', async (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse()
  const settings = await getSettings()
  const customerName = req.body?.customerName || 'Riverwood Customer'
  const villaId = req.body?.villaId || 'RWE-S7-PLOT-011'
  const stage = req.body?.stage || 'Final Inspection'

  let message =
    (settings.greetingMessage || 'Hello {customerName}, you are connected with Riverwood support.')
      .replaceAll('{customerName}', customerName)
      .replaceAll('{villaId}', villaId)
      .replaceAll('{stage}', stage)

  try {
    message = await generateMessage({ customerName, villaId, stage })
  } catch (_error) {
    // keep fallback greeting
  }

  twiml.say({ voice: 'Polly.Joanna' }, message)
  twiml.pause({ length: 1 })
  twiml.say({ voice: 'Polly.Joanna' }, 'Please share your preferred site visit slot. Once it is confirmed, you may kindly disconnect the call.')
  res.type('text/xml')
  res.send(twiml.toString())
})

app.post('/api/calls/end', async (req, res) => {
  const schema = z.object({
    conversationId: z.string().min(1),
    durationSeconds: z.number().optional(),
  })

  try {
    const payload = schema.parse(req.body || {})
    await markCallEnded(payload.conversationId, payload.durationSeconds || 0)
    const profile = await syncConversationOutcome(payload.conversationId)
    return res.status(200).json({ ok: true, customerProfile: profile })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: error.message || 'Failed to end call' })
  }
})

app.post('/api/tts', async (req, res) => {
  const schema = z.object({
    text: z.string().min(1),
    voiceId: z.string().optional(),
    modelId: z.string().optional(),
  })

  try {
    const payload = schema.parse(req.body)
    const audio = await textToSpeech(payload)
    res.setHeader('Content-Type', 'audio/mpeg')
    return res.send(audio)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid payload', details: error.issues })
    }
    return res.status(500).json({ error: error.message || 'Failed to synthesize audio' })
  }
})

app.listen(env.PORT, () => {
  console.log(`Riverwood backend listening on http://localhost:${env.PORT}`)
})
