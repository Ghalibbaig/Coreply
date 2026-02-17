-- ============================================================================
-- Add Visual Flow Graph columns to automations
-- Run this in Supabase SQL editor to persist full VisualFlowBuilder data.
-- ============================================================================

ALTER TABLE automations
  ADD COLUMN IF NOT EXISTS trigger_type TEXT,
  ADD COLUMN IF NOT EXISTS conditions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS actions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_nodes JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_edges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS flow_version TEXT;

-- Helpful indexes for querying active graph-based automations
CREATE INDEX IF NOT EXISTS idx_automations_trigger_type ON automations(trigger_type);
CREATE INDEX IF NOT EXISTS idx_automations_flow_version ON automations(flow_version);

-- Optional sanity check examples
-- SELECT id, name, jsonb_array_length(flow_nodes) AS nodes, jsonb_array_length(flow_edges) AS edges FROM automations;
