-- ============================================================================
-- Agent Builder Complete Schema Fix
-- Run in Supabase SQL Editor (idempotent — safe to re-run)
-- Fixes:
--   1. Core tables that exist in code but have no migration file
--   2. Missing columns on inbox_conversations, agents, workspaces
--   3. agent_knowledge_sources + agent_faqs normalized tables
--   4. usage_events view (AnalyticsTab compat layer)
--   5. RLS policies for all new tables
-- ============================================================================

-- ── 1. WORKSPACES missing columns ──────────────────────────────────────────
ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS plan_id       text        DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS is_active     boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS logo_url      text,
  ADD COLUMN IF NOT EXISTS accent_color  text,
  ADD COLUMN IF NOT EXISTS custom_domain text,
  ADD COLUMN IF NOT EXISTS domain_verified boolean   DEFAULT false,
  ADD COLUMN IF NOT EXISTS widget_theme  text        DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS chatbot_header  text,
  ADD COLUMN IF NOT EXISTS chatbot_greeting text,
  ADD COLUMN IF NOT EXISTS created_at    timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at    timestamptz DEFAULT now();

-- ── 2. AGENTS missing columns ──────────────────────────────────────────────
ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS is_active     boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS role          text,
  ADD COLUMN IF NOT EXISTS channels      jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS created_at    timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at    timestamptz DEFAULT now();

-- Sync is_active from status for AnalyticsTab backward compat
UPDATE public.agents SET is_active = (status = 'Live') WHERE is_active IS NULL;

-- ── 3. BILLING PLANS base table ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.billing_plans (
  id          text        PRIMARY KEY,
  name        text        NOT NULL,
  price       text        NOT NULL,
  features    text[]      DEFAULT '{}'::text[],
  cta         text        DEFAULT 'Get Started',
  plan_limits jsonb       DEFAULT '{}'::jsonb,
  is_active   boolean     DEFAULT true,
  created_at  timestamptz DEFAULT now()
);

-- Seed default plans (idempotent)
INSERT INTO public.billing_plans (id, name, price, features, cta, plan_limits) VALUES
  ('free',      'Free',       '$0',    ARRAY['2 Agents','1 Workspace','1,000 Messages/mo','Community Support'],    'Get Started', '{"max_agents":2,"max_messages_per_month":1000,"max_voice_minutes":0,"max_storage_mb":500,"max_api_calls_per_month":5000,"max_workspaces":1}'),
  ('starter',   'Starter',    '$29',   ARRAY['5 Agents','1 Workspace','10,000 Messages/mo','Email Support'],       'Choose Plan', '{"max_agents":5,"max_messages_per_month":10000,"max_voice_minutes":60,"max_storage_mb":2048,"max_api_calls_per_month":25000,"max_workspaces":1}'),
  ('pro',       'Pro',        '$99',   ARRAY['20 Agents','5 Workspaces','50,000 Messages/mo','Priority Support'],  'Choose Plan', '{"max_agents":20,"max_messages_per_month":50000,"max_voice_minutes":300,"max_storage_mb":10240,"max_api_calls_per_month":200000,"max_workspaces":5}'),
  ('agency',    'Agency',     '$299',  ARRAY['Unlimited Agents','Unlimited Workspaces','Unlimited Messages','White Label'], 'Contact Sales', '{"max_agents":-1,"max_messages_per_month":-1,"max_voice_minutes":-1,"max_storage_mb":-1,"max_api_calls_per_month":-1,"max_workspaces":-1}'),
  ('enterprise','Enterprise', 'Custom',ARRAY['Everything in Agency','Dedicated Support','SLA','Custom Integrations'], 'Contact Sales','{"max_agents":-1,"max_messages_per_month":-1,"max_voice_minutes":-1,"max_storage_mb":-1,"max_api_calls_per_month":-1,"max_workspaces":-1}')
ON CONFLICT (id) DO UPDATE
  SET name        = EXCLUDED.name,
      price       = EXCLUDED.price,
      features    = EXCLUDED.features,
      cta         = EXCLUDED.cta,
      plan_limits = EXCLUDED.plan_limits;

