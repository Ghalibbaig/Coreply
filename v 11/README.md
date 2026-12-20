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

### Full Local Stack
Required for authenticated dashboard calls and realtime voice during development.

```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm install
npm run dev:stack
```

Before starting the stack, create these files from the existing templates and fill in real values:
- `.env`
- `server/.env`
- `realtime-voice-server/.env`

Runtime check:

```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm run diagnose:runtime
```

The web voice widget asks whether the caller is still there after 15 seconds
of listening without a reply, and disconnects after 20 seconds of listening
without a reply. Assistant speech and microphone mute pause the countdown; a
caller response resets it. Speech detection depends on microphone audio and
transcription, so background noise or very quiet speech may affect timing.
This behavior requires deploying both the frontend and the realtime voice server.

## Agent Builder Preview

The Build tab runs a test preview: it does not read or write customer inbox
conversations, contacts, or bookings, and booking and rescheduling tool calls
are blocked. Text responses use the agent's saved configuration; save changes
before testing them. AI and voice requests still use the configured services
and may consume usage. The public website widget is unaffected.

Channel capsule changes are staged until the builder's Save button is used.
The Tools tab's built-in switches and MCP entries are not connected to the
agent runtime; existing MCP entries can be removed and saved.

## Publishing an Agent

New agents start as Draft. The Publish tab has an agent status card with a
Go Live button; unsaved builder changes are saved first. Only Live agents
answer on the website widget, public voice sessions and connected channels.
"Take offline" returns the agent to Draft.

## Agent Knowledge

Knowledge sources marked ready and FAQs with both a question and an answer are
added to the agent's prompt for website chat, the builder preview and channel
auto-replies. There is no vector search: when the knowledge is larger than
`AGENT_KNOWLEDGE_MAX_CHARS` (default 12,000 characters), the passages sharing
the most words with the customer's message are used. Realtime voice calls do
not include knowledge yet. The server caches agent settings for up to 60
seconds, so saved changes can take a minute to appear in replies.

## AI Keys and Model Fallback

A workspace's own LLM key is used first. Without one, the platform key saved in
Admin → API Keys is used, then the server's `GEMINI_API_KEY`. Run
`supabase/secure_system_llm_configs_20261217.sql` once before saving a
platform key.

When a Gemini model is overloaded or does not answer within
`GEMINI_REQUEST_TIMEOUT_MS` (default 20 seconds), the server answers with the
models in `GEMINI_FALLBACK_MODELS` and skips the overloaded model for ten
minutes.

## Build Validation
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm run build

cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm run build
```

## VPS Deployment

The repository is connected to the VPS through GitHub Actions. Every push to
`main` runs the workflow at
[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which SSHes
to the VPS, pulls the repository, and runs the canonical build/restart/health
check flow.

Configure these GitHub repository secrets before using automatic deployment:

- `VPS_HOST`: SSH hostname or IP address (for example `145.79.25.140`)
- `VPS_USER`: SSH user (for example `u913596589`)
- `VPS_PORT`: SSH port (for example `65002`; defaults to `22`)
- `VPS_SSH_KEY`: private SSH key accepted by the VPS
- `APP_DIR`: repository checkout directory (optional; defaults to `/var/www/coreply`)
- `VPS_DOMAIN`: public domain (optional; defaults to `coreply.my`)

The server must have the repository checked out at `$APP_DIR`, with the deploy
key configured for `git pull`. The root-only
[`deploy/server-setup.sh`](./deploy/server-setup.sh) is intended only for a
root Ubuntu VPS; do not run it on a restricted website-hosting account.

For a website-hosting account, confirm that Node.js, npm, a writable app
directory, and a supported process manager are available before enabling the
workflow. The existing Nginx/PM2 scripts require server-level access and may
not be available on shared hosting.

The current `coreply.my` hosting account does not have Node.js/npm. Deploy its
static frontend by building locally and uploading `dist/`:

```powershell
.\deploy\upload-website.ps1
```

This uploads to `/home/u913596589/domains/coreply.my/public_html`. Backend API
and realtime voice services must run on a separate server, such as the root
VPS, and the frontend build must use the correct production backend URL.

For a root Ubuntu VPS, complete the one-time setup with
[`deploy/server-setup.sh`](./deploy/server-setup.sh). Keep runtime secrets
only in the VPS environment files; never add them to GitHub or the repository.

### Manual VPS build and verification

Run this on the VPS after syncing code:

```bash
cd "/var/www/coreply/v 11"
DOMAIN=coreply.my bash deploy/vps-build-deploy-check.sh
```

This command performs:
- app sync and full build/restart (`deploy/start.sh`)
- production health verification (`deploy/post-deploy-check.sh`)

### Manual Windows fallback

If GitHub Actions is unavailable, upload the source directly from Windows:

```powershell
.\deploy\upload-to-vps.ps1
```

Then SSH to the VPS and run the manual build command above. This fallback
does not replace the GitHub Actions deployment path.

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
