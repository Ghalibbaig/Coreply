# COREPLY Master Documentation

Last updated: 2026-04-05
Status: Production-ready — realtime voice streaming live; all critical audit blockers resolved

## Project Overview
COREPLY is a multi-tenant AI customer engagement platform for building and operating AI agents across web chat, WhatsApp, Facebook, Instagram, SMS, and voice.

Core outcomes:
- Workspace-based SaaS model with role-aware access
- BYOK/BYOC architecture (users provide LLM and channel credentials)
- Unified inbox and multi-channel conversation handling
- Visual agent builder with flow orchestration and training surfaces
- Stripe billing and usage-aware plan enforcement

## Architecture
### Frontend
- React 19 + TypeScript + Vite + Tailwind
- App shell, dashboard modules, agent builder, inbox, calls workspace
- React Query for async state and caching
- PWA support (service worker + manifest)

### Backend
- Node.js + Express + TypeScript
- JWT auth with Supabase validation
- Workspace isolation and ownership checks
- Route modules for Gemini/LLM, channels/integrations, voice, billing, webhooks
- Middleware for validation, rate limiting, and security headers

### Realtime Voice Server
- Standalone WebSocket server (`realtime-voice-server/`) on port 3002
- Bridges browser audio to Google Gemini Live API (`gemini-3.1-flash-live-preview`)
- Architecture: Browser Mic (PCM 16kHz) ⇄ WebSocket ⇄ Voice Server ⇄ Gemini Live API
- Protocol:
  - Client → Server: `start` (config), `audio` (base64 PCM), `stop`
  - Server → Client: `connected`, `setup_complete`, `audio` (base64), `transcript`, `interrupted`, `error`, `end`
- Origin validation (ALLOWED_ORIGINS), session management, retry logic with exponential backoff
- PM2-managed process (`coreply-voice`, id 1), proxied via Nginx at `/ws/voice`

### Data Layer
- Supabase PostgreSQL with RLS
- Tables for workspaces, memberships, plans, usage logs, audit logs, sessions, messages, contacts, conversations, campaign entities, and webhook processing
- Migration-driven schema evolution under `supabase/`

## Installation Guide
### Prerequisites
- Node.js 20+ (22+ recommended)
- npm
- Supabase project
- Stripe account (if billing enabled)
- Provider credentials for selected channels/voice

### Frontend Setup
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm install
npm run dev
```

### Backend Setup
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm install
npm run dev
```

### Environment Variables
Frontend uses Vite envs such as:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_BACKEND_URL`

Backend uses secure server envs such as:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY`
- `GEMINI_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `CORS_ORIGINS`
- `FRONTEND_URL`
- `BASE_URL`
- `LLM_KEY_ENCRYPTION_SECRET`
- `CHANNEL_KEY_ENCRYPTION_SECRET`

### Database Setup
Apply required SQL migrations from `supabase/` in sequence for your target environment.

## Development Workflow
### Recommended local loop
1. Start backend server.
2. Start frontend dev server.
3. Validate auth + workspace access.
4. Validate channel integrations and webhooks in sandbox/test mode.
5. Run production builds before merging.

### Build commands
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm run build

cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm run build
```

### Quality and safety controls
- Strict TypeScript usage
- Input validation with Zod on API boundaries
- Centralized error handling
- Rate limiting and quota checks
- Security headers via Helmet
- Audit logging for critical operations

## Features
### Multi-tenancy and security
- JWT authentication and workspace membership validation
- Agent ownership checks
- RLS-based tenant isolation

### BYOK/BYOC configuration
- LLM providers: OpenAI, Gemini, Anthropic, Groq, Mistral, OpenRouter
- Messaging channels: WhatsApp (multiple paths), Facebook, Instagram, SMS
- Voice support: Realtime WebSocket voice via Gemini Live API (production), Twilio for telephony
- Encrypted credential storage and validation flows

### Unified inbox and routing
- Inbound/outbound conversation handling across supported channels
- Webhook verification for Meta and provider integrations
- Realtime notifications and unread synchronization

### Agent builder and flow tooling
- Agent creation wizard
- Build/Train/Integrations/Publish/Monitor tabs
- Flow canvas with node categories, validation, and publish blockers
- Social handle connection states and preview surfaces

### Calls workspace and outbound operations
- Provider configuration, prompt setup, and test dialer
- Campaigns, leads, integrations, batch and next-call controls
- Call history, filtering, retry, analytics, CSV export
- Ongoing modular refactor for maintainability

## API and Services
Representative API groups:
- `/api/gemini/*` for chat/session/status/usage and training endpoints
- `/api/integrations/*` for channel send/webhook endpoints
- `/api/billing/*` for plans, checkout, subscription state, usage, webhooks
- `/api/llm/*`, `/api/channels/*`, `/api/voice/*`, `/api/webhooks/*` for BYOK/BYOC and voice operations

Cross-cutting services:
- Usage tracking and audit logging
- Message routing and webhook queue handling
- LLM/channel/voice adapters

