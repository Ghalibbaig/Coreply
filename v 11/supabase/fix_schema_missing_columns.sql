
-- RUN THIS IN SUPABASE SQL EDITOR TO FIX YOUR ERRORS

-- 1. Fix the "Booking DB Error" by adding agent_id to calendar_events
ALTER TABLE calendar_events 
ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES agents(id);

-- 2. Add 'title' column to inbox_conversations for the History sidebar
ALTER TABLE inbox_conversations 
ADD COLUMN IF NOT EXISTS title TEXT;

-- 3. Safer policy replacements for the fields above
-- Anonymous widget inserts are allowed only with required identifiers.

DROP POLICY IF EXISTS "Public can create bookings" ON calendar_events;
CREATE POLICY "Widget can create bookings with agent_id" ON calendar_events
FOR INSERT TO anon
WITH CHECK (workspace_id IS NOT NULL AND title IS NOT NULL);

-- Authenticated workspace members can update/read conversations.
DROP POLICY IF EXISTS "Public can update conversations" ON inbox_conversations;
CREATE POLICY "Workspace members update conversations" ON inbox_conversations
FOR UPDATE TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
))
WITH CHECK (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Public can find conversations" ON inbox_conversations;
CREATE POLICY "Workspace members read conversations" ON inbox_conversations
FOR SELECT TO authenticated
USING (workspace_id IN (
	SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
));
