-- Tighten public widget access paths and remove overly permissive anon/authenticated policies.
-- Also fix the mutable search_path on the shared updated_at trigger function.

ALTER FUNCTION public.set_updated_at() SET search_path = public, pg_temp;

DROP POLICY IF EXISTS anon_insert_calendar ON public.calendar_events;
DROP POLICY IF EXISTS calendar_events_anon_insert ON public.calendar_events;

DROP POLICY IF EXISTS anon_insert_contacts ON public.contacts;
DROP POLICY IF EXISTS anon_select_contacts ON public.contacts;
DROP POLICY IF EXISTS anon_update_contacts ON public.contacts;
DROP POLICY IF EXISTS contacts_anon_insert ON public.contacts;

DROP POLICY IF EXISTS anon_insert_conversations ON public.inbox_conversations;
DROP POLICY IF EXISTS anon_select_conversations ON public.inbox_conversations;
DROP POLICY IF EXISTS anon_update_conversations ON public.inbox_conversations;
DROP POLICY IF EXISTS inbox_conversations_anon_insert ON public.inbox_conversations;

DROP POLICY IF EXISTS anon_insert_messages ON public.inbox_messages;
DROP POLICY IF EXISTS anon_select_messages ON public.inbox_messages;
DROP POLICY IF EXISTS inbox_messages_anon_insert ON public.inbox_messages;

DROP POLICY IF EXISTS calendar_events_public_widget_select ON public.calendar_events;
CREATE POLICY calendar_events_public_widget_select
ON public.calendar_events
FOR SELECT
TO anon
USING (
  conversation_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.inbox_conversations conversation
    JOIN public.agents agent ON agent.id = conversation.agent_id
    WHERE conversation.id = calendar_events.conversation_id
      AND conversation.workspace_id = calendar_events.workspace_id
      AND COALESCE(conversation.channel, 'web') = 'web'
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);

DROP POLICY IF EXISTS inbox_conversations_public_widget_select ON public.inbox_conversations;
CREATE POLICY inbox_conversations_public_widget_select
ON public.inbox_conversations
FOR SELECT
TO anon
USING (
  agent_id IS NOT NULL
  AND COALESCE(channel, 'web') = 'web'
  AND EXISTS (
    SELECT 1
    FROM public.agents agent
    WHERE agent.id = inbox_conversations.agent_id
      AND agent.workspace_id = inbox_conversations.workspace_id
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);

DROP POLICY IF EXISTS inbox_conversations_public_widget_insert ON public.inbox_conversations;
CREATE POLICY inbox_conversations_public_widget_insert
ON public.inbox_conversations
FOR INSERT
TO anon
WITH CHECK (
  workspace_id IS NOT NULL
  AND agent_id IS NOT NULL
  AND COALESCE(channel, 'web') = 'web'
  AND EXISTS (
    SELECT 1
    FROM public.agents agent
    WHERE agent.id = inbox_conversations.agent_id
      AND agent.workspace_id = inbox_conversations.workspace_id
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);

DROP POLICY IF EXISTS inbox_conversations_public_widget_update ON public.inbox_conversations;
CREATE POLICY inbox_conversations_public_widget_update
ON public.inbox_conversations
FOR UPDATE
TO anon
USING (
  agent_id IS NOT NULL
  AND COALESCE(channel, 'web') = 'web'
  AND EXISTS (
    SELECT 1
    FROM public.agents agent
    WHERE agent.id = inbox_conversations.agent_id
      AND agent.workspace_id = inbox_conversations.workspace_id
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
)
WITH CHECK (
  agent_id IS NOT NULL
  AND COALESCE(channel, 'web') = 'web'
  AND EXISTS (
    SELECT 1
    FROM public.agents agent
    WHERE agent.id = inbox_conversations.agent_id
      AND agent.workspace_id = inbox_conversations.workspace_id
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);

DROP POLICY IF EXISTS inbox_messages_public_widget_select ON public.inbox_messages;
CREATE POLICY inbox_messages_public_widget_select
ON public.inbox_messages
FOR SELECT
TO anon
USING (
  conversation_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.inbox_conversations conversation
    JOIN public.agents agent ON agent.id = conversation.agent_id
    WHERE conversation.id = inbox_messages.conversation_id
      AND COALESCE(conversation.channel, 'web') = 'web'
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);

DROP POLICY IF EXISTS inbox_messages_public_widget_insert ON public.inbox_messages;
CREATE POLICY inbox_messages_public_widget_insert
ON public.inbox_messages
FOR INSERT
TO anon
WITH CHECK (
  conversation_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.inbox_conversations conversation
    JOIN public.agents agent ON agent.id = conversation.agent_id
    WHERE conversation.id = inbox_messages.conversation_id
      AND COALESCE(conversation.channel, 'web') = 'web'
      AND lower(COALESCE(agent.status, '')) = 'live'
  )
);