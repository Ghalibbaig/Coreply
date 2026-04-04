-- Add phone column to contacts (needed for web lead phone-based dedup)
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS phone      text,
  ADD COLUMN IF NOT EXISTS email      text,
  ADD COLUMN IF NOT EXISTS name       text,
  ADD COLUMN IF NOT EXISTS last_contacted timestamptz;

-- Add unique constraints for upsert deduplication
-- (ignore error if constraint already exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass
      AND conname = 'contacts_workspace_id_phone_key'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_workspace_id_phone_key UNIQUE (workspace_id, phone);
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass
      AND conname = 'contacts_workspace_id_email_key'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_workspace_id_email_key UNIQUE (workspace_id, email);
  END IF;
END$$;

-- Also ensure inbox_conversations has phone column (for return visitor lookup)
ALTER TABLE public.inbox_conversations
  ADD COLUMN IF NOT EXISTS phone text;

CREATE INDEX IF NOT EXISTS idx_inbox_convs_phone ON public.inbox_conversations(workspace_id, phone)
  WHERE phone IS NOT NULL;
