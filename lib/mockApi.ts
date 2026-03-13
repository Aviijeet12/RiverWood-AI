export interface Conversation {
  id: string
  customerId: string
  customerName: string
  villaId: string
  lastMessage: string
  callStatus: 'Completed' | 'Pending' | 'Missed'
  timestamp: Date
  callDurationSeconds?: number
}

export interface Message {
  id: number
  sender: 'AI' | 'Customer'
  content: string
  timestamp: Date
}

export interface AnalyticsData {
  totalCalls: number
  successfulConversations: number
  siteVisitsScheduled: number
  pendingFollowups: number
  avgCallDuration: string
  satisfactionScore: number
  callsPerDay: Array<{ day: string; calls: number }>
  successRate: Array<{ stage: string; rate: number }>
  activityTimeline: Array<{ time: string; calls: number }>
}

export interface UpcomingSchedule {
  id: string
  title: string
  date: string
  time: string
  status: string
}

export interface PropertyInformation {
  propertyId: string
  projectName: string
  location: string
  plotSize: string
  facing: string
  paymentStatus: string
  possessionTarget: string
  completionStatus?: string
}

export interface PropertyUpdate {
  id: string
  title: string
  detail: string
  date: string
  status: string
}

export interface CustomerProfile {
  id: string
  customerName: string
  currentStage: string
  upcomingSchedules: UpcomingSchedule[]
  propertyInformation: PropertyInformation
  propertyUpdates: PropertyUpdate[]
  lastConversationSummary?: string
}

export interface AgentSettings {
  agentName: string
  greetingMessage: string
  language: 'English' | 'Hindi'
  voice: string
  elevenLabsKey: string
  voiceModel: string
  llmModel: string
  temperature: number
  maxTokens: number
  twilioNumber: string
  callRetryAttempts: number
  callTimeout: number
  openaiKey: string
  twilioSID: string
  twilioAuthToken: string
}

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000'
const STORAGE_KEYS = {
  conversations: 'riverwood.local.conversations',
  messages: 'riverwood.local.messages',
  settings: 'riverwood.local.settings',
  customerProfile: 'riverwood.local.customerProfile',
}

const defaultSettings: AgentSettings = {
  agentName: 'Ananya from Riverwood',
  greetingMessage:
    'Hi {customerName}, this is Ananya from Riverwood. I wanted to personally share the latest update on your plot at {villaId}. Is this still a good time for a quick update?',
  language: 'English',
  voice: 'Female - Friendly',
  elevenLabsKey: '',
  voiceModel: 'eleven_turbo_v2_5',
  llmModel: 'Gemini 2.0 Flash Lite',
  temperature: 0.7,
  maxTokens: 240,
  twilioNumber: '+1-234-567-8900',
  callRetryAttempts: 3,
  callTimeout: 300,
  openaiKey: '',
  twilioSID: '',
  twilioAuthToken: '',
}

const defaultCustomerProfile: CustomerProfile = {
  id: '1',
  customerName: 'Sanyam',
  currentStage: 'Site Preparation',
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
}

const PROPERTY_UPDATE_CATALOG: PropertyUpdate[] = [
  { id: 'upd-01', title: 'Site clearing finished', detail: 'The team has completed surface clearing, boundary marking, and the initial level check for your plot.', date: '', status: 'Completed' },
  { id: 'upd-02', title: 'Excavation completed', detail: 'Excavation work for the utility and base preparation areas has been completed and inspected.', date: '', status: 'Completed' },
  { id: 'upd-03', title: 'Foundation compaction verified', detail: 'Soil compaction and base stabilization have been verified by the quality team.', date: '', status: 'Completed' },
  { id: 'upd-04', title: 'Drainage trenching completed', detail: 'The drainage trenching around your block has been completed and aligned with the township plan.', date: '', status: 'Completed' },
  { id: 'upd-05', title: 'Boundary wall alignment checked', detail: 'Boundary wall alignment and finishing checks were completed without major corrections.', date: '', status: 'Completed' },
  { id: 'upd-06', title: 'Utility conduit routing finished', detail: 'The conduit routing for water, power, and communication lines has been finished for your stretch.', date: '', status: 'Completed' },
  { id: 'upd-07', title: 'Street lighting ducting installed', detail: 'Ducting for street lighting near your property line has been installed and sealed.', date: '', status: 'Completed' },
  { id: 'upd-08', title: 'Internal paving layer completed', detail: 'The internal paving layer close to your plot has been laid and is now curing properly.', date: '', status: 'Completed' },
  { id: 'upd-09', title: 'Kerb stone and edge finishing done', detail: 'Kerb stone placement and edge finishing in your lane are now complete.', date: '', status: 'Completed' },
  { id: 'upd-10', title: 'Street lighting and drainage verification in progress', detail: 'The site team is running the last round of street lighting and drainage verification near your block.', date: '', status: 'Completed' },
  { id: 'upd-11', title: 'Boundary and paving checks complete', detail: 'Final paving and boundary quality checks have been signed off by the inspection team.', date: '', status: 'Completed' },
  { id: 'upd-12', title: 'Handover pack preparation started', detail: 'Your handover checklist, visit notes, and customer packet are now being prepared by the team.', date: '', status: 'Completed' },
]