## Deployment (Hostinger VPS)
Reference deployment model:
- VPS: `179.197.241.174`, domain `coreply.my` with SSL via Let's Encrypt
- Build frontend (`v 11/dist`) and sync to Nginx root (`/var/www/coreply/dist`)
- Build backend (`server/dist`)
- Run backend with PM2 (process 0: `coreply-backend`, port 3001)
- Run voice server with PM2 (process 1: `coreply-voice`, port 3002)
- Nginx reverse proxy: `/api/*` → :3001, `/ws/voice` → :3002 (WebSocket upgrade), `/` → static dist
- TLS via Certbot (auto-renew)

High-level deployment flow:
1. `git push origin main` from local
2. `ssh root@179.197.241.174` → `cd /var/www/coreply && git pull`
3. `cd 'v 11' && npx vite build`
4. `rsync -a --delete 'v 11/dist/' dist/` (sync to Nginx root)
5. `pm2 restart 0 && pm2 restart 1 && pm2 save`

Critical: Vite builds to `v 11/dist/` but Nginx serves from `/var/www/coreply/dist/`. Must rsync after every build.

## Production Setup
Use this baseline before go-live:
- Environment variables complete and scoped correctly
- Supabase migrations applied without drift
- RLS enabled and validated
- Frontend/backend production builds pass
- Health endpoint responds successfully
- Stripe checkout and webhook flow verified
- At least one inbound channel webhook verified end-to-end
- Secrets never exposed to frontend or logs
- Rollback artifact and DB rollback plan prepared

## Roadmap
### Completed foundation
- Phase 0: SaaS security, auth, tenancy, usage/audit
- Phase 1: backend feature completeness and integrations

### Completed frontend milestones
- Major frontend refactor and mobile optimization tracks substantially completed

### Active and upcoming
- Scale and monetization enhancements
- Advanced diagnostics and workflow replay
- Expanded analytics and operational insights
- Deeper CRM/calendar/form integration for outbound voice campaigns

## Current Status
Consolidated status snapshot (2026-04-05):
- Backend: production-ready core with broad endpoint coverage
- Frontend: highly advanced; all critical audit blockers resolved
- Realtime Voice: LIVE — WebSocket streaming via Gemini Live API, AudioWorklet capture with 16kHz downsampling, gapless playback with interruption support
- Both frontend and backend production builds pass with zero compile errors

### Key changes applied (2026-04-05)
- **Realtime Voice Server**: Standalone WebSocket server bridging browser audio to Gemini Live API
- **useLiveChat rewrite**: Removed HTTP voice-turn + SpeechRecognition; replaced with WebSocket streaming
- **AudioWorklet processor**: PCM 16kHz capture with native→16kHz downsampling via linear interpolation
- **Audio playback**: Gapless queued playback of PCM 24kHz chunks with instant interruption on user speech
- **Cross-browser**: No Chrome-only SpeechRecognition dependency; works in Chrome, Firefox, Safari, Edge
- **Deployment**: Nginx dist sync fix (`v 11/dist/` → `/var/www/coreply/dist/`)
- **Gemini model**: `gemini-3.1-flash-live-preview` for realtime voice, `gemini-2.5-flash-native-audio-preview-12-2025` for text chat

### Key hardening changes applied (2026-03-14 / 2026-03-15)
- Billing: endpoint, payload, and workspace header contract aligned to backend
- LLM config: frontend/backend shape contract repaired; backward-compat `llm_configs` field added
- Workspace scoping: `x-workspace-id` propagated to all API clients; middleware enforces it
- Client-side AI: removed browser `@google/genai` SDK usage from `UnifiedInboxScreen`, `ChatbotPreview`, and `useLiveChat`; all AI calls now go via `/api/gemini/chat`
- `useLiveChat`: rewritten to use WebSocket streaming via realtime voice server (`wss://coreply.my/ws/voice`); AudioWorklet for mic capture; gapless playback with interruption
- Inbox send ordering: provider send before DB persist; failed sends queued for retry
- Integrations: backend uses canonical `workspace_channel_configs` exclusively; legacy fallback removed
- `workspace_integrations` table: deprecated in `supabase/deprecate_workspace_integrations_20260315.sql`; renamed to `_legacy` with read-only compat view
- `@google/genai` removed from frontend `package.json` (no longer imported in source)

### Remaining items
1. Apply all new SQL migrations in target Supabase environment
2. End-to-end validation: billing checkout, messaging channels, outbound calls campaign
3. Add automated tests for `outbound.ts`, `messageRouting.ts`, `UnifiedInboxScreen`
4. Voice reliability: connection recovery, session timeout handling, network interruption graceful degradation

## Documentation Consolidation Notes
This file is the canonical project reference. Historical documentation that preceded this file
remains in the repo root for audit trail purposes (PHASE_0_SUMMARY.md, STATUS_REPORT.md, etc.)
but should not be edited going forward. New project-wide decisions and status updates belong here.
