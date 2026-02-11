
-- Run this script in Supabase SQL Editor

-- 1. Add updated_at column if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'inbox_conversations' AND column_name = 'updated_at') THEN 
        ALTER TABLE inbox_conversations ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW(); 
    END IF; 
END $$;

-- 2. Create a trigger to automatically update 'updated_at' when a row is modified
CREATE OR REPLACE FUNCTION update_modified_column() 
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW; 
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_inbox_conversations_modtime ON inbox_conversations;

CREATE TRIGGER update_inbox_conversations_modtime 
BEFORE UPDATE ON inbox_conversations 
FOR EACH ROW EXECUTE PROCEDURE update_modified_column();

-- 3. Backfill existing rows
UPDATE inbox_conversations SET updated_at = created_at WHERE updated_at IS NULL;
