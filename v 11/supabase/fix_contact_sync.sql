
-- CONTACT SYNC HARDENING
-- Keep anonymous lead capture possible, but avoid blanket public read/update.

ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

-- Remove legacy permissive policies
DROP POLICY IF EXISTS "Public can create contacts" ON contacts;
DROP POLICY IF EXISTS "Public can update contacts" ON contacts;
DROP POLICY IF EXISTS "Public can read contacts" ON contacts;
DROP POLICY IF EXISTS "Public can update conversations" ON inbox_conversations;

-- Anonymous widget may create a lead only when tied to a workspace
CREATE POLICY "Widget can create contacts"
ON contacts
FOR INSERT TO anon
WITH CHECK (workspace_id IS NOT NULL);

-- Authenticated users get workspace-scoped CRM access
CREATE POLICY "Workspace members view contacts"
ON contacts
FOR SELECT TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

CREATE POLICY "Workspace members manage contacts"
ON contacts
FOR ALL TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
))
WITH CHECK (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

-- Conversation updates should stay workspace-scoped, not public.
CREATE POLICY "Workspace members update conversations"
ON inbox_conversations
FOR UPDATE TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
))
WITH CHECK (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));
