-- Migration: workspace_usage_tracking_and_rate_limiting
-- Date: 2026-02-26
-- Purpose:
--   1. Create workspace_usage table (per-workspace monthly counters)
--   2. Add machine-readable plan_limits to billing_plans
--   3. RLS policies on workspace_usage
--   4. Trigger on usage_logs to auto-increment counters
--   5. RPC get_workspace_usage_with_limits(workspace_id)
--   6. RPC get_all_workspaces_usage() for admin view

-- 1. workspace_usage table
CREATE TABLE IF NOT EXISTS public.workspace_usage (
  id                  uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id        uuid        NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  period_start        date        NOT NULL DEFAULT date_trunc('month', now())::date,
  messages_used       integer     NOT NULL DEFAULT 0,
  voice_minutes_used  integer     NOT NULL DEFAULT 0,
  storage_bytes_used  bigint      NOT NULL DEFAULT 0,
  api_calls_used      integer     NOT NULL DEFAULT 0,
  updated_at          timestamptz DEFAULT now(),
  UNIQUE(workspace_id, period_start)
);

-- 2. Add plan_limits JSON column to billing_plans
ALTER TABLE public.billing_plans
  ADD COLUMN IF NOT EXISTS plan_limits jsonb DEFAULT '{}'::jsonb;

-- 3. Upsert plan limits
INSERT INTO public.billing_plans (id, name, price, features, cta, plan_limits) VALUES
  ('free',     'Free',       '$0',   ARRAY['2 Agents','1 Workspace','1,000 Messages/mo','Basic Support'],          'Get Started', '{"max_agents":2,"max_messages_per_month":1000,"max_voice_minutes":0,"max_storage_mb":500,"max_api_calls_per_month":5000,"max_workspaces":1}'),
  ('starter',  'Starter',    '$29',  ARRAY['2 Agents','1 Workspace','5,000 Messages/mo','Basic Support'],          'Choose Plan', '{"max_agents":2,"max_messages_per_month":5000,"max_voice_minutes":0,"max_storage_mb":1024,"max_api_calls_per_month":10000,"max_workspaces":1}'),
  ('pro',      'Pro',        '$99',  ARRAY['10 Agents','5 Workspaces','50,000 Messages/mo','Priority Support'],    'Choose Plan', '{"max_agents":10,"max_messages_per_month":50000,"max_voice_minutes":300,"max_storage_mb":10240,"max_api_calls_per_month":200000,"max_workspaces":5}'),
  ('agency',   'Agency',     '$299', ARRAY['Unlimited Agents','Unlimited Workspaces','Unlimited Messages','White Label'], 'Contact Sales', '{"max_agents":-1,"max_messages_per_month":-1,"max_voice_minutes":-1,"max_storage_mb":-1,"max_api_calls_per_month":-1,"max_workspaces":-1}'),
  ('enterprise','Enterprise','Custom',ARRAY['Everything in Agency','Dedicated Support','SLA','Custom Integrations'],'Contact Sales','{"max_agents":-1,"max_messages_per_month":-1,"max_voice_minutes":-1,"max_storage_mb":-1,"max_api_calls_per_month":-1,"max_workspaces":-1}')
ON CONFLICT (id) DO UPDATE
  SET plan_limits = EXCLUDED.plan_limits,
      name        = EXCLUDED.name,
      price       = EXCLUDED.price;

-- 4. RLS
ALTER TABLE public.workspace_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wu_select_member" ON public.workspace_usage;
DROP POLICY IF EXISTS "wu_all_service"   ON public.workspace_usage;

