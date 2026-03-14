-- Align legacy multichannel schema with canonical inbox schema
-- Date: 2026-03-14

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.conversations') IS NOT NULL
     AND to_regclass('public.inbox_conversations') IS NOT NULL THEN
    INSERT INTO public.inbox_conversations (
      id,
      workspace_id,
      agent_id,
      contact_name,
      channel,
      status,
      last_message_preview,
      unread,
      created_at,
      updated_at
    )
    SELECT
      c.id,
      c.workspace_id,
      c.agent_id,
      COALESCE(c.contact_name, 'Unknown'),
      COALESCE(c.channel, 'web'),
      COALESCE(c.status, 'open'),
      c.last_message,
      0,
      COALESCE(c.created_at, now()),
      COALESCE(c.updated_at, now())
    FROM public.conversations c
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.inbox_conversations ic
      WHERE ic.id = c.id
    );
  END IF;
END $$;

CREATE OR REPLACE VIEW public.conversations_compat AS
SELECT
  id,
  workspace_id,
  agent_id,
  contact_name,
  channel,
  status,
  last_message_preview,
  unread,
  created_at,
  updated_at
FROM public.inbox_conversations;

GRANT SELECT ON public.conversations_compat TO authenticated;

COMMIT;
