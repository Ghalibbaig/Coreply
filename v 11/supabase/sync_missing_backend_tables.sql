-- ============================================================================
-- Sync missing backend tables referenced by code
-- Applied to project_ref: tuilozzaemzsnzfxglhq
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  user_id uuid,
  agent_id uuid,
  action text NOT NULL,
  status text NOT NULL,
  cost_credits integer DEFAULT 1,
  metadata jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid UNIQUE,
  plan text DEFAULT 'free',
  plan_expiry timestamptz,
  stripe_subscription_id text,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  provider text NOT NULL,
  status text DEFAULT 'active',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_sync timestamptz,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(workspace_id, provider)
);

CREATE TABLE IF NOT EXISTS public.incoming_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  provider text NOT NULL,
  "from" text NOT NULL,
  body text NOT NULL,
  media_url text,
  provider_message_id text,
  processed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gemini_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  agent_id uuid,
  user_id uuid,
  model text,
  config jsonb,
  status text DEFAULT 'active',
  token_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '24 hours'),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.gemini_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid,
  user_message text,
  assistant_message text,
  tokens_used integer,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_llm_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  provider text NOT NULL,
  model_name text NOT NULL,
  api_key_encrypted text NOT NULL,
  config_encrypted text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(workspace_id, provider)
);

CREATE TABLE IF NOT EXISTS public.workspace_channel_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  channel_type text NOT NULL,
  display_name text NOT NULL,
  credentials_encrypted text NOT NULL,
  phone_number text,
  webhook_url text,
  is_active boolean DEFAULT true,
  is_verified boolean DEFAULT false,
  config_metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(workspace_id, channel_type, phone_number)
);

CREATE TABLE IF NOT EXISTS public.workspace_voice_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  voice_provider text NOT NULL,
  voice_credentials_encrypted text NOT NULL,
  voice_settings jsonb DEFAULT '{}'::jsonb,
  greeting_message text,
  system_prompt text,
  forward_to_human_number text,
  business_hours jsonb,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(workspace_id, voice_provider)
);

CREATE TABLE IF NOT EXISTS public.voice_call_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  agent_id uuid,
  provider text,
  call_id text,
  from_number text,
  to_number text,
  duration_seconds integer,
  status text,
  transcript text,
  recording_url text,
  metadata jsonb,
  created_at timestamptz DEFAULT now(),
  ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  contact_id uuid,
  channel text,
  status text DEFAULT 'open',
  assigned_agent_id uuid,
  last_message_at timestamptz,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.webhook_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  provider text,
  payload jsonb NOT NULL,
  status text DEFAULT 'pending',
  attempts integer DEFAULT 0,
  last_error text,
  next_retry_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  provider text,
  event_type text,
  payload jsonb NOT NULL,
  processed boolean DEFAULT false,
  error text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_usage_logs_workspace_created_at ON public.usage_logs(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_workspace_plans_workspace_id ON public.workspace_plans(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_integrations_workspace_provider ON public.workspace_integrations(workspace_id, provider);
CREATE INDEX IF NOT EXISTS idx_incoming_messages_workspace_processed ON public.incoming_messages(workspace_id, processed);
CREATE INDEX IF NOT EXISTS idx_gemini_sessions_workspace ON public.gemini_sessions(workspace_id);
CREATE INDEX IF NOT EXISTS idx_gemini_messages_session ON public.gemini_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_workspace_llm_configs_workspace ON public.workspace_llm_configs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_channel_configs_workspace ON public.workspace_channel_configs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_voice_settings_workspace ON public.workspace_voice_settings(workspace_id);
CREATE INDEX IF NOT EXISTS idx_voice_call_logs_workspace_created ON public.voice_call_logs(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_conversations_workspace_updated ON public.conversations(workspace_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_webhook_queue_status_retry ON public.webhook_queue(status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_workspace_processed ON public.webhook_events(workspace_id, processed);