CREATE POLICY "wu_select_member" ON public.workspace_usage
  FOR SELECT TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "wu_all_service" ON public.workspace_usage
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 5. Trigger: auto-increment on usage_logs insert
CREATE OR REPLACE FUNCTION public.on_usage_log_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_period date := date_trunc('month', now())::date; v_minutes integer;
BEGIN
  IF NEW.workspace_id IS NULL OR NEW.status != 'success' THEN RETURN NEW; END IF;
  -- API calls (always)
  INSERT INTO public.workspace_usage (workspace_id, period_start, api_calls_used)
    VALUES (NEW.workspace_id, v_period, 1)
    ON CONFLICT (workspace_id, period_start)
    DO UPDATE SET api_calls_used = workspace_usage.api_calls_used + 1, updated_at = now();
  -- Messages
  IF NEW.action IN ('gemini_chat','chat_message','whatsapp_send','facebook_send','instagram_send','telegram_send','email_send') THEN
    INSERT INTO public.workspace_usage (workspace_id, period_start, messages_used)
      VALUES (NEW.workspace_id, v_period, 1)
      ON CONFLICT (workspace_id, period_start)
      DO UPDATE SET messages_used = workspace_usage.messages_used + 1, updated_at = now();
  END IF;
  -- Voice minutes
  IF NEW.action = 'gemini_session' AND NEW.metadata ? 'duration_minutes' THEN
    v_minutes := (NEW.metadata->>'duration_minutes')::integer;
    IF v_minutes > 0 THEN
      INSERT INTO public.workspace_usage (workspace_id, period_start, voice_minutes_used)
        VALUES (NEW.workspace_id, v_period, v_minutes)
        ON CONFLICT (workspace_id, period_start)
        DO UPDATE SET voice_minutes_used = workspace_usage.voice_minutes_used + v_minutes, updated_at = now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_usage_log_counters ON public.usage_logs;
CREATE TRIGGER trg_usage_log_counters
  AFTER INSERT ON public.usage_logs
  FOR EACH ROW EXECUTE FUNCTION public.on_usage_log_insert();

-- 6. RPC: single workspace usage + limits
CREATE OR REPLACE FUNCTION public.get_workspace_usage_with_limits(p_workspace_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_result jsonb; v_period date := date_trunc('month', now())::date; v_plan_id text;
BEGIN
  SELECT COALESCE(wp.plan, w.plan_id, 'starter') INTO v_plan_id
    FROM public.workspaces w
    LEFT JOIN public.workspace_plans wp ON wp.workspace_id = p_workspace_id AND wp.status = 'active'
    WHERE w.id = p_workspace_id LIMIT 1;
  SELECT jsonb_build_object(
    'workspace_id', p_workspace_id, 'period_start', v_period,
    'messages_used', COALESCE(wu.messages_used, 0),
    'voice_minutes_used', COALESCE(wu.voice_minutes_used, 0),
    'storage_bytes_used', COALESCE(wu.storage_bytes_used, 0),
    'api_calls_used', COALESCE(wu.api_calls_used, 0),
    'agents_count', (SELECT COUNT(*) FROM public.agents WHERE workspace_id = p_workspace_id),
    'plan_id', v_plan_id,
    'plan_limits', COALESCE(bp.plan_limits, '{"max_agents":2,"max_messages_per_month":1000,"max_voice_minutes":0,"max_storage_mb":500,"max_api_calls_per_month":5000,"max_workspaces":1}'::jsonb)
  ) INTO v_result
  FROM public.workspaces w
  LEFT JOIN public.billing_plans bp ON bp.id = v_plan_id
  LEFT JOIN public.workspace_usage wu ON wu.workspace_id = p_workspace_id AND wu.period_start = v_period
  WHERE w.id = p_workspace_id;
  RETURN COALESCE(v_result, '{}'::jsonb);
END;
$$;

-- 7. RPC: admin — all workspaces usage summary
CREATE OR REPLACE FUNCTION public.get_all_workspaces_usage()
RETURNS TABLE (
  workspace_id uuid, workspace_name text, plan_id text,
  messages_used integer, voice_minutes_used integer, api_calls_used integer,
  agents_count bigint, period_start date,
  max_messages integer, max_voice_minutes integer, max_agents integer
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_period date := date_trunc('month', now())::date;
BEGIN RETURN QUERY
  SELECT w.id, w.name, COALESCE(wp.plan, w.plan_id, 'starter'),
    COALESCE(wu.messages_used, 0), COALESCE(wu.voice_minutes_used, 0), COALESCE(wu.api_calls_used, 0),
    (SELECT COUNT(*) FROM public.agents a WHERE a.workspace_id = w.id),
    v_period,
    COALESCE((bp.plan_limits->>'max_messages_per_month')::integer, 1000),
    COALESCE((bp.plan_limits->>'max_voice_minutes')::integer, 0),
    COALESCE((bp.plan_limits->>'max_agents')::integer, 2)
  FROM public.workspaces w
  LEFT JOIN public.workspace_plans wp ON wp.workspace_id = w.id AND wp.status = 'active'
  LEFT JOIN public.billing_plans bp ON bp.id = COALESCE(wp.plan, w.plan_id, 'starter')
  LEFT JOIN public.workspace_usage wu ON wu.workspace_id = w.id AND wu.period_start = v_period
  ORDER BY COALESCE(wu.messages_used, 0) DESC;
END;
$$;
