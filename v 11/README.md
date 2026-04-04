# COREPLY

COREPLY is a multi-tenant AI customer engagement platform with BYOK/BYOC support, unified inbox operations, agent builder workflows, outbound voice tooling, and SaaS billing controls.

## Primary Documentation
- Master reference: `docs/MASTER_DOCUMENTATION.md`

## Quick Start
### Frontend
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm install
npm run dev
```

### Backend
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm install
npm run dev
```

## Build Validation
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm run build

cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm run build
```

## Notes
- Keep secrets in environment files only.
- Use Supabase migrations from `supabase/` to initialize or update schema.
- Treat `docs/MASTER_DOCUMENTATION.md` as the canonical project document.

---

# 🗺️ COREPLY FIX ROADMAP

> **Audit Date:** March 30, 2026
> **Auditor:** GitHub Copilot — Senior AI Systems Architect
> **System Score at Audit:** 54 / 100
> **Status Legend:** ⬜ Not Started · 🔄 In Progress · ✅ Done

---

## 🔴 CRITICAL — Must Fix First (Breaks Core Functionality)

| # | Fix | File(s) | Target Date | Status |
|---|-----|---------|-------------|--------|
| C-1 | **Fix `active_integrations` JSONB query bug** — agent lookup always returns 0 results for all incoming messages | `server/services/messageRouting.ts` ~L85 | Apr 3, 2026 | ✅ |
| C-2 | **Move `book_appointment` to server-side endpoint** — currently any browser user can write directly to Supabase without validation | `server/routes/bookings.ts` (new) · `components/ChatbotPreview.tsx` | Apr 5, 2026 | ✅ |
| C-3 | **Add calendar conflict detection before booking** — no slot availability check, any date/time accepted blindly | `server/routes/bookings.ts` · `supabase/calendar_events` | Apr 5, 2026 | ✅ |
| C-4 | **Wire Google Calendar webhook on booking confirm** — `webhookUrl` stored in config but never POSTed to after `calendar_events.insert` | `components/ChatbotPreview.tsx` `handleToolCall` | Apr 6, 2026 | ✅ |

---

## 🟠 HIGH — Core Automation Platform Gaps

| # | Fix | File(s) | Target Date | Status |
|---|-----|---------|-------------|--------|
| H-1 | **Build server-side Automation Execution Engine** — `automations` table rules are saved but never evaluated or triggered | `server/services/automationEngine.ts` (new) | Apr 10, 2026 | ✅ |
| H-2 | **Auto-create/update CRM contact on ALL inbound channel messages** — currently only web widget booking creates contacts; WhatsApp/FB/IG/Voice do not | `server/services/messageRouting.ts` Step 2 | Apr 7, 2026 | ✅ |
| H-3 | **Inject tool definitions into `UniversalLLMAdapter.chat()`** — server-side LLM calls cannot trigger `book_appointment` or any tool from WhatsApp/Voice channels | `server/adapters/llmAdapter.ts` | Apr 8, 2026 | ✅ |
| H-4 | **Implement outbound reply for Telegram, SMS, TikTok, Email** — these channels receive messages but send nothing back (`sendMessageViaProvider` returns silently) | `server/services/messageRouting.ts` `sendMessageViaProvider` | Apr 9, 2026 | ✅ |
| H-5 | **Add form submission server endpoint + automation trigger** — `form_submissions` DB table exists; no POST route and no follow-up action pipeline | `server/routes/forms.ts` (new) · `server/services/automationEngine.ts` | Apr 11, 2026 | ✅ |

---

## 🟡 MEDIUM — Broken Integrations & Data Flow

| # | Fix | File(s) | Target Date | Status |
|---|-----|---------|-------------|--------|
| M-1 | **Wire GoogleSheetsAdapter to booking and contact create events** — adapter is fully built but never called from any route or pipeline | `server/adapters/googleSheetsAdapter.ts` · `server/services/automationEngine.ts` | Apr 14, 2026 | ✅ |
| M-2 | **Fix phone-only contact deduplication** — `upsert({ onConflict: 'email' })` generates fake `phone@phone.lead` emails; use `phone` + `provider` as conflict key | `components/ChatbotPreview.tsx` `handleToolCall` · `server/services/messageRouting.ts` | Apr 12, 2026 | ✅ |
| M-3 | **Fire Slack webhook on new lead / booking** — webhook URL stored in channel config; no code ever POSTs to it | `server/services/automationEngine.ts` | Apr 14, 2026 | ✅ |
| M-4 | **Connect Shopify/WooCommerce credentials to live product lookup** — credentials are stored but no server route reads catalog/orders to inject into agent context | `server/routes/integrations.ts` · new `ShopifyAdapter` | Apr 18, 2026 | ✅ |
| M-5 | **Implement conversation history summarization at 8+ messages** — history hard-capped at 10, no compression; long sessions lose early context | `server/services/messageRouting.ts` Step 4 | Apr 15, 2026 | ✅ |
| M-6 | **Resolve contact display name from existing CRM on inbound message** — `contact_name` defaults to raw phone number, never enriched from `contacts` table | `server/services/messageRouting.ts` Step 2-3 | Apr 12, 2026 | ✅ |
| M-7 | **Add LLM retry logic on failure** — no retry or fallback if LLM provider call fails; user gets no response | `server/adapters/llmAdapter.ts` | Apr 13, 2026 | ✅ |

---

## 🔵 ENHANCEMENT — Intelligence & Automation Upgrades

| # | Feature | File(s) | Target Date | Status |
|---|---------|---------|-------------|--------|
| E-1 | **Add intent classification pre-filter** — run cheap classifier (Gemini Flash) on each message to tag `booking | support | sales | spam` before routing to main agent | `server/services/messageRouting.ts` | Apr 20, 2026 | ✅ |
| E-2 | **Build Visual Flow Execution Engine** — connect `VisualFlowBuilder` node graph to a real runtime; execute `trigger → condition → action` chains server-side | `server/services/flowExecutor.ts` (new) | Apr 25, 2026 | ✅ |
| E-3 | **Slot-based availability calendar for booking** — agent queries available slots from `calendar_events`, presents them as choices, prevents double-bookings | `server/routes/bookings.ts` | Apr 22, 2026 | ✅ |
| E-4 | **Auto CRM pipeline stage progression** — move contact through `New → Contacted → Qualified → Booked` stages based on conversation events automatically | `server/services/automationEngine.ts` | Apr 24, 2026 | ✅ |
| E-5 | **Implement scheduled automation triggers** — `specific_time` trigger type exists in UI; wire to server-side cron scheduler (node-cron or pg-boss) | `server/services/automationEngine.ts` | Apr 26, 2026 | ✅ |
| E-6 | **Post-call WhatsApp/email confirmation message** — after `stage = 'booked'` from outbound voice, auto-send booking confirmation via existing messaging adapters | `server/adapters/voiceAdapter.ts` `syncOutboundLeadOutcome` | Apr 21, 2026 | ✅ |
| E-7 | **Multi-agent skill-based routing** — when multiple agents cover the same channel, route based on intent tag or round-robin instead of first-DB-result | `server/services/messageRouting.ts` Step 1 | Apr 23, 2026 | ✅ |
| E-8 | **Auto-tag contacts from conversation intent** — after each conversation, persist intent + AI-generated tags to `contacts.tags` | `server/services/messageRouting.ts` post-reply | Apr 20, 2026 | ✅ |

---

## ✅ ALREADY WORKING — No Action Needed

- [x] Multi-provider LLM chat (OpenAI, Gemini, Claude, Groq, Mistral, OpenRouter) via BYOK
- [x] WhatsApp / Facebook / Instagram webhook → Inbox pipeline (end-to-end)
- [x] Unified inbox conversations + messages persisted in Supabase
- [x] Twilio voice call loop with AI turn-by-turn (TwiML + speech recognition)
- [x] Outbound voice campaigns with lead import, retry logic, stage tracking
- [x] Post-call AI summary + sentiment score saved to `voice_call_logs`
- [x] Integration webhook dispatch after outbound call (CRM, form, calendar URLs)
- [x] Agent versioning + publish/rollback (`agent_versions` table)
- [x] Encrypted channel credential storage (`workspace_channel_configs`)
- [x] Webhook signature validation (Twilio HMAC, Meta hub.challenge, Telegram secret)
- [x] Rate limiting, plan gating, usage tracking per workspace
- [x] Agent LRU cache with 60s TTL + credential stripping before storage
- [x] Multi-tenant RLS enforced at DB level

---

## 📊 Progress Tracker

| Category | Total Items | Done | % Complete |
|----------|-------------|------|------------|
| 🔴 Critical | 4 | 4 | 100% |
| 🟠 High | 5 | 5 | 100% |
| 🟡 Medium | 7 | 7 | 100% |
| 🔵 Enhancements | 8 | 8 | 100% |
| **Total** | **24** | **24** | **100%** |

> Last updated: March 31, 2026
