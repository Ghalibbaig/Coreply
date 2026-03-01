-- ============================================================
-- Phase 3: Performance & Schema Normalization
-- ============================================================

-- 1. GIN index on agents.active_integrations ----------------
-- Enables fast JSONB containment queries (@>) used by messageRouting.ts
-- The CONCURRENTLY keyword builds the index without locking the table.
-- NOTE: must be run outside a transaction block in Supabase SQL editor.
CREATE INDEX CONCURRENTLY IF NOT EXISTS agents_active_integrations_gin
  ON agents USING GIN (active_integrations jsonb_path_ops);

-- 2. GIN index on agents.config for knowledge-source queries --
CREATE INDEX CONCURRENTLY IF NOT EXISTS agents_config_gin
  ON agents USING GIN (config jsonb_path_ops);

-- 3. Composite index: workspace + channel for inbox queries ----
CREATE INDEX CONCURRENTLY IF NOT EXISTS inbox_conversations_workspace_channel_idx
  ON inbox_conversations (workspace_id, channel, updated_at DESC);

-- 4. Index: inbox_messages by conversation (time-ordered) -----
CREATE INDEX CONCURRENTLY IF NOT EXISTS inbox_messages_conversation_time_idx
  ON inbox_messages (conversation_id, created_at ASC);

-- 5. Index: usage_logs for aggregation queries ----------------
CREATE INDEX CONCURRENTLY IF NOT EXISTS usage_logs_workspace_action_ts_idx
  ON usage_logs (workspace_id, action, created_at DESC);

-- 6. Normalize config fields into typed columns on agents -----
-- Adds frequently-queried scalar config fields as first-class DB columns.
-- The config JSONB stays as the source-of-truth for the UI; these columns
-- are server-managed denormalizations for fast filtering.
ALTER TABLE agents
  ADD COLUMN IF NOT EXISTS agent_name      text       GENERATED ALWAYS AS (config->>'assistantName') STORED,
  ADD COLUMN IF NOT EXISTS agent_language  text       GENERATED ALWAYS AS (config->>'language') STORED,
  ADD COLUMN IF NOT EXISTS agent_llm_model text       GENERATED ALWAYS AS (config->>'llmModel') STORED;

-- Index the generated columns for dashboard filters
CREATE INDEX CONCURRENTLY IF NOT EXISTS agents_language_idx   ON agents (agent_language);
CREATE INDEX CONCURRENTLY IF NOT EXISTS agents_llm_model_idx  ON agents (agent_llm_model);
