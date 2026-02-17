-- Hardening batch: enable RLS on exposed tables and lock function search_path

begin;

-- 1) Enable RLS on tables flagged by advisor
alter table if exists public.avatar_gallery enable row level security;
alter table if exists public.conversations enable row level security;
alter table if exists public.gemini_messages enable row level security;
alter table if exists public.gemini_sessions enable row level security;
alter table if exists public.incoming_messages enable row level security;
alter table if exists public.usage_logs enable row level security;
alter table if exists public.voice_call_logs enable row level security;
alter table if exists public.webhook_events enable row level security;
alter table if exists public.webhook_queue enable row level security;
alter table if exists public.workspace_channel_configs enable row level security;
alter table if exists public.workspace_integrations enable row level security;
alter table if exists public.workspace_llm_configs enable row level security;
alter table if exists public.workspace_plans enable row level security;
alter table if exists public.workspace_voice_settings enable row level security;

-- 2) Workspace-scoped policies for tables that include workspace_id
-- Applies to authenticated users only. service_role bypasses RLS.
do $$
declare
  table_name text;
  workspace_tables text[] := array[
    'conversations',
    'gemini_sessions',
    'incoming_messages',
    'usage_logs',
    'voice_call_logs',
    'webhook_events',
    'webhook_queue',
    'workspace_channel_configs',
    'workspace_integrations',
    'workspace_llm_configs',
    'workspace_plans',
    'workspace_voice_settings'
  ];
begin
  foreach table_name in array workspace_tables
  loop
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = table_name
        and policyname = table_name || '_select_workspace'
    ) then
      execute format(
        'create policy %I on public.%I for select to authenticated using (workspace_id in (select public.get_my_workspace_ids()))',
        table_name || '_select_workspace',
        table_name
      );
    end if;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = table_name
        and policyname = table_name || '_insert_workspace'
    ) then
      execute format(
        'create policy %I on public.%I for insert to authenticated with check (workspace_id in (select public.get_my_workspace_ids()))',
        table_name || '_insert_workspace',
        table_name
      );
    end if;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = table_name
        and policyname = table_name || '_update_workspace'
    ) then
      execute format(
        'create policy %I on public.%I for update to authenticated using (workspace_id in (select public.get_my_workspace_ids())) with check (workspace_id in (select public.get_my_workspace_ids()))',
        table_name || '_update_workspace',
        table_name
      );
    end if;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = table_name
        and policyname = table_name || '_delete_workspace'
    ) then
      execute format(
        'create policy %I on public.%I for delete to authenticated using (workspace_id in (select public.get_my_workspace_ids()))',
        table_name || '_delete_workspace',
        table_name
      );
    end if;
  end loop;
end
$$;

-- 3) Policy for gemini_messages (scoped via parent gemini_sessions.workspace_id)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'gemini_messages'
      and policyname = 'gemini_messages_select_workspace'
  ) then
    create policy gemini_messages_select_workspace
      on public.gemini_messages
      for select
      to authenticated
      using (
        exists (
          select 1
          from public.gemini_sessions gs
          where gs.id = gemini_messages.session_id
            and gs.workspace_id in (select public.get_my_workspace_ids())
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'gemini_messages'
      and policyname = 'gemini_messages_insert_workspace'
  ) then
    create policy gemini_messages_insert_workspace
      on public.gemini_messages
      for insert
      to authenticated
      with check (
        exists (
          select 1
          from public.gemini_sessions gs
          where gs.id = gemini_messages.session_id
            and gs.workspace_id in (select public.get_my_workspace_ids())
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'gemini_messages'
      and policyname = 'gemini_messages_update_workspace'
  ) then
    create policy gemini_messages_update_workspace
      on public.gemini_messages
      for update
      to authenticated
      using (
        exists (
          select 1
          from public.gemini_sessions gs
          where gs.id = gemini_messages.session_id
            and gs.workspace_id in (select public.get_my_workspace_ids())
        )
      )
      with check (
        exists (
          select 1
          from public.gemini_sessions gs
          where gs.id = gemini_messages.session_id
            and gs.workspace_id in (select public.get_my_workspace_ids())
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'gemini_messages'
      and policyname = 'gemini_messages_delete_workspace'
  ) then
    create policy gemini_messages_delete_workspace
      on public.gemini_messages
      for delete
      to authenticated
      using (
        exists (
          select 1
          from public.gemini_sessions gs
          where gs.id = gemini_messages.session_id
            and gs.workspace_id in (select public.get_my_workspace_ids())
        )
      );
  end if;
end
$$;

-- 4) Minimal access policy for avatar_gallery (read-only for signed-in users)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'avatar_gallery'
      and policyname = 'avatar_gallery_select_authenticated'
  ) then
    create policy avatar_gallery_select_authenticated
      on public.avatar_gallery
      for select
      to authenticated
      using (auth.uid() is not null);
  end if;
end
$$;

-- 5) Harden function execution context
alter function public.get_my_workspace_ids() set search_path = public, auth;
alter function public.is_admin() set search_path = public, auth;
alter function public.create_workspace(text, text, text) set search_path = public, auth;
alter function public.handle_new_user() set search_path = public, auth;
alter function public.update_modified_column() set search_path = public, auth;

commit;
