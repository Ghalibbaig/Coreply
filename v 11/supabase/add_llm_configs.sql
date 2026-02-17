-- =====================================================
-- LLM Configuration Table (BYOK - Bring Your Own Key)
-- Users bring their own LLM API keys
-- Keys are encrypted at rest using AES-256-GCM
-- =====================================================

-- Create workspace_llm_configs table
CREATE TABLE IF NOT EXISTS workspace_llm_configs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Provider: openai, google, anthropic, mistral, groq, openrouter
  provider TEXT NOT NULL CHECK (provider IN ('openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter')),
  
  -- Model name (e.g., gpt-4o, gemini-2.0-flash-exp, claude-3-5-sonnet)
  model_name TEXT NOT NULL,
  
  -- Encrypted API key (NEVER stored in plain text!)
  -- Encrypted using AES-256-GCM in backend
  api_key_encrypted TEXT NOT NULL,
  
  -- Optional encrypted config (JSON)
  config_encrypted TEXT,
  
  -- Active flag (only one provider can be active at a time per workspace)
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Unique constraint: one config per provider per workspace
  UNIQUE(workspace_id, provider)
);

-- Index for fast lookups
CREATE INDEX idx_llm_configs_workspace ON workspace_llm_configs(workspace_id);
CREATE INDEX idx_llm_configs_active ON workspace_llm_configs(workspace_id, is_active) WHERE is_active = true;

-- Enable Row Level Security
ALTER TABLE workspace_llm_configs ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only access their workspace's LLM configs
CREATE POLICY "Users manage their workspace LLM configs"
  ON workspace_llm_configs
  FOR ALL
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Service role can access all (for backend operations)
CREATE POLICY "Service role full access"
  ON workspace_llm_configs
  FOR ALL
  TO service_role
  USING (true);

-- Add provider and model columns to gemini_messages for tracking
ALTER TABLE gemini_messages 
ADD COLUMN IF NOT EXISTS provider TEXT,
ADD COLUMN IF NOT EXISTS model TEXT,
ADD COLUMN IF NOT EXISTS tokens_used INTEGER;

-- Comment explaining the security model
COMMENT ON TABLE workspace_llm_configs IS 
'Stores user LLM API keys (encrypted). BYOK (Bring Your Own Key) model - users pay LLM providers directly.';

COMMENT ON COLUMN workspace_llm_configs.api_key_encrypted IS 
'API key encrypted using AES-256-GCM. Never stored or transmitted in plain text.';

-- =====================================================
-- Migration Notes:
-- =====================================================
-- 1. Run this SQL in Supabase SQL Editor
-- 2. Add LLM_KEY_ENCRYPTION_SECRET to backend .env (64 hex chars)
--    Generate with: openssl rand -hex 32
-- 3. Users will configure their LLM API keys via UI
-- 4. Backend will encrypt keys before storage
-- 5. Keys are decrypted only in memory for API calls
-- =====================================================
