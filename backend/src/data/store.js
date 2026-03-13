import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { env } from '../config.js'

const pool = env.DATABASE_URL
  ? new Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: 1200,
      idleTimeoutMillis: 5000,
      max: 5,
    })
  : null

let initialized = false
let dbDisabledUntil = 0
const DB_COOLDOWN_MS = 5 * 60 * 1000
const DEFAULT_CUSTOMER_ID = '1'
const DEFAULT_CONVERSATION_ID = 'conv-sanyam-1'

const PROPERTY_UPDATE_CATALOG = [
  { id: 'upd-01', stage: 'Site Preparation', title: 'Site clearing finished', detail: 'The team has completed surface clearing, boundary marking, and the initial level check for your plot.' },
  { id: 'upd-02', stage: 'Foundation', title: 'Excavation completed', detail: 'Excavation work for the utility and base preparation areas has been completed and inspected.' },
  { id: 'upd-03', stage: 'Foundation', title: 'Foundation compaction verified', detail: 'Soil compaction and base stabilization have been verified by the quality team.' },
  { id: 'upd-04', stage: 'Structural Completion', title: 'Drainage trenching completed', detail: 'The drainage trenching around your block has been completed and aligned with the township plan.' },
  { id: 'upd-05', stage: 'Structural Completion', title: 'Boundary wall alignment checked', detail: 'Boundary wall alignment and finishing checks were completed without major corrections.' },
  { id: 'upd-06', stage: 'MEP Installation', title: 'Utility conduit routing finished', detail: 'The conduit routing for water, power, and communication lines has been finished for your stretch.' },
  { id: 'upd-07', stage: 'MEP Installation', title: 'Street lighting ducting installed', detail: 'Ducting for street lighting near your property line has been installed and sealed.' },
  { id: 'upd-08', stage: 'Finishing', title: 'Internal paving layer completed', detail: 'The internal paving layer close to your plot has been laid and is now curing properly.' },
  { id: 'upd-09', stage: 'Finishing', title: 'Kerb stone and edge finishing done', detail: 'Kerb stone placement and edge finishing in your lane are now complete.' },
  { id: 'upd-10', stage: 'Final Inspection', title: 'Street lighting and drainage verification in progress', detail: 'The site team is running the last round of street lighting and drainage verification near your block.' },
  { id: 'upd-11', stage: 'Final Inspection', title: 'Boundary and paving checks complete', detail: 'Final paving and boundary quality checks have been signed off by the inspection team.' },
  { id: 'upd-12', stage: 'Handover', title: 'Handover pack preparation started', detail: 'Your handover checklist, visit notes, and customer packet are now being prepared by the team.' },
]

const memorySettings = {
  agentName: 'Ananya from Riverwood',
  greetingMessage:
    'Hi {customerName}, this is Ananya from Riverwood. I wanted to personally share the latest update on your plot at {villaId}. Is this still a good time for a quick update?',
  language: 'English',
  voice: 'Female - Friendly',
  elevenLabsKey: '',
  voiceModel: 'eleven_turbo_v2_5',
  llmModel: 'Gemini 2.0 Flash Lite',
  temperature: 0.5,
  maxTokens: 220,
  twilioNumber: '+1-234-567-8900',
  callRetryAttempts: 2,
  callTimeout: 240,
  openaiKey: '',
  twilioSID: '',
  twilioAuthToken: '',
}

const defaultCustomerProfile = {
  id: DEFAULT_CUSTOMER_ID,
  customerName: 'Sanyam',
  currentStage: PROPERTY_UPDATE_CATALOG[0].stage,
  upcomingSchedules: [
    {
      id: 'sch-1',
      title: 'Welcome call follow-up',
      date: '2026-03-16',
      time: '06:30 PM',
      status: 'Planned',
    },
  ],
  propertyInformation: {
    propertyId: 'RWE-S7-PLOT-011',
    projectName: 'Riverwood Estate',
    location: 'Sector 7, Kharkhauda',
    plotSize: '180 sq. yd.',
    facing: 'North-East',
    paymentStatus: '91% received',
    possessionTarget: 'April 2026',
    completionStatus: 'In Progress',
  },
  propertyUpdates: [],
  updateCursor: 0,
  updateCatalog: PROPERTY_UPDATE_CATALOG,
}