-- ── 4. AGENT TEMPLATES base table ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agent_templates (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  description text,
  category    text        DEFAULT 'Custom',
  icon        text        DEFAULT 'support',
  config      jsonb       DEFAULT '{}'::jsonb,
  is_active   boolean     DEFAULT true,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE public.agent_templates
  ADD COLUMN IF NOT EXISTS is_active   boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS config      jsonb       DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS category    text        DEFAULT 'Custom',
  ADD COLUMN IF NOT EXISTS icon        text        DEFAULT 'support',
  ADD COLUMN IF NOT EXISTS created_at  timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at  timestamptz DEFAULT now();

ALTER TABLE public.agent_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_templates_public_read" ON public.agent_templates;
CREATE POLICY "agent_templates_public_read"
  ON public.agent_templates FOR SELECT TO authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "agent_templates_admin_write" ON public.agent_templates;
CREATE POLICY "agent_templates_admin_write"
  ON public.agent_templates FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ── 5. AVATAR GALLERY base table ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.avatar_gallery (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  url        text        NOT NULL,
  name       text,
  category   text        DEFAULT 'general',
  is_active  boolean     DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.avatar_gallery
  ADD COLUMN IF NOT EXISTS is_active  boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS category   text        DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.avatar_gallery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "avatar_gallery_public_read" ON public.avatar_gallery;
CREATE POLICY "avatar_gallery_public_read"
  ON public.avatar_gallery FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "avatar_gallery_admin_write" ON public.avatar_gallery;
CREATE POLICY "avatar_gallery_admin_write"
  ON public.avatar_gallery FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ── 6. INBOX CONVERSATIONS base table + all missing columns ────────────────
CREATE TABLE IF NOT EXISTS public.inbox_conversations (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         uuid        REFERENCES public.workspaces(id) ON DELETE CASCADE,
  agent_id             uuid        REFERENCES public.agents(id) ON DELETE SET NULL,
  contact_id           uuid,
  contact_name         text        DEFAULT 'Visitor',
  contact_avatar       text,
  contact_email        text,
  contact_phone        text,
  channel              text        NOT NULL DEFAULT 'web',
  status               text        NOT NULL DEFAULT 'open',
  priority             text        DEFAULT 'Medium',
  assigned_to          uuid,
  last_message_preview text,
  unread               boolean     DEFAULT false,
  ai_enabled           boolean     DEFAULT true,
  tags                 text[]      DEFAULT '{}'::text[],
  notes                text,
  phone                text,
  email                text,
  location             text,
  sla_due              bigint,
  title                text,
  metadata             jsonb       DEFAULT '{}'::jsonb,
  created_at           timestamptz DEFAULT now(),
  updated_at           timestamptz DEFAULT now()
);

-- Add any missing columns to existing inbox_conversations tables
ALTER TABLE public.inbox_conversations
  ADD COLUMN IF NOT EXISTS contact_email        text,
  ADD COLUMN IF NOT EXISTS contact_phone        text,
  ADD COLUMN IF NOT EXISTS contact_avatar       text,
  ADD COLUMN IF NOT EXISTS priority             text    DEFAULT 'Medium',
  ADD COLUMN IF NOT EXISTS assigned_to          uuid,
  ADD COLUMN IF NOT EXISTS ai_enabled           boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS tags                 text[]  DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS notes                text,
  ADD COLUMN IF NOT EXISTS phone                text,
  ADD COLUMN IF NOT EXISTS email                text,
  ADD COLUMN IF NOT EXISTS location             text,
  ADD COLUMN IF NOT EXISTS sla_due              bigint,
  ADD COLUMN IF NOT EXISTS title                text,
  ADD COLUMN IF NOT EXISTS metadata             jsonb   DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at           timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS unread               boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_inbox_convs_workspace ON public.inbox_conversations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_inbox_convs_agent     ON public.inbox_conversations(agent_id);
CREATE INDEX IF NOT EXISTS idx_inbox_convs_status    ON public.inbox_conversations(status);
CREATE INDEX IF NOT EXISTS idx_inbox_convs_updated   ON public.inbox_conversations(updated_at DESC);

ALTER TABLE public.inbox_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inbox_conversations_workspace_select" ON public.inbox_conversations;
DROP POLICY IF EXISTS "inbox_conversations_workspace_insert" ON public.inbox_conversations;
DROP POLICY IF EXISTS "inbox_conversations_workspace_update" ON public.inbox_conversations;
DROP POLICY IF EXISTS "inbox_conversations_workspace_delete" ON public.inbox_conversations;
DROP POLICY IF EXISTS "inbox_conversations_workspace" ON public.inbox_conversations;

CREATE POLICY "inbox_conversations_workspace_select"
  ON public.inbox_conversations FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "inbox_conversations_workspace_insert"
  ON public.inbox_conversations FOR INSERT TO authenticated
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "inbox_conversations_workspace_update"
  ON public.inbox_conversations FOR UPDATE TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "inbox_conversations_anon_insert" ON public.inbox_conversations;
CREATE POLICY "inbox_conversations_anon_insert"
  ON public.inbox_conversations FOR INSERT TO anon
  WITH CHECK (workspace_id IS NOT NULL);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS inbox_conversations_updated_at ON public.inbox_conversations;
CREATE TRIGGER inbox_conversations_updated_at
  BEFORE UPDATE ON public.inbox_conversations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ── 7. INBOX MESSAGES base table ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.inbox_messages (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid        NOT NULL REFERENCES public.inbox_conversations(id) ON DELETE CASCADE,
  role            text        NOT NULL DEFAULT 'user',   -- 'user' | 'agent' | 'system'
  content         text        NOT NULL DEFAULT '',
  type            text        DEFAULT 'text',           -- 'text' | 'note' | 'file'
  metadata        jsonb       DEFAULT '{}'::jsonb,
  created_at      timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inbox_msgs_conversation ON public.inbox_messages(conversation_id, created_at);

ALTER TABLE public.inbox_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inbox_messages_workspace_select" ON public.inbox_messages;
DROP POLICY IF EXISTS "inbox_messages_workspace_insert" ON public.inbox_messages;
DROP POLICY IF EXISTS "inbox_messages_workspace_update" ON public.inbox_messages;
DROP POLICY IF EXISTS "inbox_messages_workspace_delete" ON public.inbox_messages;
DROP POLICY IF EXISTS "inbox_messages_workspace" ON public.inbox_messages;

CREATE POLICY "inbox_messages_workspace_select"
  ON public.inbox_messages FOR SELECT TO authenticated
  USING (
    conversation_id IN (
      SELECT id FROM public.inbox_conversations
      WHERE workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "inbox_messages_workspace_insert"
  ON public.inbox_messages FOR INSERT TO authenticated
  WITH CHECK (
    conversation_id IN (
      SELECT id FROM public.inbox_conversations
      WHERE workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "inbox_messages_workspace_update"
  ON public.inbox_messages FOR UPDATE TO authenticated
  USING (
    conversation_id IN (
      SELECT id FROM public.inbox_conversations
      WHERE workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
    )
  )
  WITH CHECK (
    conversation_id IN (
      SELECT id FROM public.inbox_conversations
      WHERE workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "inbox_messages_anon_insert" ON public.inbox_messages;
CREATE POLICY "inbox_messages_anon_insert"
  ON public.inbox_messages FOR INSERT TO anon
  WITH CHECK (conversation_id IS NOT NULL);

-- ── 8. CALENDAR EVENTS base table ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid,
  agent_id        uuid        REFERENCES public.agents(id) ON DELETE SET NULL,
  conversation_id uuid,
  contact_name    text,
  contact_email   text,
  contact_phone   text,
  title           text        NOT NULL DEFAULT 'Appointment',
  start_time      timestamptz,
  end_time        timestamptz,
  date            text,
  time            text,
  notes           text,
  status          text        DEFAULT 'scheduled',     -- 'scheduled'|'confirmed'|'cancelled'|'completed'
  metadata        jsonb       DEFAULT '{}'::jsonb,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS agent_id        uuid     REFERENCES public.agents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS workspace_id    uuid,
  ADD COLUMN IF NOT EXISTS contact_phone   text,
  ADD COLUMN IF NOT EXISTS status          text     DEFAULT 'scheduled',
  ADD COLUMN IF NOT EXISTS metadata        jsonb    DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at      timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_calendar_workspace ON public.calendar_events(workspace_id);
CREATE INDEX IF NOT EXISTS idx_calendar_agent     ON public.calendar_events(agent_id);
CREATE INDEX IF NOT EXISTS idx_calendar_date      ON public.calendar_events(start_time);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "calendar_events_workspace_select" ON public.calendar_events;
DROP POLICY IF EXISTS "calendar_events_workspace_insert" ON public.calendar_events;
DROP POLICY IF EXISTS "calendar_events_workspace_update" ON public.calendar_events;
DROP POLICY IF EXISTS "calendar_events_workspace_delete" ON public.calendar_events;
DROP POLICY IF EXISTS "calendar_events_workspace" ON public.calendar_events;

CREATE POLICY "calendar_events_workspace_select"
  ON public.calendar_events FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "calendar_events_workspace_insert"
  ON public.calendar_events FOR INSERT TO authenticated
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "calendar_events_workspace_update"
  ON public.calendar_events FOR UPDATE TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "calendar_events_anon_insert" ON public.calendar_events;
CREATE POLICY "calendar_events_anon_insert"
  ON public.calendar_events FOR INSERT TO anon
  WITH CHECK (workspace_id IS NOT NULL AND title IS NOT NULL);

-- ── 9. TASKS base table ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tasks (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid        REFERENCES public.workspaces(id) ON DELETE CASCADE,
  agent_id     uuid        REFERENCES public.agents(id) ON DELETE SET NULL,
  contact_id   uuid,
  title        text        NOT NULL,
  description  text,
  status       text        DEFAULT 'pending',   -- 'pending'|'in_progress'|'done'|'cancelled'
  priority     text        DEFAULT 'Medium',
  due_date     timestamptz,
  assigned_to  uuid,
  metadata     jsonb       DEFAULT '{}'::jsonb,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace ON public.tasks(workspace_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status    ON public.tasks(status);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tasks_workspace" ON public.tasks;
CREATE POLICY "tasks_workspace"
  ON public.tasks FOR ALL TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

-- ── 10. FORMS base table ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.forms (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid        REFERENCES public.workspaces(id) ON DELETE CASCADE,
  agent_id     uuid        REFERENCES public.agents(id) ON DELETE SET NULL,
  name         text        NOT NULL,
  description  text,
  fields       jsonb       DEFAULT '[]'::jsonb,
  submissions  integer     DEFAULT 0,
  is_active    boolean     DEFAULT true,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

ALTER TABLE public.forms
  ADD COLUMN IF NOT EXISTS is_active   boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS submissions integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fields      jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at  timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_forms_workspace ON public.forms(workspace_id);

ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "forms_workspace" ON public.forms;
CREATE POLICY "forms_workspace"
  ON public.forms FOR ALL TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "forms_anon_insert" ON public.forms;
-- Forms are managed by authenticated workspace members; no anonymous creation policy.

-- ── 10b. FORM SUBMISSIONS base table ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.form_submissions (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid        NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  form_id       uuid        NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  source        text        DEFAULT 'widget',
  submitter     text,
  payload       jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_form_submissions_workspace ON public.form_submissions(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_form_submissions_form      ON public.form_submissions(form_id, created_at DESC);

ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "form_submissions_workspace_select" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_workspace_insert" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_workspace_delete" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_anon_insert" ON public.form_submissions;

CREATE POLICY "form_submissions_workspace_select"
  ON public.form_submissions FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_workspace_insert"
  ON public.form_submissions FOR INSERT TO authenticated
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_workspace_delete"
  ON public.form_submissions FOR DELETE TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_anon_insert"
  ON public.form_submissions FOR INSERT TO anon
  WITH CHECK (
    workspace_id IS NOT NULL
    AND form_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.forms f
      WHERE f.id = form_submissions.form_id
        AND f.workspace_id = form_submissions.workspace_id
        AND COALESCE(f.is_active, false) = true
    )
  );

CREATE OR REPLACE FUNCTION public.on_form_submission_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.forms
  SET submissions = COALESCE(submissions, 0) + 1,
      updated_at = now()
  WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS form_submissions_counter_insert ON public.form_submissions;
CREATE TRIGGER form_submissions_counter_insert
  AFTER INSERT ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.on_form_submission_insert();

CREATE OR REPLACE FUNCTION public.on_form_submission_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.forms
  SET submissions = GREATEST(COALESCE(submissions, 1) - 1, 0),
      updated_at = now()
  WHERE id = OLD.form_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS form_submissions_counter_delete ON public.form_submissions;
CREATE TRIGGER form_submissions_counter_delete
  AFTER DELETE ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.on_form_submission_delete();

-- ── 11. AUTOMATIONS base table ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.automations (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid        REFERENCES public.workspaces(id) ON DELETE CASCADE,
  agent_id      uuid        REFERENCES public.agents(id) ON DELETE SET NULL,
  name          text        NOT NULL,
  trigger       text,
  action        text,
  trigger_type  text,
  conditions    jsonb       DEFAULT '[]'::jsonb,
  actions       jsonb       DEFAULT '[]'::jsonb,
  flow_nodes    jsonb       DEFAULT '[]'::jsonb,
  flow_edges    jsonb       DEFAULT '[]'::jsonb,
  flow_version  text,
  active        boolean     DEFAULT true,
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

ALTER TABLE public.automations
  ADD COLUMN IF NOT EXISTS active       boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS trigger_type text,
  ADD COLUMN IF NOT EXISTS conditions   jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS actions      jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_nodes   jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_edges   jsonb       DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_version text,
  ADD COLUMN IF NOT EXISTS updated_at   timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_automations_workspace ON public.automations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_automations_agent     ON public.automations(agent_id);

ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automations_workspace" ON public.automations;
CREATE POLICY "automations_workspace"
  ON public.automations FOR ALL TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

-- ── 12. AGENT KNOWLEDGE SOURCES normalized table ───────────────────────────
CREATE TABLE IF NOT EXISTS public.agent_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  config_snapshot jsonb NOT NULL,
  label text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE (agent_id, version_number)
);

ALTER TABLE public.agent_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_versions_workspace_select" ON public.agent_versions;
DROP POLICY IF EXISTS "agent_versions_workspace_insert" ON public.agent_versions;

CREATE POLICY "agent_versions_workspace_select"
  ON public.agent_versions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.agents a
      JOIN public.workspace_members wm ON wm.workspace_id = a.workspace_id
      WHERE a.id = agent_versions.agent_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY "agent_versions_workspace_insert"
  ON public.agent_versions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.agents a
      JOIN public.workspace_members wm ON wm.workspace_id = a.workspace_id
      WHERE a.id = agent_versions.agent_id
        AND wm.user_id = auth.uid()
    )
  );

-- ── 12. AGENT KNOWLEDGE SOURCES normalized table ───────────────────────────
-- Currently agent knowledge is stored in agents.config.knowledgeSources[]
-- This normalized table allows per-item operations, search, and size tracking.
-- The agent builder should write here AND update agents.config for compat.
CREATE TABLE IF NOT EXISTS public.agent_knowledge_sources (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id     uuid        NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  workspace_id uuid        REFERENCES public.workspaces(id) ON DELETE CASCADE,
  type         text        NOT NULL DEFAULT 'url',  -- 'url'|'file'|'text'
  name         text        NOT NULL,
  content      text,                                -- scraped/extracted content
  file_url     text,                                -- for file type
  file_size    integer,
  status       text        DEFAULT 'ready',         -- 'ready'|'loading'|'error'
  error        text,
  metadata     jsonb       DEFAULT '{}'::jsonb,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_agent     ON public.agent_knowledge_sources(agent_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_workspace ON public.agent_knowledge_sources(workspace_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_type      ON public.agent_knowledge_sources(type);

ALTER TABLE public.agent_knowledge_sources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "knowledge_sources_workspace" ON public.agent_knowledge_sources;
CREATE POLICY "knowledge_sources_workspace"
  ON public.agent_knowledge_sources FOR ALL TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

-- ── 13. AGENT FAQS normalized table ────────────────────────────────────────
-- Currently stored in agents.config.faqs[] — normalized for better management.
CREATE TABLE IF NOT EXISTS public.agent_faqs (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id   uuid        NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  workspace_id uuid      REFERENCES public.workspaces(id) ON DELETE CASCADE,
  question   text        NOT NULL,
  answer     text        NOT NULL,
  category   text,
  sort_order integer     DEFAULT 0,
  is_active  boolean     DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faqs_agent     ON public.agent_faqs(agent_id);
CREATE INDEX IF NOT EXISTS idx_faqs_workspace ON public.agent_faqs(workspace_id);

ALTER TABLE public.agent_faqs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_faqs_workspace" ON public.agent_faqs;
CREATE POLICY "agent_faqs_workspace"
  ON public.agent_faqs FOR ALL TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

-- ── 14. USAGE EVENTS view (AnalyticsTab compat) ────────────────────────────
-- AnalyticsTab queries usage_events.cost_usd but the real table is
-- usage_logs.cost_credits. This view maps them so AnalyticsTab works without
-- any frontend code change.
CREATE OR REPLACE VIEW public.usage_events WITH (security_invoker = true) AS
  SELECT
    id,
    workspace_id,
    user_id,
    agent_id,
    action,
    status,
    -- Convert credits to estimated USD: 1 credit ≈ $0.0001
    (cost_credits * 0.0001)::numeric(12, 6) AS cost_usd,
    cost_credits,
    metadata,
    created_at
  FROM public.usage_logs;

-- Grant SELECT on the view to authenticated users (RLS from usage_logs applies)
GRANT SELECT ON public.usage_events TO authenticated;

-- ── 15. Trigger: auto-sync agents.is_active from status ────────────────────
CREATE OR REPLACE FUNCTION public.sync_agent_is_active()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  NEW.is_active = (NEW.status = 'Live');
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agents_sync_is_active ON public.agents;
CREATE TRIGGER agents_sync_is_active
  BEFORE INSERT OR UPDATE OF status ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.sync_agent_is_active();

-- Run once to backfill existing rows
UPDATE public.agents SET is_active = (status = 'Live') WHERE true;

-- ── 16. Trigger: auto-version agent on Live publish ─────────────────────────
-- When an agent's status changes to 'Live', create an agent_version snapshot
CREATE OR REPLACE FUNCTION public.create_agent_version_on_publish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_max_version integer;
BEGIN
  -- Only fire when transitioning TO Live
  IF NEW.status = 'Live' AND (OLD.status IS DISTINCT FROM 'Live') THEN
    SELECT COALESCE(MAX(version_number), 0) INTO v_max_version
    FROM public.agent_versions
    WHERE agent_id = NEW.id;

    INSERT INTO public.agent_versions (agent_id, version_number, config_snapshot, label, created_by)
    VALUES (
      NEW.id,
      v_max_version + 1,
      NEW.config,
      'v' || (v_max_version + 1) || ' — Auto-snapshot on publish',
      auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agents_auto_version ON public.agents;
CREATE TRIGGER agents_auto_version
  AFTER UPDATE OF status ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.create_agent_version_on_publish();

-- ── 17. inbox_conversations — delete & anon-update policies ────────────────
-- These were in fix_deletions_rls.sql but scoped to authenticated/true
-- Replacing with workspace-scoped versions

DROP POLICY IF EXISTS "Authenticated users can delete conversations" ON public.inbox_conversations;
CREATE POLICY "inbox_conversations_delete"
  ON public.inbox_conversations FOR DELETE TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can delete messages" ON public.inbox_messages;
CREATE POLICY "inbox_messages_delete"
  ON public.inbox_messages FOR DELETE TO authenticated
  USING (
    conversation_id IN (
      SELECT id FROM public.inbox_conversations
      WHERE workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Authenticated users can delete events" ON public.calendar_events;
DROP POLICY IF EXISTS "Authenticated users can delete tasks" ON public.tasks;
DROP POLICY IF EXISTS "Authenticated users can delete forms" ON public.forms;
DROP POLICY IF EXISTS "Authenticated users can delete automations" ON public.automations;

-- ── 18. Contacts — ensure workspace_id column exists ──────────────────────
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS workspace_id   uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS assigned_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS company        text,
  ADD COLUMN IF NOT EXISTS location       text,
  ADD COLUMN IF NOT EXISTS status         text DEFAULT 'New',
  ADD COLUMN IF NOT EXISTS avatar         text,
  ADD COLUMN IF NOT EXISTS tags           text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS notes          text,
  ADD COLUMN IF NOT EXISTS updated_at     timestamptz DEFAULT now();

-- ── 19. Helpful indexes ─────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_agents_is_active       ON public.agents(workspace_id, is_active);
CREATE INDEX IF NOT EXISTS idx_agents_status          ON public.agents(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_contacts_workspace     ON public.contacts(workspace_id);
CREATE INDEX IF NOT EXISTS idx_automations_active     ON public.automations(workspace_id, active);