const STAGE_BY_INDEX = [
  'Site Preparation',
  'Foundation',
  'Foundation',
  'Structural Completion',
  'Structural Completion',
  'MEP Installation',
  'MEP Installation',
  'Finishing',
  'Finishing',
  'Final Inspection',
  'Final Inspection',
  'Handover',
]

function getRequestTimeoutMs(path: string, method: string) {
  if (path === '/api/chat') return 2500
  if (path === '/api/tts') return 2800
  if (method === 'GET') return 2200
  return 3200
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method || 'GET'
  const maxAttempts = path === '/api/chat' || path === '/api/tts' ? 1 : method === 'GET' ? 3 : 2
  let lastError: unknown = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), getRequestTimeoutMs(path, method))

    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers || {}),
        },
      })

      if (!response.ok) {
        const message = await response.text()
        if (response.status === 429 && attempt < maxAttempts) {
          const waitMs = 700 * attempt
          await new Promise((resolve) => setTimeout(resolve, waitMs))
          continue
        }
        throw new Error(message || `Request failed: ${response.status}`)
      }

      if (response.status === 204) {
        return undefined as T
      }

      return response.json() as Promise<T>
    } catch (error) {
      lastError = error
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
      }
    } finally {
      clearTimeout(timeout)
    }
  }

  throw lastError instanceof Error ? lastError : new Error('API request failed')
}

function parseConversation(conversation: Omit<Conversation, 'timestamp'> & { timestamp: string }): Conversation {
  return {
    ...conversation,
    timestamp: new Date(conversation.timestamp),
  }
}

function parseMessage(message: Omit<Message, 'timestamp'> & { timestamp: string }): Message {
  return {
    ...message,
    timestamp: new Date(message.timestamp),
  }
}

function canUseStorage() {
  return typeof window !== 'undefined' && !!window.localStorage
}

function readStorage<T>(key: string, fallback: T): T {
  if (!canUseStorage()) {
    return fallback
  }

  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeStorage<T>(key: string, value: T) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(key, JSON.stringify(value))
}

function getLocalSettings(): AgentSettings {
  return {
    ...defaultSettings,
    ...readStorage<Partial<AgentSettings>>(STORAGE_KEYS.settings, {}),
  }
}

function getLocalCustomerProfile(): CustomerProfile {
  return {
    ...defaultCustomerProfile,
    ...readStorage<CustomerProfile>(STORAGE_KEYS.customerProfile, defaultCustomerProfile),
  }
}

function setLocalCustomerProfile(profile: CustomerProfile) {
  writeStorage(STORAGE_KEYS.customerProfile, profile)
}

