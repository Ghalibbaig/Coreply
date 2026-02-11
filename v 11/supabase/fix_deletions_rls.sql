
-- FIX: Missing DELETE policies for CRM and Inbox
-- Run this in Supabase SQL Editor to allow the dashboard to delete records

-- 1. Contacts Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete contacts" ON contacts;
CREATE POLICY "Authenticated users can delete contacts" ON contacts
  FOR DELETE TO authenticated USING (true);

-- 2. Inbox Conversations Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete conversations" ON inbox_conversations;
CREATE POLICY "Authenticated users can delete conversations" ON inbox_conversations
  FOR DELETE TO authenticated USING (true);

-- 3. Inbox Messages Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete messages" ON inbox_messages;
CREATE POLICY "Authenticated users can delete messages" ON inbox_messages
  FOR DELETE TO authenticated USING (true);

-- 4. Calendar Events Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete events" ON calendar_events;
CREATE POLICY "Authenticated users can delete events" ON calendar_events
  FOR DELETE TO authenticated USING (true);

-- 5. Tasks Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete tasks" ON tasks;
CREATE POLICY "Authenticated users can delete tasks" ON tasks
  FOR DELETE TO authenticated USING (true);

-- 6. Forms Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete forms" ON forms;
CREATE POLICY "Authenticated users can delete forms" ON forms
  FOR DELETE TO authenticated USING (true);

-- 7. Automations Deletion Policy
DROP POLICY IF EXISTS "Authenticated users can delete automations" ON automations;
CREATE POLICY "Authenticated users can delete automations" ON automations
  FOR DELETE TO authenticated USING (true);
