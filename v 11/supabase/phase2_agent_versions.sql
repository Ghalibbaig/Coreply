-- ============================================================
-- Phase 2: Agent versioning + credential stripping in config
-- ============================================================

-- 1. Agent versions table  ------------------------------------
CREATE TABLE IF NOT EXISTS agent_versions (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id         uuid        NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  version_number   integer     NOT NULL,
  config_snapshot  jsonb       NOT NULL,
  label            text,
  created_by       uuid        REFERENCES auth.users(id),
  created_at       timestamptz DEFAULT now(),
  UNIQUE (agent_id, version_number)
);

-- Index for fast version-history queries per agent
CREATE INDEX IF NOT EXISTS agent_versions_agent_id_idx
  ON agent_versions (agent_id, version_number DESC);

-- RLS: workspace members may read/insert for their own agents
ALTER TABLE agent_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspace_members_read_agent_versions"
  ON agent_versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM agents a
      JOIN workspace_members wm ON wm.workspace_id = a.workspace_id
      WHERE a.id = agent_versions.agent_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY "workspace_members_insert_agent_versions"
  ON agent_versions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM agents a
      JOIN workspace_members wm ON wm.workspace_id = a.workspace_id
      WHERE a.id = agent_versions.agent_id
        AND wm.user_id = auth.uid()
    )
  );

-- 2. Track which version is live on the agent itself ----------
ALTER TABLE agents
  ADD COLUMN IF NOT EXISTS published_version_id uuid
    REFERENCES agent_versions(id) ON DELETE SET NULL;

-- 3. Strip credential fields from agents.config ---------------
-- These fields should never be stored in the agent config JSONB.
-- Run once; idempotent afterward because the keys may not exist.
UPDATE agents
SET config = config
  - 'apiKey'
  - 'api_key'
  - 'secret'
  - 'password'
  - 'token'
  - 'accessToken'
  - 'access_token'
  - 'privateKey'
  - 'private_key'
WHERE config ?| ARRAY[
  'apiKey','api_key','secret','password','token',
  'accessToken','access_token','privateKey','private_key'
];

-- 4. Prevent future credential writes via DB check constraint --
-- Uses a helper function that ensures none of the sensitive keys
-- are ever written into agents.config.
CREATE OR REPLACE FUNCTION check_agent_config_no_credentials(cfg jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT NOT (cfg ?| ARRAY[
    'apiKey','api_key','secret','password','token',
    'accessToken','access_token','privateKey','private_key'
  ])
$$;

ALTER TABLE agents
  DROP CONSTRAINT IF EXISTS agents_config_no_credentials;

ALTER TABLE agents
  ADD CONSTRAINT agents_config_no_credentials
    CHECK (check_agent_config_no_credentials(config));