function revealNextLocalUpdate() {
  const profile = getLocalCustomerProfile()
  const nextIndex = profile.propertyUpdates.length

  if (nextIndex >= PROPERTY_UPDATE_CATALOG.length) {
    profile.currentStage = 'Completed'
    profile.propertyInformation.completionStatus = 'Completed'
    setLocalCustomerProfile(profile)
    return { profile, update: null, completed: true }
  }

  const source = PROPERTY_UPDATE_CATALOG[nextIndex]
  const update = {
    ...source,
    date: new Date().toISOString().slice(0, 10),
  }
  profile.propertyUpdates = [update, ...profile.propertyUpdates]
  profile.currentStage = STAGE_BY_INDEX[nextIndex] || 'Completed'
  profile.propertyInformation.completionStatus = nextIndex === PROPERTY_UPDATE_CATALOG.length - 1 ? 'Completed' : 'In Progress'
  if (nextIndex === PROPERTY_UPDATE_CATALOG.length - 1) {
    profile.currentStage = 'Completed'
  }
  setLocalCustomerProfile(profile)
  return { profile, update, completed: profile.currentStage === 'Completed' }
}

function getLocalConversationRows(): Array<Omit<Conversation, 'timestamp'> & { timestamp: string }> {
  return readStorage(STORAGE_KEYS.conversations, [])
}

function setLocalConversationRows(rows: Array<Omit<Conversation, 'timestamp'> & { timestamp: string }>) {
  writeStorage(STORAGE_KEYS.conversations, rows)
}

function getLocalMessagesMap(): Record<string, Array<Omit<Message, 'timestamp'> & { timestamp: string }>> {
  return readStorage(STORAGE_KEYS.messages, {})
}

function setLocalMessagesMap(rows: Record<string, Array<Omit<Message, 'timestamp'> & { timestamp: string }>>) {
  writeStorage(STORAGE_KEYS.messages, rows)
}

