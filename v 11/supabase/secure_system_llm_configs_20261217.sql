-- Platform-wide LLM keys saved from Admin → API Keys.
-- The API server reads and writes this table with the service role, which
-- bypasses RLS. No browser client may read it, so RLS is enabled with no
-- policies and direct grants are removed.
-- Run once in the Supabase SQL editor before saving a platform key.

CREATE TABLE IF NOT EXISTS public.system_llm_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL UNIQUE
    CHECK (provider IN ('openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter')),
  model_name text NOT NULL,
  api_key_encrypted text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.system_llm_configs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  existing record;
BEGIN
  FOR existing IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'system_llm_configs'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.system_llm_configs', existing.policyname);
  END LOOP;
END $$;

REVOKE ALL ON public.system_llm_configs FROM anon, authenticated;
