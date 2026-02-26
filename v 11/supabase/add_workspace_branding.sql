-- ============================================================
-- WORKSPACE BRANDING (Phase 4 — Custom White-Label)
-- ============================================================
-- OPTIONAL MIGRATION: The app works without these columns.
-- Run this in Supabase SQL Editor to enable branding features:
--   1. Open Supabase Dashboard → SQL Editor
--   2. Copy/paste this entire file
--   3. Click "Run"
-- 
-- Features enabled after running:
--   - Custom workspace logos (logo_url)
--   - Workspace accent colors (accent_color)
--   - Custom domains (custom_domain)
--   - Chatbot theming (widget_theme, chatbot_header, chatbot_greeting)
--   - Activity/audit logging (workspace_activity_log table)
-- ============================================================

-- 1. Add branding columns to workspaces table
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS logo_url          TEXT,
  ADD COLUMN IF NOT EXISTS accent_color      TEXT DEFAULT '#6366f1',
  ADD COLUMN IF NOT EXISTS custom_domain     TEXT,
  ADD COLUMN IF NOT EXISTS domain_verified   BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS widget_theme      TEXT DEFAULT 'light' CHECK (widget_theme IN ('light', 'dark', 'auto')),
  ADD COLUMN IF NOT EXISTS chatbot_header    TEXT,
  ADD COLUMN IF NOT EXISTS chatbot_greeting  TEXT;

-- Index for faster color-based queries (optional optimization)
CREATE INDEX IF NOT EXISTS idx_workspaces_accent_color ON workspaces(accent_color) WHERE accent_color IS NOT NULL;

-- 2. Workspace activity / audit log table
CREATE TABLE IF NOT EXISTS workspace_activity_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor_id      UUID REFERENCES auth.users(id),
  actor_email   TEXT,
  action        TEXT NOT NULL,          -- 'MEMBER_INVITED', 'MEMBER_REMOVED', 'ROLE_CHANGED', etc.
  target_email  TEXT,
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast per-workspace queries
CREATE INDEX IF NOT EXISTS idx_wal_workspace_id ON workspace_activity_log(workspace_id, created_at DESC);

-- 3. RLS for activity log
ALTER TABLE workspace_activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspace_members_can_read_activity" ON workspace_activity_log
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspace_activity_log.workspace_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY "workspace_admins_can_insert_activity" ON workspace_activity_log
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspace_activity_log.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('admin', 'Admin')
    )
  );

-- 4. Storage bucket for workspace logos (run once)
-- NOTE: Run this in the Supabase Dashboard → Storage → New Bucket
--   name: workspace-logos
--   public: true

-- 5. Storage RLS policy for the bucket (paste in Storage → Policies)
-- CREATE POLICY "workspace admins can upload logo"
--   ON storage.objects FOR INSERT WITH CHECK (
--     bucket_id = 'workspace-logos'
--     AND (storage.foldername(name))[1] IN (
--       SELECT workspace_id::text FROM workspace_members
--       WHERE user_id = auth.uid() AND role IN ('admin', 'Admin')
--     )
--   );

-- ============================================================
-- POST-MIGRATION VERIFICATION
-- ============================================================
-- After running this migration, verify columns were added:
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'workspaces' 
  AND column_name IN ('logo_url', 'accent_color', 'custom_domain');

-- Expected result: 3 rows showing the new columns
-- The app will automatically detect and use these columns.
-- No code changes needed - the UI is already prepared!
-- ============================================================
