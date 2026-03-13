import { GoogleGenerativeAI } from '@google/generative-ai'
import OpenAI from 'openai'
import { env } from '../config.js'
import { getSettings } from '../data/store.js'

const gemini = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null
const MODEL_TIMEOUT_MS = 1200
const MODEL_COOLDOWN_MS = 5 * 60 * 1000
const DETERMINISTIC_INTENT_WINDOW = 8
const RIVERWOOD_CONTEXT = [
  'Riverwood Projects LLP develops plotted townships under DDJAY.',
  'Its flagship project is Riverwood Estate in Sector 7 Kharkhauda near the upcoming IMT Kharkhauda industrial hub anchored by Maruti Suzuki.',
  'The brand philosophy is Building Foundations and creating long term relationships with customers.',
].join(' ')

const providerState = {
  openai: { disabledUntil: 0 },
  gemini: { disabledUntil: 0 },
}

function withTimeout(promise, timeoutMs, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeoutMs)
    }),
  ])
}

function isProviderEnabled(name) {
  return Date.now() >= providerState[name].disabledUntil
}

function disableProvider(name) {
  providerState[name].disabledUntil = Date.now() + MODEL_COOLDOWN_MS
}

function normalizeModel(llmModel) {
  const value = String(llmModel || '').toLowerCase()

  if (value.includes('gpt-4o')) {
    return 'gpt-4o'
  }

  if (value.includes('gpt-4')) {
    return 'gpt-4o-mini'
  }

  if (value.includes('gemini') || value.includes('claude')) {
    return 'gemini-2.0-flash-lite'
  }

  return 'gpt-4o-mini'
}

function buildOpeningPrompt({ customerName, villaId, stage, recentCustomerContext, settings }) {
  return [
    `You are ${settings.agentName || 'Riverwood support assistant'}, a warm, human sounding female assistant for Riverwood.`,
    RIVERWOOD_CONTEXT,
    'Write a short spoken opening greeting for a live voice call.',
    'Do not say you are an AI, automated, or robotic.',
    'Sound warm, genuine, extroverted, and conversational, like a friendly real person from customer support.',
    `Customer: ${customerName}`,
    `Villa ID: ${villaId}`,
    `Stage: ${stage}`,
    recentCustomerContext ? `Recent customer context: ${recentCustomerContext}` : 'No prior customer context is available.',
    'Mention one concrete progress detail and ask naturally about a site visit or support need.',
    'Keep it under 65 words.',
  ].join('\n')
}

