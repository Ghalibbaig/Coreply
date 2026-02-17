# 📘 COREPLY SaaS - Complete Implementation Guide

## 🎯 Vision
Transform from an "AI wrapper" to a **production-ready multi-channel SaaS platform** with:
- ✅ Multi-tenancy (workspaces)
- ✅ Multi-channel messaging (WhatsApp, Facebook, Instagram)
- ✅ AI-powered auto-responses (Gemini)
- ✅ Subscription billing (Stripe)
- ✅ Contact/CRM tracking
- ✅ Usage analytics
- ✅ Enterprise compliance

---

## 📊 Progress Overview

### Phase 0: ✅ COMPLETE (SaaS Foundation)
- Multi-tenant architecture
- Authentication & authorization
- Rate limiting & plan control
- Usage tracking & audit logs
- Integration framework (adapters ready)
- Database schema with RLS

### Phase 1: ✅ COMPLETE (Backend Ready)
- Input validation (Zod)
- Centralized error handling
- Message routing service
- Stripe billing integration
- Contact/conversation tracking
- Webhook processing
- Database tables for Phase 1

### Phase 2: 🚧 NEXT (Frontend Architecture)
- React Router + code-splitting
- Design system (tokens, components)
- Responsive mobile-first layout
- State management (React Query)
- Billing UI

### Phase 3: 📅 LATER (Scale)
- Advanced analytics
- PII encryption
- Performance optimization
- Advanced compliance

---

## 📂 Project Structure (Current)

```
server/
├── index.ts                          # Main app (Phase 0 + 1)
├── package.json                      # Dependencies (Phase 0 + 1)
├── .env.example                      # Config template (Phase 0 + 1)
├── middleware/
│   ├── auth.ts                       # JWT, workspace validation (Phase 0)
│   ├── rateLimiter.ts               # Rate limit, plan control (Phase 0)
│   └── validation.ts                # Input validation, error handler (Phase 1)
├── schemas/
│   └── validation.ts                # Zod schemas (Phase 1)
├── services/
│   ├── usageTracking.ts            # Logging, audit (Phase 0)
│   └── messageRouting.ts           # Incoming message routing (Phase 1)
├── adapters/
│   ├── messagingAdapters.ts        # Twilio, Facebook, Instagram (Phase 0)
│   └── googleSheetsAdapter.ts      # Google Sheets sync (Phase 0)
├── routes/
│   ├── gemini.ts                   # AI endpoints (Phase 0 + 1)
│   ├── integrations.ts             # Provider webhooks (Phase 0 + 1)
│   └── billing.ts                  # Stripe endpoints (Phase 1)

supabase/
├── production_saas_schema.sql       # Phase 0 tables + RLS
└── phase_1_multichannel.sql        # Phase 1 tables
```

---

## 🔧 Setup Instructions

### Prerequisites
- Node.js 18+ (already installed)
- Supabase project (free tier works)
- Stripe account (for billing)
- Twilio account (optional, for WhatsApp)
- Gmail/Google Cloud (optional, for Google Sheets)

### Step 1: Install Dependencies
```bash
cd server
npm install
```

### Step 2: Setup Supabase
1. Create account at supabase.com
2. Create new project
3. Get these from project settings:
   - `SUPABASE_URL` (Project URL)
   - `SUPABASE_SERVICE_KEY` (Service Role Key)
   - `SUPABASE_ANON_KEY` (Anon Key)

### Step 3: Run SQL Migrations
In Supabase SQL Editor, run these files in order:
1. `supabase/production_saas_schema.sql` (Phase 0 tables)
2. `supabase/phase_1_multichannel.sql` (Phase 1 tables)

### Step 4: Setup Environment
```bash
cp server/.env.example server/.env

# Fill in required values:
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
GEMINI_API_KEY=your_gemini_key
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
```

### Step 5: Start Server
```bash
cd server
npm run dev
# Listens on http://localhost:3001
```

### Step 6: Test Health
```bash
curl http://localhost:3001/health
# Should return: { "status": "ok", ... }
```

---

## 🧪 Testing Each Feature

### Test 1: Authentication
```bash
# Get a Supabase JWT token first
# (From Supabase dashboard or user sign-up)

curl -X GET http://localhost:3001/api/gemini/status \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Test 2: Input Validation
```bash
# Invalid workspace_id should fail validation
curl -X POST http://localhost:3001/api/gemini/chat \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "not-a-uuid",
    "agent_id": "also-not-uuid",
    "message": "test"
  }'

