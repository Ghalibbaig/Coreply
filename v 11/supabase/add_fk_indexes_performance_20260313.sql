-- Add missing FK indexes reported by Supabase performance advisor
-- Idempotent: safe to run multiple times

CREATE INDEX IF NOT EXISTS idx_agent_faqs_agent_id ON public.agent_faqs(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_faqs_workspace_id ON public.agent_faqs(workspace_id);

CREATE INDEX IF NOT EXISTS idx_agent_knowledge_sources_agent_id ON public.agent_knowledge_sources(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_knowledge_sources_workspace_id ON public.agent_knowledge_sources(workspace_id);

CREATE INDEX IF NOT EXISTS idx_agent_versions_created_by ON public.agent_versions(created_by);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_automations_agent_id ON public.automations(agent_id);
CREATE INDEX IF NOT EXISTS idx_canned_responses_workspace_id ON public.canned_responses(workspace_id);
CREATE INDEX IF NOT EXISTS idx_forms_agent_id ON public.forms(agent_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets(user_id);

CREATE INDEX IF NOT EXISTS idx_workspace_activity_log_actor_id ON public.workspace_activity_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_workspace_invites_invited_by ON public.workspace_invites(invited_by);
CREATE INDEX IF NOT EXISTS idx_workspace_invites_workspace_id ON public.workspace_invites(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON public.workspace_members(user_id);