function buildProfileContext(customerProfile) {
  if (!customerProfile) {
    return 'No customer profile is available.'
  }

  const updates = (customerProfile.propertyUpdates || [])
    .slice(0, 2)
    .map((item) => `${item.date}: ${item.title} - ${item.detail}`)
    .join(' ')
  const schedules = (customerProfile.upcomingSchedules || [])
    .slice(0, 2)
    .map((item) => `${item.title} on ${item.date} at ${item.time} (${item.status})`)
    .join(' ')
  const property = customerProfile.propertyInformation || {}

  return [
    `Customer ID: ${customerProfile.id}`,
    `Customer name: ${customerProfile.customerName}`,
    `Current stage: ${customerProfile.currentStage}`,
    `Property: ${property.propertyId || ''}, ${property.projectName || ''}, ${property.location || ''}, ${property.plotSize || ''}, payment status ${property.paymentStatus || ''}, possession target ${property.possessionTarget || ''}.`,
    updates ? `Recent updates: ${updates}` : '',
    schedules ? `Upcoming schedules: ${schedules}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

function buildChatPrompt({ language, customerName, villaId, stage, history, settings, customerProfile, surfacedUpdate }) {
  const languageInstruction =
    language === 'Hindi'
      ? 'Respond in Hindi with a warm, respectful, lively, natural conversational tone.'
      : 'Respond in English with a warm, respectful, lively, natural conversational tone.'

  const contextBlock = history
    .slice(-12)
    .map((entry) => `${entry.sender}: ${entry.content}`)
    .join('\n')

  return [
    `You are ${settings.agentName || 'Riverwood support assistant'} for Riverwood Projects LLP.`,
    RIVERWOOD_CONTEXT,
    languageInstruction,
    'Sound like a knowledgeable, friendly, slightly extroverted human female support executive, not a bot.',
    'Keep replies concise for voice calls, in 2 to 4 short sentences.',
    'Answer the exact question asked and keep language simple and spoken.',
    'Never restart the introduction after the conversation has already begun.',
    'Speak as if you already know the customer and their property details.',
    'Reference the latest real project update before asking for the next preference when relevant.',
    'If the customer declines one option, offer a softer alternative instead of repeating the same question.',
    'If the customer shares a date or time for a site visit, treat it as a scheduling confirmation.',
    'After the customer confirms a date or time, acknowledge it, say you will coordinate with the site team, and end politely.',
    'The final line of a completed scheduling exchange must respectfully ask the customer to cut or disconnect the call.',
    'If a fact is not available, be honest and offer a callback or confirmation from the team.',
    `Customer Name: ${customerName}`,
    `Villa ID: ${villaId}`,
    `Current Construction Stage: ${stage}`,
    'Customer profile:',
    buildProfileContext(customerProfile),
    surfacedUpdate ? `Fresh real-time update to use in this reply: ${surfacedUpdate.title} - ${surfacedUpdate.detail}` : '',
    'Conversation so far:',
    contextBlock || 'This is the start of the conversation.',
    `Customer just said: "${history[history.length - 1]?.content || ''}"`,
    'Your response:',
  ].join('\n')
}

function buildIntentAwareFallback(input) {
  const msg = input.message.toLowerCase()
  const recentContext = (input.history || [])
    .slice(-6)
    .map((entry) => String(entry.content || '').toLowerCase())
    .join(' \n ')
  const hasVisitIntent =
    /visit|site|schedule|slot|tomorrow|today|sunday|monday|tuesday|wednesday|thursday|friday|saturday|kal|aaj|site visit/.test(
      msg
    )
  const hasPricingIntent = /price|cost|payment|budget|loan|emi/.test(msg)
  const hasSpecificTimeOrDate =
    /\b\d{1,2}(st|nd|rd|th)?\b|\b\d{1,2}[:.]\d{2}\b|\b(am|pm)\b|\bjan|feb|mar|march|apr|april|may|jun|june|jul|july|aug|sep|sept|oct|nov|dec\b/.test(
      msg
    ) || /\b\d{1,2}\s*(baje|pm|am)\b/.test(msg)
  const hasRecentSchedulingContext =
    /share your preferred date|share a day and time|arrange it with the site team|date and time|schedule/i.test(
      recentContext
    )
  const isSchedulingConfirmation = hasSpecificTimeOrDate && (hasVisitIntent || hasRecentSchedulingContext)
  const requestedSlot = input.message.trim().replace(/\s+/g, ' ')
  const profile = input.customerProfile || {}
  const property = profile.propertyInformation || {}
  const latestUpdate = (profile.propertyUpdates || [])[0]
  const upcomingSchedule = (profile.upcomingSchedules || [])[0]
  const surfacedUpdate = input.surfacedUpdate
  const hasNegativeIntent = /^(no|not now|nope|nah|nahi|nhi)\b/.test(msg)
  const mentionsNextWeek = /\bnext week|agle hafte|next\b/.test(msg)
  const wantsPhotoUpdate = /photo|pictures|images|photos/i.test(msg)
  const wantsCallback = /callback|call me later|call later/i.test(msg)
  const asksForUpdate = /update|progress|latest|construction|status|project update|property update/i.test(msg)
  const asksAboutPossession = /possession|handover|completion date|when will it be complete/i.test(msg)
  const asksAboutDocuments = /document|paperwork|agreement|registry/i.test(msg)
  const asksAboutPayment = /payment|emi|budget|cost|price/i.test(msg)

  if (input.language === 'Hindi' && asksForUpdate && surfacedUpdate) {
    const isCompleted = profile.currentStage === 'Completed' || property.completionStatus === 'Completed'
    return isCompleted
      ? `Bahut achchi khabar hai ${input.customerName}, aapki property ab complete ho chuki hai. Aakhri update tha: ${surfacedUpdate.title}. ${surfacedUpdate.detail} Agar aap chahein to main ab handover visit arrange kar sakti hoon.`
      : `Bilkul ${input.customerName}, abhi ka fresh update yeh hai: ${surfacedUpdate.title}. ${surfacedUpdate.detail} Iske baad kaam ${profile.currentStage} stage mein move kar raha hai. Agar aap chahein to main aapke liye next visit ya photo update bhi arrange kar sakti hoon.`
  }

  if (asksForUpdate && surfacedUpdate) {
    const isCompleted = profile.currentStage === 'Completed' || property.completionStatus === 'Completed'
    return isCompleted
      ? `Sanyam, I have a lovely final update for you. Your property is now complete. The last milestone was ${surfacedUpdate.title.toLowerCase()}, and ${surfacedUpdate.detail.toLowerCase()} If you would like, I can help arrange your handover visit next.`
      : `Sanyam, here is the latest real-time update for your property: ${surfacedUpdate.title}. ${surfacedUpdate.detail} We are now moving through the ${profile.currentStage} stage, and I can also help line up a visit or photo update whenever you are ready.`
  }

  if (input.language === 'Hindi') {
    if (isSchedulingConfirmation) {
      return `Bilkul ${input.customerName}, maine aapka site visit ${requestedSlot} ke liye note kar liya hai. Main site team ke saath is slot ko coordinate karke aapko confirmation share karwa dungi. Aapke samay ke liye dhanyavaad, kripya ab samman ke saath call cut kar dijiye.`
    }

    if (mentionsNextWeek) {
      return `Bilkul ${input.customerName}, agle hafte ka option theek rahega. ${upcomingSchedule ? `${upcomingSchedule.date} ko ${upcomingSchedule.time} ka ek soft slot available hai.` : 'Main agle hafte ka evening slot hold karwa sakti hoon.'} Kya main isse tentative rakhoon ya aap apna preferred day batana chahenge?`
    }

    if (hasNegativeIntent) {
      return `Theek hai ${input.customerName}, koi baat nahi. ${latestUpdate ? `${latestUpdate.title} abhi latest progress hai, aur team ka kaam plan ke mutabik chal raha hai.` : `Aapki property ${property.propertyId || input.villaId} par progress stable hai.`} Agar aap chahein to main aapko sirf photo update bhejwa sakti hoon ya phir agle hafte callback schedule kar sakti hoon.`
    }

    if (wantsPhotoUpdate) {
      return `Bilkul ${input.customerName}, main aapke liye photo update arrange kar deti hoon. Latest site progress ${latestUpdate ? latestUpdate.title.toLowerCase() : 'schedule ke mutabik chal rahi hai'}, aur team images share karne ke liye note kar legi.`
    }

    if (wantsCallback) {
      return `Ji ${input.customerName}, maine site workers aur support team ko update kar diya hai. Woh aapko shortly call karenge. Filhaal kya main kisi aur cheez mein aapki madad kar sakti hoon?`
    }

    if (asksAboutPossession) {
      return `Ji ${input.customerName}, abhi projected possession timeline ${property.possessionTarget || 'planned schedule'} ke aas paas hai. Jaise hi final milestones complete honge, main aapko handover briefing ke saath update kar dungi.`
    }

    if (asksAboutDocuments) {
      return `Bilkul ${input.customerName}, documentation support ke liye main team ko note kar deti hoon. Agreement, registry, aur handover papers ke status ke saath aapko shortly update diya jayega.`
    }

    if (asksAboutPayment) {
      return `Ji ${input.customerName}, payment side par abhi status ${property.paymentStatus || 'on track'} hai. Main sales team ko bhi update kar deti hoon taaki woh aapko shortly call karke exact breakdown share kar saken.`
    }

    if (hasVisitIntent) {
      return `Bilkul ${input.customerName}, aapka site visit request note kar liya gaya hai. Aapke project ${input.villaId} mein ${input.stage} ka kaam achchi progress par hai. Kripya apni preferred date aur time bata dijiye, main team ke saath schedule karwa dungi.`
    }

    if (hasPricingIntent) {
      return `Ji ${input.customerName}, main pricing aur payment details ke liye sales team ko update kar deti hoon. Construction side par ${input.stage} progress stable hai. Kya aap chahenge ki hum aaj hi aapko callback schedule karein?`
    }

    return `Namaste ${input.customerName}, aapke project ${input.villaId} mein ${input.stage} stage ka kaam smoothly chal raha hai. Team quality checks ke saath timeline maintain kar rahi hai. Kya aap is hafte site visit prefer karenge?`
  }

  if (isSchedulingConfirmation) {
    return `Certainly ${input.customerName}, I have noted your site visit for ${requestedSlot}. I will coordinate this with the site team and share the confirmation shortly. Thank you for your time today, and you may please cut the call now.`
  }

  if (mentionsNextWeek) {
    return `That sounds good, ${input.customerName}. ${upcomingSchedule ? `I already have a soft slot on ${upcomingSchedule.date} at ${upcomingSchedule.time}.` : 'I can keep a soft evening slot for next week.'} Would you like me to tentatively hold that, or would another day next week suit you better?`
  }

  if (hasNegativeIntent) {
    return `No problem, ${input.customerName}. ${latestUpdate ? `${latestUpdate.title} is the latest progress update, and the team is still on track.` : `Your property ${property.propertyId || input.villaId} is progressing on schedule.`} If visiting is not convenient right now, I can arrange a photo update or call you back once the final inspection slot is locked.`
  }

  if (wantsPhotoUpdate) {
    return `Absolutely, ${input.customerName}. I will note a photo update for you. ${latestUpdate ? `${latestUpdate.title} is the latest milestone, and I can have the team share visuals from that area.` : `The team is still progressing smoothly on your property.`}`
  }

  if (wantsCallback) {
    return `Of course, ${input.customerName}. I have already updated the site workers and support team, and they will call you shortly. Is there anything else I can help you with for now?`
  }

  if (asksAboutPossession) {
    return `At the moment, ${input.customerName}, the expected possession timeline is around ${property.possessionTarget || 'the planned handover window'}. I will keep you posted as the final inspection and handover milestones move forward.`
  }

  if (asksAboutDocuments) {
    return `Absolutely, ${input.customerName}. I have noted that you need documentation support, and the Riverwood team can help with agreement, registry, and handover paperwork updates shortly.`
  }

  if (asksAboutPayment) {
    return `Sure, ${input.customerName}. Your current payment status shows ${property.paymentStatus || 'the account is on track'}. I can also have the sales team call you shortly with the exact payment breakdown if that helps.`
  }

  if (hasVisitIntent) {
    return `Absolutely ${input.customerName}, I have noted that you would like to visit the site. Your project ${input.villaId} is progressing well in the ${input.stage} stage. Please share a day and time that suits you, and I will arrange it with the site team.`
  }

  if (hasPricingIntent) {
    return `Thanks ${input.customerName}, I will route your pricing and payment query to our sales team right away. On construction, your ${input.villaId} unit is progressing steadily in ${input.stage}. Would you like a callback today?`
  }

  return `Hi ${input.customerName}, ${latestUpdate ? `${latestUpdate.title.toLowerCase()} is the latest update on your property, and the team is moving smoothly through ${input.stage}.` : `your property ${input.villaId} is progressing steadily through ${input.stage}.`} Would you prefer a site visit, a photo update, or a quick callback from the site team next?`
}

function detectDeterministicReply(input) {
  const msg = input.message.toLowerCase().trim()
  const recentHistory = (input.history || []).slice(-DETERMINISTIC_INTENT_WINDOW)
  const recentAiContext = recentHistory
    .filter((entry) => entry.sender === 'AI')
    .map((entry) => String(entry.content || '').toLowerCase())
    .join('\n')

  const askedForVisitScheduling =
    /arrange a site visit|arrange it with the site team|share a day and time|preferred date and time|preferred site visit slot|site visit this week/i.test(
      recentAiContext
    )
  const affirmativeIntent =
    /^(yes|yeah|yep|sure|okay|ok|please do|do it|yes please|haan|han|ji|bilkul|kar do|thik hai)\b/i.test(msg) ||
    /\b(yes please do it|please arrange|please schedule|site visit)\b/i.test(msg)
  const hasSpecificTimeOrDate =
    /\b\d{1,2}(st|nd|rd|th)?\b|\b\d{1,2}[:.]\d{2}\b|\b(am|pm)\b|\bjan|feb|mar|march|apr|april|may|jun|june|jul|july|aug|sep|sept|oct|nov|dec\b/.test(
      msg
    ) || /\b\d{1,2}\s*(baje|pm|am)\b/.test(msg)
  const respondedToGreeting =
    /good time for a quick update|two minutes for a quick update|quick update\?/i.test(recentAiContext)
  const latestUpdate = (input.customerProfile?.propertyUpdates || [])[0]

  if (askedForVisitScheduling && affirmativeIntent && !hasSpecificTimeOrDate) {
    if (input.language === 'Hindi') {
      return `Bilkul ${input.customerName}, main aapka site visit arrange kar deti hoon. Kripya apni preferred date aur time bata dijiye, main site team ke saath slot confirm karwa dungi.`
    }

    return `Absolutely ${input.customerName}, I can arrange that for you. Please share your preferred day and time, and I will coordinate the slot with the site team.`
  }

  if (askedForVisitScheduling && /\bnext week|agle hafte|next\b/i.test(msg)) {
    if (input.language === 'Hindi') {
      return `Bilkul ${input.customerName}, agle hafte ka plan theek hai. Kya aap evening visit prefer karenge ya Sunday ka slot zyada convenient rahega?`
    }

    return `That works, ${input.customerName}. Would you prefer an evening visit next week, or would Sunday be more comfortable for you?`
  }

  if (askedForVisitScheduling && /^(no|not now|nope|nah|nahi|nhi)\b/i.test(msg)) {
    if (input.language === 'Hindi') {
      return `Theek hai ${input.customerName}, main visit ko abhi hold par rakh deti hoon. Agar aap chahein to main aapko photo update bhejwa sakti hoon ya final inspection ke baad callback arrange kar sakti hoon.`
    }

    return `Of course, ${input.customerName}. I will leave the visit unscheduled for now. If you prefer, I can send you a photo update or call you back once the final inspection window is fully locked.`
  }

  if (respondedToGreeting && affirmativeIntent) {
    if (input.language === 'Hindi') {
      return latestUpdate
        ? `Perfect ${input.customerName}, main aapko short mein latest progress batati hoon. ${latestUpdate.title} ho chuka hai, aur team ab ${input.customerProfile?.currentStage || input.stage} stage par smoothly kaam kar rahi hai. Agar aap chahein to iske baad main visit ya photo update bhi arrange kar sakti hoon.`
        : `Perfect ${input.customerName}, main aapko latest progress batati hoon. Aapki property par kaam ${input.customerProfile?.currentStage || input.stage} stage mein smoothly chal raha hai, aur main aapko next milestone ke saath updated rakhungi.`
    }

    return latestUpdate
      ? `Perfect, ${input.customerName}. Let me quickly walk you through it. ${latestUpdate.title} has been completed, and the team is now moving smoothly through the ${input.customerProfile?.currentStage || input.stage} stage. After that, I can also help with a visit, a photo update, or a callback if you like.`
      : `Perfect, ${input.customerName}. Let me quickly walk you through it. Your property is currently moving through the ${input.customerProfile?.currentStage || input.stage} stage, and I can share the next milestone with you right away.`
  }

  if (hasSpecificTimeOrDate) {
    return buildIntentAwareFallback(input)
  }

  return null
}

async function tryOpenAI(prompt, settings) {
  const apiKey = settings.openaiKey || env.OPENAI_API_KEY
  if (!apiKey || !isProviderEnabled('openai')) {
    return null
  }

  try {
    const openai = new OpenAI({ apiKey })
    const response = await withTimeout(
      openai.responses.create({
        model: normalizeModel(settings.llmModel).startsWith('gpt') ? normalizeModel(settings.llmModel) : 'gpt-4o-mini',
        input: prompt,
        temperature: Number.isFinite(settings.temperature) ? settings.temperature : 0.7,
        max_output_tokens: Math.min(Math.max(settings.maxTokens || 220, 120), 600),
      }),
      MODEL_TIMEOUT_MS,
      'OpenAI timeout'
    )

    return response.output_text?.trim() || null
  } catch (_error) {
    disableProvider('openai')
    return null
  }
}

async function tryGemini(prompt, settings) {
  if (!gemini || !isProviderEnabled('gemini')) {
    return null
  }

  try {
    const geminiModel =
      normalizeModel(settings.llmModel).startsWith('gemini') ? normalizeModel(settings.llmModel) : 'gemini-2.0-flash-lite'
    const model = gemini.getGenerativeModel({ model: geminiModel })
    const result = await withTimeout(model.generateContent(prompt), MODEL_TIMEOUT_MS, 'Gemini timeout')
    return result.response.text()?.trim() || null
  } catch (_error) {
    disableProvider('gemini')
    return null
  }
}

async function generateFastestModelText(prompt, settings) {
  const modelPreference = normalizeModel(settings.llmModel)
  const preferGeminiFirst =
    modelPreference.startsWith('gemini') || (!settings.openaiKey && Boolean(env.GEMINI_API_KEY))
  const runners = preferGeminiFirst
    ? [() => tryGemini(prompt, settings)]
    : [() => tryOpenAI(prompt, settings), () => tryGemini(prompt, settings)]

  if (preferGeminiFirst && settings.openaiKey) {
    runners.push(() => tryOpenAI(prompt, settings))
  }

  const enabledRunners = runners.map((run) =>
    run().then((text) => {
      if (!text) {
        throw new Error('No model output')
      }
      return text
    })
  )

  if (enabledRunners.length === 0) {
    return null
  }

  try {
    return await Promise.any(enabledRunners)
  } catch {
    return null
  }
}

export async function generateMessage(input) {
  const settings = await getSettings()
  const recentCustomerContext = (input.history || [])
    .slice()
    .reverse()
    .find((entry) => entry.sender === 'Customer')?.content
  const prompt = buildOpeningPrompt({ ...input, recentCustomerContext, settings })

  const modelText = await generateFastestModelText(prompt, settings)
  if (modelText) {
    return modelText
  }

  return `Hi ${input.customerName}, this is Ananya from Riverwood. I wanted to share a quick update on your property ${input.villaId}. Work is moving nicely in ${input.stage}, and I would be happy to walk you through the latest progress or help plan a visit.`
}

export async function generateContextualReply(input) {
  const settings = await getSettings()
  const deterministicReply = detectDeterministicReply(input)
  if (deterministicReply) {
    return deterministicReply
  }

  const prompt = buildChatPrompt({ ...input, settings })

  const modelText = await generateFastestModelText(prompt, settings)
  if (modelText) {
    return modelText
  }

  return buildIntentAwareFallback(input)
}