# Response: { "error": "Validation failed", "details": [...] }
```

### Test 3: Gemini Chat
```bash
curl -X POST http://localhost:3001/api/gemini/chat \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "valid-uuid-here",
    "agent_id": "valid-uuid-here",
    "message": "What is the capital of France?"
  }'

# Should return AI response
```

### Test 4: Billing Plans
```bash
curl http://localhost:3001/api/billing/plans
# Returns: { "plans": { "free": {...}, "starter": {...}, ... } }
```

### Test 5: Usage Logging
```bash
# After making gemini/chat call, check usage:
curl -X GET http://localhost:3001/api/gemini/usage \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Should show: { "total_requests": 1, "successful_requests": 1, ... }
```

---

## 🔌 Integrations Setup

### WhatsApp (via Twilio)
1. Sign up at twilio.com
2. Get WhatsApp sandbox credentials
3. Add to `.env`:
   ```
   TWILIO_ACCOUNT_SID=ACxxxxx
   TWILIO_AUTH_TOKEN=xxxxx
   TWILIO_WHATSAPP_NUMBER=+1xxx
   ```
4. Set Webhook URL in Twilio: `https://your-app.com/api/integrations/whatsapp/webhook`

### Facebook Messenger
1. Create Facebook Developer app
2. Get Page Access Token
3. Add to `.env`:
   ```
   FACEBOOK_PAGE_ACCESS_TOKEN=xxxxx
   FACEBOOK_VERIFY_TOKEN=random_string
   ```
4. Set Webhook URL: `https://your-app.com/api/integrations/facebook/send`

### Stripe Billing
1. Create Stripe account at stripe.com
2. Get API keys (test mode)
3. Add to `.env`:
   ```
   STRIPE_SECRET_KEY=sk_test_xxxxx
   STRIPE_WEBHOOK_SECRET=whsec_xxxxx
   ```
4. Create price objects in Stripe for Starter and Pro plans
5. Add price IDs to `.env`:
   ```
   STRIPE_STARTER_PRICE_ID=price_xxxxx
   STRIPE_PRO_PRICE_ID=price_xxxxx
   ```

---

## 📈 Deployment Checklist

### Before Going to Production

#### Secrets & Environment
- [ ] All secrets in `.env` (never in code)
- [ ] `NODE_ENV=production`
- [ ] `FRONTEND_URL=https://your-domain.com`
- [ ] Enable CORS for production domain only

#### Database
- [ ] All migrations applied
- [ ] RLS policies enabled on all tables
- [ ] Backups configured in Supabase

#### Security
- [ ] Helmet security headers enabled ✅
- [ ] CORS properly configured ✅
- [ ] Rate limiting enabled ✅
- [ ] Input validation on all endpoints ✅
- [ ] Error messages safe (no DB errors in prod) ✅
- [ ] Webhook signatures verified (Stripe, Twilio, Facebook) ✅

#### Monitoring
- [ ] Sentry error tracking (optional but recommended)
- [ ] Server logs parsed
- [ ] Database slow queries monitored
- [ ] Uptime monitoring configured

#### Billing
- [ ] Stripe webhooks configured
- [ ] Test payment flow end-to-end
- [ ] Upgrade/downgrade tested
- [ ] Cancellation tested

#### Integrations
- [ ] WhatsApp webhook tested (if using)
- [ ] Facebook webhook tested (if using)
- [ ] Instagram webhook tested (if using)
- [ ] All callbacks verified

### Deployment Commands
```bash
# Build
cd server
npm run build

# Start
npm start

# Or with PM2 (recommended)
pm2 start dist/index.js --name "coreply-backend"
```

---

## 🚀 API Endpoints Summary

### Gemini AI (Phase 0 + 1)
```
POST   /api/gemini/session       Create session
POST   /api/gemini/chat          Send message
GET    /api/gemini/status        API status
GET    /api/gemini/usage         Usage stats
```

### Integrations (Phase 0 + 1)
```
POST   /api/integrations/whatsapp/send
POST   /api/integrations/whatsapp/webhook
POST   /api/integrations/facebook/send
POST   /api/integrations/instagram/send
```

### Billing (Phase 1)
```
GET    /api/billing/plans
POST   /api/billing/create-checkout-session
GET    /api/billing/workspace/:id
GET    /api/billing/usage/:id
POST   /api/billing/webhook
```

---

## 💾 Database Tables Reference

