# Deployment Checklist

Use this checklist before every production deploy.

## 1) Environment & Secrets

- [ ] Frontend env set: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- [ ] Backend env set: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `GEMINI_API_KEY`
- [ ] Billing env set (if enabled): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_STARTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID`
- [ ] Encryption secrets set with 64-char hex values:
  - `LLM_KEY_ENCRYPTION_SECRET`
  - `CHANNEL_KEY_ENCRYPTION_SECRET`
- [ ] `CORS_ORIGINS` set to production domains only
- [ ] `FRONTEND_URL` and `BASE_URL` point to production URLs

## 2) Database Readiness (Supabase)

- [ ] Core schema/migrations applied from `supabase/*.sql`
- [ ] `hardening_batch_20260217.sql` already applied
- [ ] RLS enabled on all public-facing tables
- [ ] Workspace signup and workspace creation tested on production project
- [ ] No pending blocking DB migration errors

## 3) Build & Runtime Validation

- [ ] Frontend production build passes: `npm run build`
- [ ] Backend build passes: `cd server && npm run build`
- [ ] Backend health endpoint returns `200`: `GET /health`
- [ ] Frontend can authenticate and load dashboard in production mode

## 4) Integration Validation

- [ ] Stripe checkout flow creates session
- [ ] Stripe webhook endpoint receives signed events and updates `workspace_plans`
- [ ] At least one channel webhook (WhatsApp/Facebook/Instagram/SMS) verifies successfully
- [ ] Inbound message -> AI response -> outbound send tested end-to-end

## 5) Security & Access

- [ ] `SUPABASE_SERVICE_KEY` is only in backend environment (never frontend)
- [ ] Webhook secrets are configured and not logged
- [ ] CORS blocks unknown origins
- [ ] Production logs do not expose secrets or credentials

## 6) Post-Deploy Smoke Test

- [ ] Create account
- [ ] Create workspace
- [ ] Create or edit agent
- [ ] Send test message in inbox and receive AI response
- [ ] Save automation flow
- [ ] Verify billing page loads plans

## 7) Rollback Readiness

- [ ] Previous release artifact available
- [ ] DB rollback plan prepared for latest migration
- [ ] Owner/on-call contact available during deployment window