function formatDuration(totalSeconds = 0) {
  const seconds = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(seconds / 60)
  const remain = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`
}

function localChatReply(input: {
  message: string
  language: 'English' | 'Hindi'
  customerName: string
  villaId: string
  stage: string
  history?: Array<{ sender: string; content: string }>
}) {
  const msg = input.message.toLowerCase()
  const profile = getLocalCustomerProfile()
  const latestUpdate = profile.propertyUpdates[0]
  const nextVisitSlot = profile.upcomingSchedules[0]
  const recentHistory = input.history || []
  const recentContext = recentHistory
    .slice(-6)
    .map((entry) => entry.content.toLowerCase())
    .join(' \n ')
  const recentAiContext = recentHistory
    .filter((entry) => entry.sender === 'AI')
    .slice(-4)
    .map((entry) => entry.content.toLowerCase())
    .join(' \n ')
  const hasVisitIntent =
    /visit|site|schedule|slot|tomorrow|today|sunday|monday|tuesday|wednesday|thursday|friday|saturday|kal|aaj|site visit/.test(
      msg
    )
  const hasAffirmativeIntent =
    /^(yes|yeah|yep|sure|okay|ok|please do|do it|yes please|haan|han|ji|bilkul|kar do|thik hai)\b/.test(msg) ||
    /\b(yes please do it|please arrange|please schedule)\b/.test(msg)
  const hasSpecificTimeOrDate =
    /\b\d{1,2}(st|nd|rd|th)?\b|\b\d{1,2}[:.]\d{2}\b|\b(am|pm)\b|\bjan|feb|mar|march|apr|april|may|jun|june|jul|july|aug|sep|sept|oct|nov|dec\b/.test(
      msg
    ) || /\b\d{1,2}\s*(baje|pm|am)\b/.test(msg)
  const hasRecentSchedulingContext =
    /share your preferred date|share a day and time|arrange it with the site team|date and time|schedule/i.test(
      recentContext
    )
  const askedForVisitScheduling =
    /arrange a site visit|share a day and time|preferred date and time|preferred site visit slot|site visit this week/i.test(
      recentAiContext
    )
  const isSchedulingConfirmation = hasSpecificTimeOrDate && (hasVisitIntent || hasRecentSchedulingContext)
  const slot = input.message.trim().replace(/\s+/g, ' ')
  const asksForUpdate = /update|progress|latest|construction|status|property update|project update/i.test(msg)
  const respondedToGreeting = /good time for a quick update|two minutes for a quick update|quick update\?/i.test(recentAiContext)
  const asksAboutPossession = /possession|handover|completion date|when will it be complete/i.test(msg)
  const asksAboutDocuments = /document|paperwork|agreement|registry/i.test(msg)
  const asksAboutPayment = /payment|emi|budget|cost|price/i.test(msg)

  if (respondedToGreeting && hasAffirmativeIntent) {
    return latestUpdate
      ? `Perfect, ${input.customerName}. Let me quickly walk you through it. ${latestUpdate.title} has been completed, and the team is now moving smoothly through the ${profile.currentStage} stage. If you like, I can also line up a visit, a photo update, or the next milestone for you.`
      : `Perfect, ${input.customerName}. Let me walk you through the latest progress. Your property is currently moving through the ${profile.currentStage} stage, and I can share the next milestone with you right away.`
  }

  if (asksForUpdate) {
    const revealed = revealNextLocalUpdate()
    const nextProfile = revealed.profile
    if (input.language === 'Hindi') {
      return revealed.completed
        ? `Sanyam ji, bahut achchi khabar hai. Aapki property ab complete ho chuki hai. Aakhri milestone tha ${revealed.update?.title}. Agar aap chahein to main handover visit arrange kar sakti hoon.`
        : `Sanyam ji, fresh update yeh hai: ${revealed.update?.title}. ${revealed.update?.detail} Ab property ${nextProfile.currentStage} stage mein move kar rahi hai.`
    }

    return revealed.completed
      ? `Sanyam, I have a lovely final update for you. Your property is now complete. The last milestone was ${revealed.update?.title}. If you would like, I can help arrange your handover visit next.`
      : `Sanyam, here is the latest real-time update: ${revealed.update?.title}. ${revealed.update?.detail} We are now moving through the ${nextProfile.currentStage} stage.`
  }

  if (input.language === 'Hindi') {
    if (askedForVisitScheduling && hasAffirmativeIntent && !hasSpecificTimeOrDate) {
      return `Bilkul ${input.customerName}, main aapka site visit arrange kar deti hoon. Kripya apni preferred date aur time bata dijiye, main team ke saath slot confirm karwa dungi.`
    }
    if (/\bnext week|agle hafte|next\b/.test(msg)) {
      return `Bilkul ${input.customerName}, agle hafte ka plan theek rahega. Mere paas ${nextVisitSlot?.date || '2026-03-22'} ko ${nextVisitSlot?.time || '04:00 PM'} ka ek soft slot hai. Kya main ise tentative hold kar doon ya aap kisi aur day ko prefer karenge?`
    }
    if (/^(no|not now|nahi|nhi)\b/.test(msg)) {
      return `Theek hai ${input.customerName}, koi pressure nahi. ${latestUpdate ? `${latestUpdate.title} abhi latest progress hai aur team schedule ke mutabik chal rahi hai.` : 'Site progress stable hai.'} Agar aap chahein to main photo update ya callback arrange kar sakti hoon.`
    }
    if (/callback|call me later|call later/i.test(msg)) {
      return `Ji ${input.customerName}, maine site workers ko update kar diya hai. Woh aapko shortly call karenge. Kya filhaal aur kisi cheez mein madad kar sakti hoon?`
    }
    if (asksAboutPossession) {
      return `Ji ${input.customerName}, abhi projected possession timeline ${profile.propertyInformation.possessionTarget} ke aas paas hai. Final milestones complete hote hi main aapko handover update zaroor share karungi.`
    }
    if (asksAboutDocuments) {
      return `Bilkul ${input.customerName}, documentation support note kar liya hai. Team agreement, registry aur handover paperwork ke status ke saath aapko shortly update degi.`
    }
    if (asksAboutPayment) {
      return `Ji ${input.customerName}, payment side par current status ${profile.propertyInformation.paymentStatus} hai. Main sales team ko bhi note kar deti hoon taaki woh aapko shortly call kar saken.`
    }
    if (isSchedulingConfirmation) {
      return `Bilkul ${input.customerName}, maine aapka site visit ${slot} ke liye note kar liya hai. Main site team ke saath is slot ko coordinate karke aapko confirmation share karwa dungi. Aapke samay ke liye dhanyavaad, kripya ab samman ke saath call cut kar dijiye.`
    }
    if (hasVisitIntent) {
      return `Bilkul ${input.customerName}, aapka site visit request note kar liya gaya hai. Aapke project ${input.villaId} mein ${input.stage} ka kaam achchi progress par hai. Kripya apni preferred date aur time bata dijiye, main team ke saath schedule karwa dungi.`
    }
    return `Namaste ${input.customerName}, aapke project ${input.villaId} mein ${input.stage} stage ka kaam smoothly chal raha hai. Team quality checks ke saath timeline maintain kar rahi hai. Kya aap is hafte site visit prefer karenge?`
  }

  if (askedForVisitScheduling && hasAffirmativeIntent && !hasSpecificTimeOrDate) {
    return `Absolutely ${input.customerName}, I can arrange that for you. Please share your preferred day and time, and I will coordinate the slot with the site team.`
  }
  if (/\bnext week|agle hafte|next\b/.test(msg)) {
    return `That sounds good, ${input.customerName}. I already have a soft visit window on ${nextVisitSlot?.date || '2026-03-22'} at ${nextVisitSlot?.time || '04:00 PM'}. Would you like me to tentatively hold that, or would another evening next week feel easier for you?`
  }
  if (/^(no|not now|nope|nah)\b/.test(msg)) {
    return `No problem, ${input.customerName}. ${latestUpdate ? `${latestUpdate.title} is the latest update on your property, and the team is still on track.` : 'The team is still progressing smoothly on your property.'} If visiting is not convenient right now, I can arrange a photo update or call you back after the next milestone is confirmed.`
  }
  if (/callback|call me later|call later/i.test(msg)) {
    return `Of course, ${input.customerName}. I have updated the site workers and support team, and they will call you shortly. Any more help I can do for now?`
  }
  if (asksAboutPossession) {
    return `Right now, ${input.customerName}, the expected possession timeline is around ${profile.propertyInformation.possessionTarget}. I will keep you updated as we move closer to the handover stage.`
  }
  if (asksAboutDocuments) {
    return `Absolutely, ${input.customerName}. I have noted that you need documentation support, and the Riverwood team can help you shortly with agreement, registry, and handover paperwork updates.`
  }
  if (asksAboutPayment) {
    return `Sure, ${input.customerName}. Your current payment status is ${profile.propertyInformation.paymentStatus}. I can also have the sales team call you shortly with the exact payment details if you would like.`
  }

  if (isSchedulingConfirmation) {
    return `Certainly ${input.customerName}, I have noted your site visit for ${slot}. I will coordinate this with the site team and share the confirmation shortly. Thank you for your time today, and you may please cut the call now.`
  }
  if (hasVisitIntent) {
    return `Absolutely ${input.customerName}, I have noted that you would like to visit the site. Your project ${input.villaId} is progressing well in the ${input.stage} stage. Please share a day and time that suits you, and I will arrange it with the site team.`
  }
  return `Hi ${input.customerName}, your plot at ${profile.propertyInformation.propertyId} is currently in ${profile.currentStage}. ${latestUpdate ? `${latestUpdate.title} is the latest milestone we have logged.` : 'I can share the latest build milestone whenever you are ready.'} Would you prefer a site visit, a photo update, or the next construction update?`
}

function localGeneratedUpdate(customerName: string, villaId: string, stage: string, conversationId?: string) {
  const messagesMap = getLocalMessagesMap()
  const lastCustomer = conversationId
    ? [...(messagesMap[conversationId] || [])].reverse().find((entry) => entry.sender === 'Customer')?.content
    : ''

  if (lastCustomer) {
    return `Hi ${customerName}, regarding your recent request "${lastCustomer}", your property ${villaId} is currently in ${stage}. I can share the next build milestone or help line up a visit whenever you would like.`
  }

  return `Hi ${customerName}, your property ${villaId} is progressing well in ${stage}. I can share the next construction milestone or help you plan a visit whenever you are ready.`
}

async function localFetchConversations(): Promise<Conversation[]> {
  const rows = getLocalConversationRows()
  if (rows.length === 0) {
    const seeded = await localBootstrapConversation({
      customerId: '1',
      customerName: 'Sanyam',
      villaId: defaultCustomerProfile.propertyInformation.propertyId,
    })
    return [seeded]
  }

  return rows.map(parseConversation).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
}

async function localBootstrapConversation(input?: { customerId?: string; customerName?: string; villaId?: string }): Promise<Conversation> {
  const rows = getLocalConversationRows()
  const existing = rows.find((row) => row.customerId === '1')
  if (existing) {
    return parseConversation(existing)
  }

  const id = 'conv-sanyam-1'
  const conversation = {
    id,
    customerId: '1',
    customerName: input?.customerName || 'Sanyam',
    villaId: input?.villaId || 'RWE-S7-PLOT-011',
    lastMessage: 'Conversation ready',
    callStatus: 'Pending' as const,
    timestamp: new Date().toISOString(),
    callDurationSeconds: 0,
  }
  rows.unshift(conversation)
  setLocalConversationRows(rows)
  const messagesMap = getLocalMessagesMap()
  messagesMap[id] = messagesMap[id] || []
  setLocalMessagesMap(messagesMap)
  return parseConversation(conversation)
}

async function localFetchConversationById(conversationId: string): Promise<{ conversation: Conversation; messages: Message[] }> {
  const rows = getLocalConversationRows()
  const messagesMap = getLocalMessagesMap()
  const found = rows.find((row) => row.id === conversationId)

  if (!found) {
    return {
      conversation: {
        id: conversationId,
        customerId: '1',
        customerName: 'Sanyam',
        villaId: 'RWE-S7-PLOT-011',
        lastMessage: 'No recent messages',
        callStatus: 'Pending',
        timestamp: new Date(),
        callDurationSeconds: 0,
      },
      messages: [],
    }
  }

  return {
    conversation: parseConversation(found),
    messages: (messagesMap[conversationId] || []).map(parseMessage),
  }
}

async function localSendPreparedMessage(conversationId: string, content: string) {
  const rows = getLocalConversationRows()
  const messagesMap = getLocalMessagesMap()
  const messageRows = messagesMap[conversationId] || []
  messageRows.push({
    id: messageRows.length + 1,
    sender: 'AI',
    content,
    timestamp: new Date().toISOString(),
  })
  messagesMap[conversationId] = messageRows
  setLocalMessagesMap(messagesMap)

  const index = rows.findIndex((row) => row.id === conversationId)
  if (index >= 0) {
    rows[index].lastMessage = content
    rows[index].timestamp = new Date().toISOString()
    setLocalConversationRows(rows)
  }
}

function syncLocalConversationOutcome(input: { conversationId: string }) {
  const profile = getLocalCustomerProfile()
  const messages = getLocalMessagesMap()[input.conversationId] || []
  const latestCustomer = [...messages].reverse().find((message) => message.sender === 'Customer')?.content?.toLowerCase() || ''

  if (/\bnext week|next\b/.test(latestCustomer) && !profile.upcomingSchedules.find((item) => item.title === 'Customer site visit window')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}`,
      title: 'Customer site visit window',
      date: '2026-03-22',
      time: '04:00 PM',
      status: 'Tentative',
    })
  }

  if (/photo/i.test(latestCustomer) && !profile.upcomingSchedules.find((item) => item.title === 'Photo update delivery')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-photo`,
      title: 'Photo update delivery',
      date: '2026-03-20',
      time: '01:00 PM',
      status: 'Requested',
    })
  }

  if (/callback/i.test(latestCustomer) && !profile.upcomingSchedules.find((item) => item.title === 'Callback preference')) {
    profile.upcomingSchedules.unshift({
      id: `sch-${Date.now()}-call`,
      title: 'Callback preference',
      date: '2026-03-24',
      time: '06:00 PM',
      status: 'Requested',
    })
  }

  setLocalCustomerProfile(profile)
}

async function localSendChatMessage(input: {
  conversationId: string
  message: string
  language: 'English' | 'Hindi'
  customerName: string
  villaId: string
  stage: string
}): Promise<string> {
  const rows = getLocalConversationRows()
  const messagesMap = getLocalMessagesMap()
  const messageRows = messagesMap[input.conversationId] || []
  messageRows.push({
    id: messageRows.length + 1,
    sender: 'Customer',
    content: input.message,
    timestamp: new Date().toISOString(),
  })

  const reply = localChatReply({
    ...input,
    history: messageRows.map((entry) => ({ sender: entry.sender, content: entry.content })),
  })

  messageRows.push({
    id: messageRows.length + 1,
    sender: 'AI',
    content: reply,
    timestamp: new Date().toISOString(),
  })

  messagesMap[input.conversationId] = messageRows
  setLocalMessagesMap(messagesMap)

  const index = rows.findIndex((row) => row.id === input.conversationId)
  if (index >= 0) {
    rows[index].lastMessage = reply
    rows[index].timestamp = new Date().toISOString()
    rows[index].callStatus = 'Pending'
    setLocalConversationRows(rows)
  }

  return reply
}

async function localFetchAnalytics(): Promise<AnalyticsData> {
  const conversations = await localFetchConversations()
  const totalCalls = conversations.length
  const successfulConversations = conversations.filter((row) => row.callStatus === 'Completed').length
  const siteVisitsScheduled = conversations.filter((row) => /visit|site/i.test(row.lastMessage || '')).length
  const pendingFollowups = conversations.filter((row) => row.callStatus === 'Pending').length
  const avgSeconds =
    totalCalls > 0
      ? conversations.reduce((sum, row) => sum + Number(row.callDurationSeconds || 0), 0) / totalCalls
      : 0

  return {
    totalCalls,
    successfulConversations,
    siteVisitsScheduled,
    pendingFollowups,
    avgCallDuration: formatDuration(avgSeconds),
    satisfactionScore: totalCalls ? 4.6 : 0,
    callsPerDay: [],
    successRate: [
      { stage: 'Overall', rate: totalCalls ? Math.round((successfulConversations / totalCalls) * 100) : 0 },
      { stage: 'Visit Intent', rate: totalCalls ? Math.round((siteVisitsScheduled / totalCalls) * 100) : 0 },
    ],
    activityTimeline: [],
  }
}

async function localStartCall(conversationId: string) {
  const rows = getLocalConversationRows()
  const index = rows.findIndex((row) => row.id === conversationId)
  if (index >= 0) {
    rows[index].callStatus = 'Pending'
    rows[index].timestamp = new Date().toISOString()
    setLocalConversationRows(rows)
  }
}

async function localEndCall(conversationId: string, durationSeconds = 0): Promise<CustomerProfile> {
  const rows = getLocalConversationRows()
  const index = rows.findIndex((row) => row.id === conversationId)
  if (index >= 0) {
    rows[index].callStatus = 'Completed'
    rows[index].timestamp = new Date().toISOString()
    rows[index].callDurationSeconds = durationSeconds
    setLocalConversationRows(rows)
  }

  syncLocalConversationOutcome({ conversationId })
  return getLocalCustomerProfile()
}

async function localSaveSettings(settings: AgentSettings) {
  writeStorage(STORAGE_KEYS.settings, settings)
}

export async function fetchConversations(): Promise<Conversation[]> {
  try {
    const data = await apiFetch<Array<Omit<Conversation, 'timestamp'> & { timestamp: string }>>('/api/conversations')
    return data.map(parseConversation)
  } catch (_error) {
    return localFetchConversations()
  }
}

export async function bootstrapConversation(input?: { customerId?: string; customerName?: string; villaId?: string }): Promise<Conversation> {
  try {
    const data = await apiFetch<Omit<Conversation, 'timestamp'> & { timestamp: string }>(
      '/api/conversations/bootstrap',
      {
        method: 'POST',
        body: JSON.stringify(input || {}),
      }
    )

    return parseConversation(data)
  } catch (_error) {
    return localBootstrapConversation(input)
  }
}

export async function fetchConversationById(
  conversationId: string
): Promise<{ conversation: Conversation; messages: Message[] }> {
  try {
    const data = await apiFetch<{
      conversation: Omit<Conversation, 'timestamp'> & { timestamp: string }
      messages: Array<Omit<Message, 'timestamp'> & { timestamp: string }>
    }>(`/api/conversations/${conversationId}`)

    return {
      conversation: parseConversation(data.conversation),
      messages: data.messages.map(parseMessage),
    }
  } catch (_error) {
    return localFetchConversationById(conversationId)
  }
}

export async function generateAIMessage(
  customerName: string,
  villaId: string,
  stage: string,
  conversationId?: string
): Promise<string> {
  try {
    const data = await apiFetch<{ content: string }>('/api/messages/generate', {
      method: 'POST',
      body: JSON.stringify({ customerName, villaId, stage, conversationId }),
    })

    return data.content
  } catch (_error) {
    return localGeneratedUpdate(customerName, villaId, stage, conversationId)
  }
}

export async function fetchCustomerProfile(customerId: string): Promise<CustomerProfile> {
  try {
    return await apiFetch<CustomerProfile>(`/api/customers/${customerId}`)
  } catch (_error) {
    return getLocalCustomerProfile()
  }
}

export async function fetchAnalytics(): Promise<AnalyticsData> {
  try {
    return await apiFetch<AnalyticsData>('/api/analytics')
  } catch (_error) {
    return localFetchAnalytics()
  }
}

export async function startCall(conversationId: string): Promise<void> {
  try {
    await apiFetch('/api/calls/start', {
      method: 'POST',
      body: JSON.stringify({ conversationId }),
    })
  } catch (_error) {
    await localStartCall(conversationId)
  }
}

export async function endCall(_conversationId: string): Promise<CustomerProfile | null> {
  try {
    const data = await apiFetch<{ ok: boolean; customerProfile?: CustomerProfile }>('/api/calls/end', {
      method: 'POST',
      body: JSON.stringify({ conversationId: _conversationId }),
    })
    return data.customerProfile || null
  } catch (_error) {
    return localEndCall(_conversationId, 0)
  }
}

export async function endCallWithDuration(conversationId: string, durationSeconds: number): Promise<CustomerProfile | null> {
  try {
    const data = await apiFetch<{ ok: boolean; customerProfile?: CustomerProfile }>('/api/calls/end', {
      method: 'POST',
      body: JSON.stringify({ conversationId, durationSeconds }),
    })
    return data.customerProfile || null
  } catch (_error) {
    return localEndCall(conversationId, durationSeconds)
  }
}

export async function fetchSettings(): Promise<AgentSettings> {
  try {
    return await apiFetch<AgentSettings>('/api/settings')
  } catch (_error) {
    return getLocalSettings()
  }
}

export async function saveSettings(settings: AgentSettings): Promise<void> {
  try {
    await apiFetch<AgentSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    })
  } catch (_error) {
    await localSaveSettings(settings)
  }
}

export async function sendChatMessage(input: {
  conversationId: string
  message: string
  language: 'English' | 'Hindi'
  customerName: string
  villaId: string
  stage: string
}): Promise<{ reply: string; customerProfile?: CustomerProfile | null }> {
  try {
    const data = await apiFetch<{ reply: string; customerProfile?: CustomerProfile | null }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(input),
    })

    return data
  } catch (_error) {
    const reply = await localSendChatMessage(input)
    return { reply, customerProfile: getLocalCustomerProfile() }
  }
}

export async function sendPreparedMessage(
  conversationId: string,
  content: string,
  customerName?: string,
  villaId?: string
): Promise<void> {
  try {
    await apiFetch('/api/messages/send', {
      method: 'POST',
      body: JSON.stringify({ conversationId, content }),
    })
  } catch (_error) {
    if (!conversationId && (customerName || villaId)) {
      const fallbackConversation = await bootstrapConversation({
        customerName,
        villaId,
      })
      await localSendPreparedMessage(fallbackConversation.id, content)
      return
    }
    await localSendPreparedMessage(conversationId, content)
  }
}

export async function synthesizeSpeech(
  text: string,
  options?: { voiceId?: string; modelId?: string }
): Promise<Blob | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 1200)

  try {
    const response = await fetch(`${API_BASE_URL}/api/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text, ...options }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const message = await response.text()
      if (message.includes('ELEVENLABS_TEMPORARILY_BLOCKED')) {
        return null
      }
      throw new Error(message || `TTS failed: ${response.status}`)
    }

    return response.blob()
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return null
    }
    return null
  } finally {
    clearTimeout(timeout)
  }
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 1500)
    const response = await fetch(`${API_BASE_URL}/health`, {
      cache: 'no-store',
      signal: controller.signal,
    })
    clearTimeout(timeout)
    return response.ok
  } catch {
    return false
  }
}
