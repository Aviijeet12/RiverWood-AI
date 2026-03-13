# Riverwood AI Voice Agent - Submission Note

## What This Prototype Delivers
This prototype demonstrates a bilingual AI voice agent for Riverwood that can start a customer call, greet the customer naturally in English or Hindi, share a personalized construction update, capture a response by voice or text, continue the conversation with memory, and convert replies into speech with a warm customer-support tone.

## Key Features Implemented
- Natural English and Hindi call greeting with Riverwood project context.
- Text input and browser voice input using Web Speech recognition.
- Context-aware LLM responses with deterministic scheduling logic for site-visit confirmations.
- Natural speech output using ElevenLabs when available, with browser speech synthesis fallback.
- Conversation memory across turns for each conversation ID.
- AI message generator for outbound customer updates tied to live conversation context.
- Twilio-compatible outbound call bootstrap and TwiML voice response endpoint.
- Analytics for calls, follow-ups, visit intent, and average duration.
- Faster perceived performance through short request timeouts, provider fallback, and TTS response caching.

## Architecture Overview
- Frontend: Next.js dashboard for live call control, transcript/chat, analytics, and message generation.
- Backend: Node.js + Express APIs for chat, settings, calls, analytics, and TTS.
- AI orchestration: OpenAI primary, Gemini secondary, intent-aware deterministic fallback for reliability.
- Voice orchestration: ElevenLabs TTS with cached audio responses and instant browser TTS fallback.
- Telephony: Twilio outbound call initiation plus webhook-driven voice flow.
- State and storage: In-memory store by default, with optional PostgreSQL and Redis integrations.

## How The Latency Problem Was Addressed
- Added aggressive request timeouts so the UI no longer waits too long on slow providers.
- Added graceful local fallbacks for chat and voice when APIs are delayed or unavailable.
- Added duplicate-speech and duplicate-send guards in the live dashboard flow.
- Added deterministic handling for "yes, schedule it" style messages so the agent responds correctly instead of repeating itself.
- Added server-side TTS caching so repeated greetings and common follow-ups return much faster.

## Technical Thinking Question
Question: If Riverwood needs to call 1000 customers every morning, how would you design the infrastructure to handle these calls efficiently?

Answer:
1. Use a queue-first outbound campaign pipeline. Every morning's customer list should be loaded into a job queue such as BullMQ, SQS, or RabbitMQ.
2. Run a dedicated call orchestrator that controls concurrency, for example 50 to 100 parallel dials, with retry rules, answer detection, and provider backpressure handling.
3. Use Twilio for outbound dialing and status callbacks, and keep the call state machine event-driven through webhooks.
4. Split AI and voice into stateless worker services so they can autoscale independently based on queue depth and latency.
5. Pre-generate and cache standard construction-update openers by project stage and language to reduce LLM and TTS cost per call.
6. Store durable records in PostgreSQL, keep short-lived session memory in Redis, and push analytics events into a reporting pipeline.
7. Add observability with structured logs, distributed tracing, alerting on latency spikes, and dashboards for answer rate, cost per call, and scheduling conversion.
8. Use regional deployment close to telephony and model providers to reduce round-trip latency.

## Estimated Infrastructure Cost Per 1000 Calls
Assumptions:
- Average call duration: 2.5 minutes
- 1000 outbound calls
- Short contextual replies with limited turn count
- Some calls end before full conversation completion

Estimated daily range:
- Telephony: USD 35 to 90
- LLM inference: USD 8 to 30
- TTS: USD 8 to 35
- Infra, storage, queues, monitoring: USD 5 to 20

Estimated total: USD 56 to 175 per 1000 calls

Cost can be pushed closer to the low end by caching stage-based openers, using smaller fast models for most turns, and reserving premium model calls only for complex customer questions.
