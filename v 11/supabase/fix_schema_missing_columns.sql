
-- RUN THIS IN SUPABASE SQL EDITOR TO FIX YOUR ERRORS

-- 1. Fix the "Booking DB Error" by adding agent_id to calendar_events
ALTER TABLE calendar_events 
ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES agents(id);

-- 2. Add 'title' column to inbox_conversations for the History sidebar
ALTER TABLE inbox_conversations 
ADD COLUMN IF NOT EXISTS title TEXT;

-- 3. Update RLS policies to allow the AI to write to these columns
-- (These policies ensure the public/anon key can insert data)

-- Allow inserting bookings with agent_id
DROP POLICY IF EXISTS "Public can create bookings" ON calendar_events;
CREATE POLICY "Public can create bookings" ON calendar_events
FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- Allow updating conversations (to save the generated title)
DROP POLICY IF EXISTS "Public can update conversations" ON inbox_conversations;
CREATE POLICY "Public can update conversations" ON inbox_conversations
FOR UPDATE TO anon, authenticated
USING (true);

-- Allow reading conversations (for history list)
DROP POLICY IF EXISTS "Public can find conversations" ON inbox_conversations;
CREATE POLICY "Public can find conversations" ON inbox_conversations
FOR SELECT TO anon, authenticated
USING (true);
