
-- RUN THIS IN SUPABASE SQL EDITOR
-- Safer replacement for the legacy permissive booking/widget policies.

ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE inbox_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE inbox_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;

-- Remove legacy permissive policies
DROP POLICY IF EXISTS "Public can create bookings" ON calendar_events;
DROP POLICY IF EXISTS "Public can start conversations" ON inbox_conversations;
DROP POLICY IF EXISTS "Public can update conversations" ON inbox_conversations;
DROP POLICY IF EXISTS "Public can find conversations" ON inbox_conversations;
DROP POLICY IF EXISTS "Public can send messages" ON inbox_messages;
DROP POLICY IF EXISTS "Public can read messages" ON inbox_messages;
DROP POLICY IF EXISTS "Authenticated users view all events" ON calendar_events;
DROP POLICY IF EXISTS "Authenticated users view all conversations" ON inbox_conversations;
DROP POLICY IF EXISTS "Authenticated users view all messages" ON inbox_messages;
DROP POLICY IF EXISTS "Public can view agents" ON agents;

-- Anonymous widget traffic: insert only, and only when core identifiers are present
CREATE POLICY "Widget can create bookings"
ON calendar_events
FOR INSERT TO anon
WITH CHECK (workspace_id IS NOT NULL AND title IS NOT NULL);

CREATE POLICY "Widget can start conversations"
ON inbox_conversations
FOR INSERT TO anon
WITH CHECK (workspace_id IS NOT NULL);

CREATE POLICY "Widget can send messages"
ON inbox_messages
FOR INSERT TO anon
WITH CHECK (conversation_id IS NOT NULL);

-- Authenticated dashboard users: workspace-scoped access only
CREATE POLICY "Workspace members view events"
ON calendar_events
FOR SELECT TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

CREATE POLICY "Workspace members manage events"
ON calendar_events
FOR ALL TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
))
WITH CHECK (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

CREATE POLICY "Workspace members view conversations"
ON inbox_conversations
FOR SELECT TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

CREATE POLICY "Workspace members manage conversations"
ON inbox_conversations
FOR ALL TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
))
WITH CHECK (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

CREATE POLICY "Workspace members view messages"
ON inbox_messages
FOR SELECT TO authenticated
USING (conversation_id IN (
	SELECT id FROM inbox_conversations
	WHERE workspace_id IN (
		SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
	)
));

CREATE POLICY "Workspace members manage messages"
ON inbox_messages
FOR ALL TO authenticated
USING (conversation_id IN (
	SELECT id FROM inbox_conversations
	WHERE workspace_id IN (
		SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
	)
))
WITH CHECK (conversation_id IN (
	SELECT id FROM inbox_conversations
	WHERE workspace_id IN (
		SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
	)
));

-- Public agent visibility is intentionally left to the dedicated publish/embed flow,
-- not granted broadly here.
