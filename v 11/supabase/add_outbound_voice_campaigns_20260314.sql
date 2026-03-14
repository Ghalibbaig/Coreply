-- Outbound voice campaigns foundation for sales calling workflows
-- Date: 2026-03-14
-- Scope: campaign management, lead queue, appointment outcomes, voice log linkage

BEGIN;

CREATE TABLE IF NOT EXISTS public.outbound_voice_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
  assigned_agent_id uuid,
  timezone text NOT NULL DEFAULT 'UTC',
  max_attempts_per_lead integer NOT NULL DEFAULT 3 CHECK (max_attempts_per_lead >= 1 AND max_attempts_per_lead <= 10),
  call_window_start time,
  call_window_end time,
  retry_delay_minutes integer NOT NULL DEFAULT 30 CHECK (retry_delay_minutes >= 1),
  daily_call_limit integer NOT NULL DEFAULT 200 CHECK (daily_call_limit >= 1),
  qualification_script text,
  booking_enabled boolean NOT NULL DEFAULT true,
  crm_sync_enabled boolean NOT NULL DEFAULT true,
  form_capture_enabled boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outbound_campaigns_workspace_status
  ON public.outbound_voice_campaigns(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_outbound_campaigns_workspace_created
  ON public.outbound_voice_campaigns(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.outbound_campaign_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  campaign_id uuid NOT NULL REFERENCES public.outbound_voice_campaigns(id) ON DELETE CASCADE,
  contact_id uuid,
  full_name text,
  company text,
  phone text NOT NULL,
  email text,
  timezone text,
  lead_source text,
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'queued', 'attempted', 'connected', 'qualified', 'booked', 'not_interested', 'do_not_call', 'failed')),
  lead_score integer,
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  call_attempts integer NOT NULL DEFAULT 0,
  last_call_at timestamptz,
  next_call_at timestamptz,
  last_call_status text,
  do_not_call boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(campaign_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_outbound_leads_campaign_stage
  ON public.outbound_campaign_leads(campaign_id, stage);
CREATE INDEX IF NOT EXISTS idx_outbound_leads_campaign_next_call
  ON public.outbound_campaign_leads(campaign_id, next_call_at);
CREATE INDEX IF NOT EXISTS idx_outbound_leads_workspace_phone
  ON public.outbound_campaign_leads(workspace_id, phone);

CREATE TABLE IF NOT EXISTS public.outbound_campaign_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  campaign_id uuid NOT NULL REFERENCES public.outbound_voice_campaigns(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.outbound_campaign_leads(id) ON DELETE SET NULL,
  call_sid text,
  booked_by_agent_id uuid,
  customer_name text,
  customer_phone text,
  customer_email text,
  start_time timestamptz NOT NULL,
  end_time timestamptz,
  title text,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'cancelled', 'rescheduled', 'completed')),
  calendar_event_id text,
  crm_record_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outbound_appointments_campaign_start
  ON public.outbound_campaign_appointments(campaign_id, start_time);

ALTER TABLE public.voice_call_logs
  ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.outbound_voice_campaigns(id) ON DELETE SET NULL;

ALTER TABLE public.voice_call_logs
  ADD COLUMN IF NOT EXISTS lead_id uuid REFERENCES public.outbound_campaign_leads(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_voice_call_logs_campaign_id
  ON public.voice_call_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_voice_call_logs_lead_id
  ON public.voice_call_logs(lead_id);

ALTER TABLE public.outbound_voice_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_campaign_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_campaign_appointments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_voice_campaigns' AND policyname = 'outbound_campaigns_select'
  ) THEN
    CREATE POLICY outbound_campaigns_select
      ON public.outbound_voice_campaigns
      FOR SELECT
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_campaigns' AND policyname = 'outbound_campaigns_mutate'
  ) THEN
    -- no-op guard for typo-prone legacy policy name
    NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_voice_campaigns' AND policyname = 'outbound_campaigns_mutate'
  ) THEN
    CREATE POLICY outbound_campaigns_mutate
      ON public.outbound_voice_campaigns
      FOR ALL
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      )
      WITH CHECK (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_campaign_leads' AND policyname = 'outbound_leads_select'
  ) THEN
    CREATE POLICY outbound_leads_select
      ON public.outbound_campaign_leads
      FOR SELECT
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_campaign_leads' AND policyname = 'outbound_leads_mutate'
  ) THEN
    CREATE POLICY outbound_leads_mutate
      ON public.outbound_campaign_leads
      FOR ALL
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      )
      WITH CHECK (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_campaign_appointments' AND policyname = 'outbound_appointments_select'
  ) THEN
    CREATE POLICY outbound_appointments_select
      ON public.outbound_campaign_appointments
      FOR SELECT
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'outbound_campaign_appointments' AND policyname = 'outbound_appointments_mutate'
  ) THEN
    CREATE POLICY outbound_appointments_mutate
      ON public.outbound_campaign_appointments
      FOR ALL
      USING (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      )
      WITH CHECK (
        workspace_id IN (
          SELECT wm.workspace_id FROM public.workspace_members wm WHERE wm.user_id = auth.uid()
        )
      );
  END IF;
END $$;

COMMIT;
