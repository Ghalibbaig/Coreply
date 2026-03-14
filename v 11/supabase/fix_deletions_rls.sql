
-- DELETE POLICY HARDENING
-- Deletions should be workspace-scoped, not globally allowed for any authenticated user.

DROP POLICY IF EXISTS "Authenticated users can delete contacts" ON contacts;
CREATE POLICY "Workspace members delete contacts" ON contacts
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Authenticated users can delete conversations" ON inbox_conversations;
CREATE POLICY "Workspace members delete conversations" ON inbox_conversations
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Authenticated users can delete messages" ON inbox_messages;
CREATE POLICY "Workspace members delete messages" ON inbox_messages
  FOR DELETE TO authenticated
  USING (conversation_id IN (
    SELECT id FROM inbox_conversations
    WHERE workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  ));

DROP POLICY IF EXISTS "Authenticated users can delete events" ON calendar_events;
CREATE POLICY "Workspace members delete events" ON calendar_events
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Authenticated users can delete tasks" ON tasks;
CREATE POLICY "Workspace members delete tasks" ON tasks
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Authenticated users can delete forms" ON forms;
CREATE POLICY "Workspace members delete forms" ON forms
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Authenticated users can delete automations" ON automations;
CREATE POLICY "Workspace members delete automations" ON automations
  FOR DELETE TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