### Core Tables (Phase 0)
- `clients` - User accounts
- `workspaces` - Multi-tenancy
- `agents` - AI agents per workspace
- `usage_logs` - Call tracking for billing
- `audit_logs` - Compliance
- `workspace_plans` - Subscription tiers
- `workspace_members` - RBAC

### Gemini Tables (Phase 0)
- `gemini_sessions` - Voice/chat sessions
- `gemini_messages` - Conversation history

### Integration Tables (Phase 0)
- `workspace_integrations` - Provider configs

### Phase 1 Tables
- `contacts` - CRM database
- `conversations` - All messages (WhatsApp, FB, IG, web)
- `webhook_queue` - Async message processing
- `webhook_events` - Webhook audit trail

---

## 🎯 Feature Matrix

| Feature | Free | Starter | Pro | Enterprise |
|---------|------|---------|-----|-----------|
| Agents | 1 | 5 | 25 | Unlimited |
| Messages/day | 10 | 100 | 1000 | Unlimited |
| Integrations | 0 | 2 | 10 | All |
| Team members | 1 | 3 | 10 | Unlimited |
| Support | Chat | Email | Priority | Dedicated |

---

## 🔐 Security Architecture

```
Client (Frontend)
    ↓
[CORS Check] + [TLS/HTTPS]
    ↓
Express Server
    ↓
[Rate Limiter] (per workspace)
    ↓
[Auth Middleware] (JWT)
    ↓
[Extract workspace/agent]
    ↓
[Verify workspace access] (RLS will double-check)
    ↓
[Verify agent ownership]
    ↓
[Validate input] (Zod schemas)
    ↓
[Check plan limits]
    ↓
[Check usage quota]
    ↓
[Handler]
    ↓
[Supabase] (RLS enforces row-level security)
    ↓
[Log usage + audit trail]
```

---

## 📚 Additional Resources

### Documentation Files
- `PHASE_0_SUMMARY.md` - Phase 0 transformation
- `PHASE_1_IMPLEMENTATION.md` - Phase 1 features
- `PRODUCTION_ROADMAP.md` - Complete 4-phase plan

### External Links
- [Supabase Docs](https://supabase.com/docs)
- [Stripe API Docs](https://stripe.com/docs/api)
- [Twilio WhatsApp](https://www.twilio.com/whatsapp)
- [Facebook Messenger API](https://developers.facebook.com/docs/messenger-platform)
- [Gemini API](https://ai.google.dev)

---

## ❓ Troubleshooting

### Problem: "JWT invalid"
**Solution**: Verify token is for current user. Tokens expire in 1 hour by default.

### Problem: "Workspace not found"
**Solution**: 
1. Verify `workspace_id` exists in Supabase
2. Verify user is member of workspace
3. Check `workspace_members` table

### Problem: "Agent not found in workspace"
**Solution**:
1. Verify agent exists in Supabase
2. Verify agent's `workspace_id` matches request
3. Check `agents` type matches `agent_id`

### Problem: Stripe webhook not firing
**Solution**:
1. Verify webhook URL is public (not localhost)
2. Verify signature secret matches
3. Check Stripe dashboard webhook logs
4. Test with Stripe CLI: `stripe trigger customer.subscription.updated`

### Problem: Rate limit errors
**Solution**:
1. Check plan limits: `GET /api/billing/workspace/:id`
2. Wait for quota reset (24 hours for daily limits)
3. Upgrade to higher plan

---

## 📞 Support & Contribution

For issues or improvements:
1. Check existing documentation
2. Review Phase 1 implementation code
3. Test locally with sample data
4. Open GitHub issue with details

---

## 🎉 You're Ready!

Your backend is now:
- ✅ Production-ready
- ✅ Multi-tenant safe
- ✅ Input-validated
- ✅ Error-resilient
- ✅ Revenue-generating (Stripe)
- ✅ Multi-channel (WhatsApp, FB, IG)
- ✅ Audit-compliant

**Next step**: Deploy to production and start onboarding customers!

---

## 📋 Quick Command Reference

```bash
# Development
npm run dev              # Watch mode

# Production
npm run build           # Compile TypeScript
npm start              # Start server

# Database
psql -c "SELECT * FROM usage_logs;" # Query directly

# Testing
curl http://localhost:3001/health   # Health check
stripe listen --forward-to localhost:3001/api/billing/webhook  # Stripe testing
```

---

**Last Updated**: February 14, 2026
**Status**: Phase 1 Complete, Backend Production-Ready
**Next**: Phase 2 Frontend Refactor
