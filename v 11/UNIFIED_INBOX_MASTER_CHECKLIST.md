# UNIFIED INBOX MASTER CHECKLIST

Tracker name: UNIFIED_INBOX_MASTER_CHECKLIST
How to call it: Say "check UNIFIED_INBOX_MASTER_CHECKLIST" and I will report what is still pending.

Last updated: 2026-02-22
Status legend:
- [ ] Pending
- [~] In progress
- [x] Done

## 1) Core Routing
- [ ] Route all inbound channels to unified webhook flow only
- [ ] Deprecate legacy inbox write path that only stores raw incoming_messages
- [x] Ensure all inbound events create/update inbox_conversations + inbox_messages
- [x] Add webhook idempotency and dedup by provider message ID

## 2) Channel Coverage (DM)
- [x] WhatsApp inbound/outbound fully visible in Unified Inbox
- [x] Facebook Messenger inbound/outbound fully visible in Unified Inbox
- [x] Instagram DM inbound/outbound fully visible in Unified Inbox
- [ ] Persist source metadata (page/profile/phone/thread)

## 3) Comments & Mentions
- [x] Facebook Page comments ingestion
- [x] Instagram media comments ingestion
- [x] Map comment/reply threads to inbox conversation model
- [ ] Add reply action for comments from inbox

## 4) Notifications
- [x] Realtime notification trigger on new external inbox_messages
- [x] Badge sync between inbox unread count and notifications
- [x] Notification click deep-link to conversation/thread
- [x] Optional sound + toast controls for new messages (🔔/🔕 toggle, persisted in localStorage)

## 5) Frontend UX
- [x] Add Social Handles tab (All / WhatsApp / Facebook / Instagram / Comments)
- [x] Add channel + handle/page filters (filter rail + picker modal)
- [x] Add loading/empty/error states per channel stream
- [x] Keep mobile-optimized panel behavior for all social views

## 6) Security
- [ ] Rotate Gemini key in provider console
- [ ] Replace placeholders in local/server env with new key
- [ ] Revoke exposed old key
- [ ] Verify no active secret in tracked files

## 7) Validation & Ops
- [ ] E2E tests: WA DM, FB DM, IG DM, FB comments, IG comments
- [ ] Verify provider webhook signatures
- [ ] Add channel-level logs for receive/parse/store/respond
- [ ] Add feature flag for comments ingestion rollout

## 8) Agent Builder Social Handles
- [x] Add Social Handles section in Agent Builder panel (WhatsApp, Facebook Page, Instagram)
- [x] Add connect state per handle (Connected / Not Connected / Verification Pending)
- [x] Add customize state per handle (welcome text, tone, fallback, business hours, handoff)
- [x] Add comments policy toggle per handle (DM only / DM + comments)
- [x] Add live preview switch by channel in Agent Builder (same pattern as Web Chat preview)
- [x] Add publish readiness checks for each social handle in Publish panel
- [x] Add copyable Webhook Endpoint URL per handle (WhatsApp/Facebook/Instagram) in Social Handles section
- [x] Add Test + Save (🔒 secure) credential buttons per handle
- [ ] Persist agent-level channel overrides in agent config (channel_overrides)
- [ ] Keep credentials only in workspace channel config (never in agent config)

## 9) Agent Builder Delivery Phases
- [x] Phase 1 (MVP): connect status + basic customization + preview + readiness checks
- [ ] Phase 2: advanced rules (business hours, keyword routing, comment policies)
- [ ] Phase 3: analytics by handle (response time, resolution, engagement)

## 10) Agent Workflow Monitor (Backend Visibility)
- [ ] Add per-message workflow trace model (receive → classify → route → AI call → tool call → response)
- [ ] Persist trace steps with status, latency, error, and channel metadata
- [ ] Link trace records to workspace, agent, conversation, and message IDs
- [ ] Add backend instrumentation in webhook + routing pipeline to write trace events
- [ ] Add redaction rules so secrets/prompts are safely masked in logs
- [x] Add Workflow Monitor tab in Agent Builder (MONITOR tab with WorkflowMonitorPanel)
- [x] Add Timeline panel in Inbox conversation CRM sidebar (4th tab — role-colored vertical timeline)
- [ ] Add filters (agent, channel, date range, failed only)
- [ ] Add retry/replay action for failed workflow runs (safe mode)
- [ ] Add performance summary cards (avg response time, failure rate, tool errors)

## 11) Workflow Monitor Phases
- [x] Phase 1 (MVP): trace capture + read-only timeline UI (in Inbox + Agent Builder)
- [ ] Phase 2: advanced diagnostics (step drilldown, retry, correlation IDs)
- [ ] Phase 3: SLA analytics + alerting thresholds

## 12) Workflow Canvas UX (Reference-Based)
- [x] Add top navigation flow in Agent Builder: Build → Settings → Train → Integrations → Publish → Monitor
- [x] Add left Workflow Elements rail with grouped categories and search
- [x] Add node canvas with visual branch paths and end-state nodes
- [x] Add node groups: Triggers, Channels, AI, Logic, Actions, Integrations, Transform, Flow Control
- [x] Add social channel nodes (WhatsApp/Facebook/Instagram/Telegram) as first-class workflow blocks
- [x] Add inline validation system with Problems counter badge and issue list
- [x] Add preview toggle for live workflow testing before publish (live trace demo)
- [x] Add publish blockers for missing credentials, invalid branches, and unconnected nodes

## 13) Workflow Canvas Delivery Phases
- [x] Phase 1 (MVP): canvas shell + node rail + drag/drop + basic validation + problems counter
- [ ] Phase 2: branch logic editor + node-level configuration + reusable templates
- [ ] Phase 3: execution simulation + trace overlay + optimization suggestions

## 14) Webhook Verification (Meta Platform)
- [x] GET /api/integrations/whatsapp/webhook — hub.challenge verify (WHATSAPP_VERIFY_TOKEN)
- [x] GET /api/integrations/facebook/webhook — hub.challenge verify (FACEBOOK_VERIFY_TOKEN)
- [x] GET /api/integrations/instagram/webhook — hub.challenge verify (INSTAGRAM_VERIFY_TOKEN)
- [x] Webhook Endpoint URL displayed to user in BuilderPanel (copyable, per channel)

## 15) TypeScript & Build Health
- [x] AgentChannel union includes 'telegram'
- [x] ChatbotConfig has flowNodes? and flowEdges? optional fields
- [x] CHANNEL_ICONS and CHANNEL_LABELS include telegram
- [x] TelegramIcon component created
- [x] AgentsTab.tsx CHANNEL_ICONS includes telegram
- [x] Build: ✓ 0 errors (vite build passes clean)