const memoryConversations = []
const memoryMessages = {}
const memoryCustomerProfiles = {}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value))
}

function ensureCustomerSeed() {
  if (!memoryCustomerProfiles[DEFAULT_CUSTOMER_ID]) {
    memoryCustomerProfiles[DEFAULT_CUSTOMER_ID] = deepClone(defaultCustomerProfile)
  }
}

function ensureConversationSeed() {
  ensureCustomerSeed()
  if (!memoryConversations.find((row) => row.id === DEFAULT_CONVERSATION_ID)) {
    memoryConversations.unshift({
      id: DEFAULT_CONVERSATION_ID,
      customerId: DEFAULT_CUSTOMER_ID,
      customerName: 'Sanyam',
      villaId: defaultCustomerProfile.propertyInformation.propertyId,
      lastMessage: 'Conversation ready',
      callStatus: 'Pending',
      timestamp: new Date().toISOString(),
      callDurationSeconds: 0,
    })
  }

  if (!memoryMessages[DEFAULT_CONVERSATION_ID]) {
    memoryMessages[DEFAULT_CONVERSATION_ID] = []
  }
}

ensureConversationSeed()

function formatSeconds(totalSeconds = 0) {
  const seconds = Math.max(0, Math.round(totalSeconds))
  const minutesPart = Math.floor(seconds / 60)
  const hoursPart = Math.floor(minutesPart / 60)
  const remainingMinutes = minutesPart % 60
  const remainingSeconds = seconds % 60

  if (hoursPart > 0) {
    return `${hoursPart}:${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }

  return `${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

function getMemoryProfile(id = DEFAULT_CUSTOMER_ID) {
  ensureCustomerSeed()
  return memoryCustomerProfiles[String(id)] || memoryCustomerProfiles[DEFAULT_CUSTOMER_ID]
}

function mapConversation(row) {
  return {
    id: String(row.id),
    customerId: String(row.customer_id || row.customerId || row.id),
    customerName: row.customer_name || row.customerName || `Customer ${row.customer_id || row.customerId || row.id}`,
    villaId: row.villa_id || row.villaId || `VILLA-UNKNOWN-${row.id}`,
    lastMessage: row.last_message || row.lastMessage || 'No recent messages',
    callStatus: row.call_status || row.callStatus || 'Pending',
    timestamp: new Date(row.timestamp || Date.now()).toISOString(),
    callDurationSeconds: Number(row.call_duration_seconds || row.callDurationSeconds || 0),
  }
}

function mapCustomerProfile(row) {
  return {
    id: String(row.id),
    customerName: row.customer_name || row.customerName,
    currentStage: row.current_stage || row.currentStage,
    upcomingSchedules: row.upcoming_schedules || row.upcomingSchedules || [],
    propertyInformation: row.property_information || row.propertyInformation || {},
    propertyUpdates: row.property_updates || row.propertyUpdates || [],
    updateCursor: Number(row.update_cursor || row.updateCursor || 0),
    updateCatalog: row.update_catalog || row.updateCatalog || PROPERTY_UPDATE_CATALOG,
  }
}

async function ensureDb() {
  if (!pool || initialized || Date.now() < dbDisabledUntil) {
    return
  }

  try {
    await pool.query(`
      create table if not exists customer_profiles (
        id text primary key,
        customer_name text not null,
        current_stage text not null,
        upcoming_schedules jsonb not null default '[]'::jsonb,
        property_information jsonb not null default '{}'::jsonb,
        property_updates jsonb not null default '[]'::jsonb,
        update_cursor integer not null default 0,
        update_catalog jsonb not null default '[]'::jsonb
      );

      create table if not exists conversations (
        id text primary key,
        customer_id text not null,
        customer_name text not null,
        villa_id text not null,
        last_message text not null,
        call_status text not null,
        timestamp timestamptz not null default now(),
        call_duration_seconds integer default 0,
        started_at timestamptz
      );

      create table if not exists messages (
        id bigserial primary key,
        conversation_id text not null references conversations(id) on delete cascade,
        sender text not null,
        content text not null,
        timestamp timestamptz not null default now()
      );

      create table if not exists agent_settings (
        id text primary key,
        payload jsonb not null,
        updated_at timestamptz not null default now()
      );
    `)

    const seedProfile = getMemoryProfile(DEFAULT_CUSTOMER_ID)
    await pool.query(
      `insert into customer_profiles (id, customer_name, current_stage, upcoming_schedules, property_information, property_updates, update_cursor, update_catalog)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8::jsonb)
       on conflict (id) do nothing`,
      [
        seedProfile.id,
        seedProfile.customerName,
        seedProfile.currentStage,
        JSON.stringify(seedProfile.upcomingSchedules),
        JSON.stringify(seedProfile.propertyInformation),
        JSON.stringify(seedProfile.propertyUpdates),
        seedProfile.updateCursor,
        JSON.stringify(seedProfile.updateCatalog),
      ]
    )

    await pool.query(
      `insert into conversations (id, customer_id, customer_name, villa_id, last_message, call_status, timestamp, call_duration_seconds)
       values ($1, $2, $3, $4, $5, $6, now(), 0)
       on conflict (id) do nothing`,
      [DEFAULT_CONVERSATION_ID, DEFAULT_CUSTOMER_ID, 'Sanyam', defaultCustomerProfile.propertyInformation.propertyId, 'Conversation ready', 'Pending']
    )

    await pool.query(
      `insert into agent_settings (id, payload)
       values ('default', $1::jsonb)
       on conflict (id) do nothing`,
      [JSON.stringify(memorySettings)]
    )

    initialized = true
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
    initialized = false
    throw _error
  }
}

function normalizeProfile(profile) {
  const safeProfile = deepClone(profile)
  safeProfile.updateCatalog = safeProfile.updateCatalog || PROPERTY_UPDATE_CATALOG
  safeProfile.updateCursor = Number(safeProfile.updateCursor || 0)
  safeProfile.propertyUpdates = safeProfile.propertyUpdates || []
  safeProfile.upcomingSchedules = safeProfile.upcomingSchedules || []
  safeProfile.propertyInformation = safeProfile.propertyInformation || {}
  if (!safeProfile.propertyInformation.completionStatus) {
    safeProfile.propertyInformation.completionStatus = safeProfile.updateCursor >= safeProfile.updateCatalog.length ? 'Completed' : 'In Progress'
  }
  return safeProfile
}

async function persistProfile(profile) {
  const normalized = normalizeProfile(profile)
  memoryCustomerProfiles[normalized.id] = deepClone(normalized)

  if (!pool || Date.now() < dbDisabledUntil) {
    return normalized
  }

  try {
    await ensureDb()
    await pool.query(
      `insert into customer_profiles (id, customer_name, current_stage, upcoming_schedules, property_information, property_updates, update_cursor, update_catalog)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8::jsonb)
       on conflict (id) do update set
         customer_name = excluded.customer_name,
         current_stage = excluded.current_stage,
         upcoming_schedules = excluded.upcoming_schedules,
         property_information = excluded.property_information,
         property_updates = excluded.property_updates,
         update_cursor = excluded.update_cursor,
         update_catalog = excluded.update_catalog`,
      [
        normalized.id,
        normalized.customerName,
        normalized.currentStage,
        JSON.stringify(normalized.upcomingSchedules),
        JSON.stringify(normalized.propertyInformation),
        JSON.stringify(normalized.propertyUpdates),
        normalized.updateCursor,
        JSON.stringify(normalized.updateCatalog),
      ]
    )
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
  }

  return normalized
}

function findConversation(id) {
  ensureConversationSeed()
  return memoryConversations.find((row) => row.id === String(id)) || null
}

function updateConversationSnapshot(conversationId, content, overrides = {}) {
  const index = memoryConversations.findIndex((row) => row.id === String(conversationId))
  if (index >= 0) {
    memoryConversations[index] = {
      ...memoryConversations[index],
      lastMessage: content,
      timestamp: new Date().toISOString(),
      ...overrides,
    }
  }
}

function appendMemoryMessage(conversationId, message) {
  if (!memoryMessages[conversationId]) {
    memoryMessages[conversationId] = []
  }

  const payload = {
    id: memoryMessages[conversationId].length + 1,
    ...message,
    timestamp: new Date().toISOString(),
  }

  memoryMessages[conversationId].push(payload)
  updateConversationSnapshot(conversationId, message.content)
  return payload
}

function isUpdateRequest(text = '') {
  return /update|progress|latest|construction|status|work|property update|project update|kya update|latest update/i.test(text)
}

function extractRequestedSchedule(text = '') {
  const message = text.toLowerCase()
  if (/\bnext week|agle hafte|next\b/.test(message)) {
    return {
      id: `sch-${Date.now()}`,
      title: 'Customer site visit window',
      date: '2026-03-22',
      time: '04:00 PM',
      status: 'Tentative',
    }
  }

  const noVisit = /^(no|not now|nope|nah|nahi|nhi)\b/.test(message)
  if (noVisit) {
    return {
      id: `sch-${Date.now()}`,
      title: 'Callback preference',
      date: '2026-03-24',
      time: '06:00 PM',
      status: 'Callback suggested',
    }
  }

  return null
}

export async function getCustomerProfiles() {
  ensureCustomerSeed()

  if (!pool || Date.now() < dbDisabledUntil) {
    return Object.values(memoryCustomerProfiles).map(normalizeProfile)
  }

  try {
    await ensureDb()
    const result = await pool.query('select * from customer_profiles order by id asc')
    return result.rows.length > 0 ? result.rows.map(mapCustomerProfile).map(normalizeProfile) : Object.values(memoryCustomerProfiles).map(normalizeProfile)
  } catch (_error) {
    return Object.values(memoryCustomerProfiles).map(normalizeProfile)
  }
}

export async function getCustomerProfileById(id) {
  ensureCustomerSeed()

  if (!pool || Date.now() < dbDisabledUntil) {
    return normalizeProfile(getMemoryProfile(id))
  }

  try {
    await ensureDb()
    const result = await pool.query('select * from customer_profiles where id = $1', [String(id)])
    if (result.rowCount > 0) {
      return normalizeProfile(mapCustomerProfile(result.rows[0]))
    }
  } catch (_error) {
    // fall through
  }

  return normalizeProfile(getMemoryProfile(id))
}

export async function getCustomerProfileByConversationId(conversationId) {
  const thread = await getConversationById(conversationId)
  const customerId = thread?.conversation?.customerId || DEFAULT_CUSTOMER_ID
  return getCustomerProfileById(customerId)
}

export async function revealNextPropertyUpdate(customerId = DEFAULT_CUSTOMER_ID) {
  const profile = normalizeProfile(await getCustomerProfileById(customerId))
  const catalog = profile.updateCatalog || PROPERTY_UPDATE_CATALOG

  if (profile.updateCursor >= catalog.length) {
    profile.currentStage = 'Completed'
    profile.propertyInformation.completionStatus = 'Completed'
    await persistProfile(profile)
    return { profile, update: null, completed: true }
  }

  const nextUpdate = catalog[profile.updateCursor]
  const revealedUpdate = {
    id: nextUpdate.id,
    title: nextUpdate.title,
    detail: nextUpdate.detail,
    date: new Date().toISOString().slice(0, 10),
    status: profile.updateCursor === catalog.length - 1 ? 'Completed' : 'Completed',
  }

  profile.propertyUpdates.unshift(revealedUpdate)
  profile.updateCursor += 1
  profile.currentStage = nextUpdate.stage
  profile.propertyInformation.completionStatus =
    profile.updateCursor >= catalog.length ? 'Completed' : profile.updateCursor >= catalog.length - 1 ? 'Nearly Complete' : 'In Progress'

  if (profile.updateCursor >= catalog.length) {
    profile.currentStage = 'Completed'
  }

  const persisted = await persistProfile(profile)
  return { profile: persisted, update: revealedUpdate, completed: persisted.currentStage === 'Completed' }
}

export async function syncConversationOutcome(conversationId) {
  const thread = await getConversationById(conversationId)
  if (!thread) {
    return null
  }

  const profile = normalizeProfile(await getCustomerProfileByConversationId(conversationId))
  const customerMessages = (thread.messages || []).filter((message) => message.sender === 'Customer')
  const aiMessages = (thread.messages || []).filter((message) => message.sender === 'AI')
  const latestCustomer = customerMessages[customerMessages.length - 1]?.content || ''
  const combinedCustomerText = customerMessages.map((message) => message.content).join('\n')

  if (customerMessages.some((message) => isUpdateRequest(message.content)) && profile.propertyUpdates.length === 0) {
    await revealNextPropertyUpdate(profile.id)
  }

  const suggestedSchedule = extractRequestedSchedule(latestCustomer)
  if (suggestedSchedule && !profile.upcomingSchedules.find((item) => item.title === suggestedSchedule.title && item.date === suggestedSchedule.date)) {
    profile.upcomingSchedules.unshift(suggestedSchedule)
  }

  if (/photo update/i.test(combinedCustomerText) && !profile.upcomingSchedules.find((item) => item.title === 'Photo update delivery')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-photo`,
      title: 'Photo update delivery',
      date: '2026-03-20',
      time: '01:00 PM',
      status: 'Requested',
    })
  }

  if (/callback/i.test(combinedCustomerText) && !profile.upcomingSchedules.find((item) => item.title === 'Callback preference')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-call`,
      title: 'Callback preference',
      date: '2026-03-24',
      time: '06:00 PM',
      status: 'Requested',
    })
  }

  if (/payment|emi|budget|cost/i.test(combinedCustomerText) && !profile.upcomingSchedules.find((item) => item.title === 'Sales callback')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-sales`,
      title: 'Sales callback',
      date: '2026-03-25',
      time: '12:30 PM',
      status: 'Requested',
    })
  }

  if (/document|paperwork|agreement|registry/i.test(combinedCustomerText) && !profile.upcomingSchedules.find((item) => item.title === 'Documentation support')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-docs`,
      title: 'Documentation support',
      date: '2026-03-21',
      time: '03:00 PM',
      status: 'Requested',
    })
  }

  if (/handover|possession/i.test(combinedCustomerText) && !profile.upcomingSchedules.find((item) => item.title === 'Handover briefing')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-handover`,
      title: 'Handover briefing',
      date: '2026-03-28',
      time: '11:00 AM',
      status: 'Requested',
    })
  }

  if (aiMessages.length > 0) {
    profile.lastConversationSummary = aiMessages[aiMessages.length - 1].content
  }

  return persistProfile(profile)
}

export async function getConversations() {
  ensureConversationSeed()

  if (!pool || Date.now() < dbDisabledUntil) {
    return [...memoryConversations].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }

  try {
    await ensureDb()
    const result = await pool.query('select * from conversations order by timestamp desc')
    const rows = result.rows.map(mapConversation)
    return rows.length > 0 ? rows : memoryConversations
  } catch (_error) {
    return memoryConversations
  }
}

export async function bootstrapConversation(input = {}) {
  ensureConversationSeed()
  const customerId = String(input.customerId || DEFAULT_CUSTOMER_ID)
  const profile = normalizeProfile(await getCustomerProfileById(customerId))
  const existingConversation = memoryConversations.find((row) => row.customerId === customerId)
  if (existingConversation) {
    return existingConversation
  }

  const conversation = {
    id: `conv-${customerId}-${Date.now()}`,
    customerId,
    customerName: input.customerName || profile.customerName,
    villaId: input.villaId || profile.propertyInformation.propertyId,
    lastMessage: 'Conversation ready',
    callStatus: 'Pending',
    timestamp: new Date().toISOString(),
    callDurationSeconds: 0,
  }

  memoryConversations.unshift(conversation)
  memoryMessages[conversation.id] = []

  if (!pool || Date.now() < dbDisabledUntil) {
    return conversation
  }

  try {
    await ensureDb()
    const inserted = await pool.query(
      `insert into conversations (id, customer_id, customer_name, villa_id, last_message, call_status, timestamp, call_duration_seconds)
       values ($1, $2, $3, $4, $5, $6, now(), 0)
       returning *`,
      [conversation.id, conversation.customerId, conversation.customerName, conversation.villaId, conversation.lastMessage, conversation.callStatus]
    )
    return mapConversation(inserted.rows[0])
  } catch (_error) {
    return conversation
  }
}

export async function getConversationById(id) {
  ensureConversationSeed()

  if (!pool || Date.now() < dbDisabledUntil) {
    const conversation = findConversation(id)
    return conversation ? { conversation, messages: memoryMessages[String(id)] || [] } : null
  }

  try {
    await ensureDb()
    const conversationResult = await pool.query('select * from conversations where id = $1', [String(id)])
    if (conversationResult.rowCount > 0) {
      const messageResult = await pool.query(
        'select id, sender, content, timestamp from messages where conversation_id = $1 order by id asc',
        [String(id)]
      )

      return {
        conversation: mapConversation(conversationResult.rows[0]),
        messages: messageResult.rows.map((row) => ({
          id: Number(row.id),
          sender: row.sender,
          content: row.content,
          timestamp: new Date(row.timestamp).toISOString(),
        })),
      }
    }
  } catch (_error) {
    // fall through
  }

  const conversation = findConversation(id)
  return conversation ? { conversation, messages: memoryMessages[String(id)] || [] } : null
}

export async function addMessage(conversationId, message) {
  ensureConversationSeed()
  const payload = appendMemoryMessage(conversationId, message)

  if (!pool || Date.now() < dbDisabledUntil) {
    return payload
  }

  try {
    await ensureDb()
    const inserted = await pool.query(
      `insert into messages (conversation_id, sender, content)
       values ($1, $2, $3)
       returning id, sender, content, timestamp`,
      [String(conversationId), message.sender, message.content]
    )

    await pool.query(
      `update conversations
       set last_message = $2, timestamp = now(), call_status = case when $3 = 'Customer' then 'Pending' else call_status end
       where id = $1`,
      [String(conversationId), message.content, message.sender]
    )

    const row = inserted.rows[0]
    return {
      id: Number(row.id),
      sender: row.sender,
      content: row.content,
      timestamp: new Date(row.timestamp).toISOString(),
    }
  } catch (_error) {
    return payload
  }
}

export async function markCallStarted(conversationId) {
  const now = new Date().toISOString()
  updateConversationSnapshot(conversationId, findConversation(conversationId)?.lastMessage || 'Conversation ready', {
    callStatus: 'Pending',
    startedAt: now,
    timestamp: now,
  })

  if (!pool || Date.now() < dbDisabledUntil) {
    return
  }

  try {
    await ensureDb()
    await pool.query(
      `update conversations
       set started_at = now(), timestamp = now(), call_status = 'Pending'
       where id = $1`,
      [String(conversationId)]
    )
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
  }
}

export async function markCallEnded(conversationId, durationSeconds = 0) {
  const now = new Date().toISOString()
  updateConversationSnapshot(conversationId, findConversation(conversationId)?.lastMessage || 'Conversation ended', {
    callStatus: 'Completed',
    timestamp: now,
    callDurationSeconds: durationSeconds,
  })

  if (!pool || Date.now() < dbDisabledUntil) {
    return
  }

  try {
    await ensureDb()
    await pool.query(
      `update conversations
       set call_status = 'Completed', timestamp = now(), call_duration_seconds = $2
       where id = $1`,
      [String(conversationId), Math.max(0, Math.round(durationSeconds))]
    )
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
  }
}

export async function getSettings() {
  if (!pool || Date.now() < dbDisabledUntil) {
    return { ...memorySettings }
  }

  try {
    await ensureDb()
    const result = await pool.query('select payload from agent_settings where id = $1', ['default'])
    if (result.rowCount === 0) {
      return { ...memorySettings }
    }
    return {
      ...memorySettings,
      ...result.rows[0].payload,
    }
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
    return { ...memorySettings }
  }
}

export async function saveSettings(next) {
  if (!pool || Date.now() < dbDisabledUntil) {
    Object.assign(memorySettings, next)
    return { ...memorySettings }
  }

  const payload = {
    ...memorySettings,
    ...next,
  }

  try {
    await ensureDb()
    await pool.query(
      `insert into agent_settings (id, payload, updated_at)
       values ('default', $1::jsonb, now())
       on conflict (id) do update set payload = excluded.payload, updated_at = now()`,
      [JSON.stringify(payload)]
    )
    return payload
  } catch (_error) {
    dbDisabledUntil = Date.now() + DB_COOLDOWN_MS
    Object.assign(memorySettings, payload)
    return { ...memorySettings }
  }
}

export async function getAnalytics() {
  const conversations = await getConversations()
  const totalCalls = conversations.length
  const successfulConversations = conversations.filter((row) => row.callStatus === 'Completed').length
  const siteVisitsScheduled = conversations.filter((row) => /visit|walkthrough|site/i.test(row.lastMessage || '')).length
  const pendingFollowups = conversations.filter((row) => row.callStatus === 'Pending').length
  const totalDurationSeconds = conversations.reduce((sum, row) => sum + Number(row.callDurationSeconds || 0), 0)
  const averageDurationSeconds = totalCalls ? totalDurationSeconds / totalCalls : 0

  const callsPerDayMap = new Map()
  for (const row of conversations) {
    const day = new Date(row.timestamp).toLocaleDateString('en-US', { weekday: 'short' })
    callsPerDayMap.set(day, (callsPerDayMap.get(day) || 0) + 1)
  }

  return {
    totalCalls,
    successfulConversations,
    siteVisitsScheduled,
    pendingFollowups,
    avgCallDuration: formatSeconds(averageDurationSeconds),
    satisfactionScore: totalCalls ? 4.8 : 0,
    callsPerDay: Array.from(callsPerDayMap.entries()).map(([day, calls]) => ({ day, calls })),
    successRate: [
      { stage: 'Overall', rate: totalCalls ? Math.round((successfulConversations / totalCalls) * 100) : 0 },
      { stage: 'Visit Intent', rate: totalCalls ? Math.round((siteVisitsScheduled / totalCalls) * 100) : 0 },
    ],
    activityTimeline: [
      { time: '9 AM', calls: Math.max(1, Math.floor(totalCalls * 0.2 || 0)) },
      { time: '12 PM', calls: Math.max(1, Math.floor(totalCalls * 0.3 || 0)) },
      { time: '3 PM', calls: Math.max(1, Math.floor(totalCalls * 0.25 || 0)) },
      { time: '6 PM', calls: Math.max(1, Math.floor(totalCalls * 0.15 || 0)) },
    ],
  }
}

export function createCallRecord(to) {
  return {
    sid: randomUUID(),
    to,
    status: 'queued',
    createdAt: new Date().toISOString(),
  }
}
