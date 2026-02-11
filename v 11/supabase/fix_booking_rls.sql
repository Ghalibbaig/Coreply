
-- RUN THIS IN SUPABASE SQL EDITOR

-- 1. Enable RLS on tables (good practice)
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE inbox_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE inbox_messages ENABLE ROW LEVEL SECURITY;

-- 2. Allow ANONYMOUS (Public) users to INSERT into these tables
-- This is required for the Chat Widget to create conversations and bookings without logging in.

-- Calendar Events: Allow Public Inserts
DROP POLICY IF EXISTS "Public can create bookings" ON calendar_events;
CREATE POLICY "Public can create bookings" ON calendar_events
FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- Inbox Conversations: Allow Public Creation
DROP POLICY IF EXISTS "Public can start conversations" ON inbox_conversations;
CREATE POLICY "Public can start conversations" ON inbox_conversations
FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- Inbox Conversations: Allow Public Updates (for merging email/phone)
DROP POLICY IF EXISTS "Public can update conversations" ON inbox_conversations;
CREATE POLICY "Public can update conversations" ON inbox_conversations
FOR UPDATE TO anon, authenticated
USING (true);

-- Inbox Conversations: Allow Public Select (for Identity Merge check)
-- Note: In a strict prod env, you'd restrict this to session_id, but for this builder, we allow lookup by email.
DROP POLICY IF EXISTS "Public can find conversations" ON inbox_conversations;
CREATE POLICY "Public can find conversations" ON inbox_conversations
FOR SELECT TO anon, authenticated
USING (true);

-- Inbox Messages: Allow Public Replies
DROP POLICY IF EXISTS "Public can send messages" ON inbox_messages;
CREATE POLICY "Public can send messages" ON inbox_messages
FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- Inbox Messages: Allow Public Read (to restore history)
DROP POLICY IF EXISTS "Public can read messages" ON inbox_messages;
CREATE POLICY "Public can read messages" ON inbox_messages
FOR SELECT TO anon, authenticated
USING (true);

-- 3. Allow DASHBOARD USERS (Authenticated) to VIEW everything
DROP POLICY IF EXISTS "Authenticated users view all events" ON calendar_events;
CREATE POLICY "Authenticated users view all events" ON calendar_events
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Authenticated users view all conversations" ON inbox_conversations;
CREATE POLICY "Authenticated users view all conversations" ON inbox_conversations
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Authenticated users view all messages" ON inbox_messages;
CREATE POLICY "Authenticated users view all messages" ON inbox_messages
FOR SELECT TO authenticated
USING (true);

-- 4. Fix Agent Read Access
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view agents" ON agents;
CREATE POLICY "Public can view agents" ON agents
FOR SELECT TO anon, authenticated
USING (true);
