/**
 * useQueries.ts — React Query hooks for CoReply
 * All data-fetching logic lives here; screens stay clean.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Workspace, Agent, ChatbotConfig } from '../types';

// Demo/mock workspaces use non-UUID ids; querying Supabase with them returns HTTP 400.
const isUuid = (v?: string) => !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// ─── Keys ────────────────────────────────────────────────────────────────────
export const QK = {
  workspaces:       ['workspaces']                        as const,
  workspace:        (id: string) => ['workspace', id]     as const,
  agents:           (wsId: string) => ['agents', wsId]    as const,
  agent:            (id: string)   => ['agent', id]       as const,
  conversations:    (agentId: string) => ['conversations', agentId] as const,
  messages:         (convId: string)  => ['messages', convId]       as const,
  usageStats:       (wsId: string) => ['usage', wsId]     as const,
  billingStatus:    (wsId: string) => ['billing', wsId]   as const,
  billingPlans:     ['billing', 'plans']                  as const,
  unreadCount:      (wsId: string) => ['unread', wsId]    as const,
  channelConfigs:   (agentId: string) => ['channels', agentId] as const,
  contacts:         (wsId: string) => ['contacts', wsId]  as const,
};

// ─── Workspaces ──────────────────────────────────────────────────────────────
export function useWorkspaces(userId?: string) {
  return useQuery({
    queryKey: QK.workspaces,
    enabled:  !!userId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workspaces')
        .select(`
          id, name, logo_url, accent_color, plan_id, created_at,
          workspace_members!inner(user_id, role),
          agents(id)
        `)
        .eq('workspace_members.user_id', userId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((ws: any) => ({
        ...ws,
        color: ws.accent_color || '#6366f1',
        currentPlanId: ws.plan_id || 'free',
        agents: ws.agents || [],
      })) as Workspace[];
    },
  });
}

export function useWorkspace(wsId?: string) {
  return useQuery({
    queryKey: QK.workspace(wsId ?? ''),
    enabled:  isUuid(wsId),
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', wsId!)
        .single();
      if (error) throw error;
      return {
        ...(data as Workspace),
        color: (data as any)?.accent_color || (data as any)?.color,
      } as Workspace;
    },
  });
}

// ─── Agents ──────────────────────────────────────────────────────────────────
export function useAgents(wsId?: string) {
  return useQuery({
    queryKey: QK.agents(wsId ?? ''),
    enabled:  isUuid(wsId),
    staleTime: 20_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('agents')
        .select('*')
        .eq('workspace_id', wsId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Agent[];
    },
  });
}

export function useAgent(agentId?: string) {
  return useQuery({
    queryKey: QK.agent(agentId ?? ''),
    enabled:  !!agentId,
    staleTime: 20_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('agents')
        .select('*')
        .eq('id', agentId!)
        .single();
      if (error) throw error;
      return data as Agent & { config?: ChatbotConfig };
    },
  });
}

// ─── Conversations ────────────────────────────────────────────────────────────
export function useConversations(agentId?: string, filters?: {
  channel?: string;
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: [...QK.conversations(agentId ?? ''), filters],
    enabled:  !!agentId,
    staleTime: 10_000,
    refetchInterval: 15_000,
    queryFn: async () => {
      let q = supabase
        .from('inbox_conversations')
        .select('id, contact_name, contact_phone, contact_email, channel, status, priority, assigned_to, last_message_preview, updated_at, unread, tags')
        .eq('agent_id', agentId!)
        .order('updated_at', { ascending: false })
        .limit(100);

      if (filters?.channel && filters.channel !== 'all') q = q.eq('channel', filters.channel);
      if (filters?.status  && filters.status  !== 'all') q = q.eq('status',  filters.status);
      if (filters?.search) q = q.ilike('contact_name', `%${filters.search}%`);

      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });
}

export function useMessages(convId?: string) {
  return useQuery({
    queryKey: QK.messages(convId ?? ''),
    enabled:  !!convId,
    staleTime: 5_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inbox_messages')
        .select('*')
        .eq('conversation_id', convId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });
}

// ─── Usage / Billing ─────────────────────────────────────────────────────────
export function useUsageStats(wsId?: string) {
  return useQuery({
    queryKey: QK.usageStats(wsId ?? ''),
    enabled:  isUuid(wsId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('usage_logs')
        .select('action, status, cost_credits, created_at')
        .eq('workspace_id', wsId!)
        .gte('created_at', new Date(Date.now() - 30 * 86_400_000).toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = data || [];
      const total   = rows.length;
      const success = rows.filter(r => r.status === 'success').length;
      const credits = rows.reduce((s, r) => s + (r.cost_credits ?? 0), 0);
      const byAction = rows.reduce<Record<string, number>>((acc, r) => {
        acc[r.action] = (acc[r.action] ?? 0) + 1;
        return acc;
      }, {});
      return { total, success, credits, byAction, rows };
    },
  });
}

export function useBillingPlans() {
  return useQuery({
    queryKey: QK.billingPlans,
    staleTime: 300_000,
    queryFn: async () => {
      const BACKEND = import.meta.env.VITE_BACKEND_URL || '';
      const res = await fetch(`${BACKEND}/api/billing/plans`);
      if (!res.ok) throw new Error('Failed to fetch plans');
      return res.json();
    },
  });
}

// ─── Unread count ─────────────────────────────────────────────────────────────
export function useUnreadCount(wsId?: string) {
  return useQuery({
    queryKey: QK.unreadCount(wsId ?? ''),
    enabled:  isUuid(wsId),
    staleTime: 10_000,
    refetchInterval: 20_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('inbox_conversations')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', wsId!)
        .gt('unread', 0);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

// ─── Channel configs ──────────────────────────────────────────────────────────
export function useChannelConfigs(workspaceId?: string) {
  return useQuery({
    queryKey: QK.channelConfigs(workspaceId ?? ''),
    enabled:  isUuid(workspaceId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workspace_channel_configs')
        .select('*')
        .eq('workspace_id', workspaceId!);
      if (error) throw error;
      return data || [];
    },
  });
}

// ─── Contacts ─────────────────────────────────────────────────────────────────
export function useContacts(wsId?: string, search?: string) {
  return useQuery({
    queryKey: [...QK.contacts(wsId ?? ''), search],
    enabled:  isUuid(wsId),
    staleTime: 30_000,
    queryFn: async () => {
      let q = supabase
        .from('contacts')
        .select('id, name, phone, email, provider, last_message_at, created_at')
        .eq('workspace_id', wsId!)
        .order('last_message_at', { ascending: false })
        .limit(200);
      if (search) q = q.ilike('name', `%${search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────
export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { name: string; color?: string; userId: string }) => {
      const { data: ws, error: wsErr } = await supabase
        .from('workspaces')
        .insert({ name: payload.name, accent_color: payload.color })
        .select()
        .single();
      if (wsErr) throw wsErr;

      const roleCandidates = ['owner', 'admin', 'Admin', 'editor', 'Editor'];
      let membershipError: any = null;
      let inserted = false;
      for (const role of roleCandidates) {
        const { error: memErr } = await supabase
          .from('workspace_members')
          .insert({ workspace_id: ws.id, user_id: payload.userId, role });

        if (!memErr) {
          inserted = true;
          break;
        }

        membershipError = memErr;
        const isRoleConstraint =
          String(memErr?.message || '').toLowerCase().includes('workspace_members_role_check') ||
          memErr?.code === '23514';

        if (!isRoleConstraint) break;
      }

      if (!inserted) throw membershipError;
      return ws as Workspace;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: QK.workspaces }); },
  });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Agent> & { workspace_id: string }) => {
      const { data, error } = await supabase
        .from('agents')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data as Agent;
    },
    onSuccess: (agent) => {
      qc.invalidateQueries({ queryKey: QK.agents(agent.workspace_id) });
    },
  });
}

export function useDeleteAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ agentId, wsId }: { agentId: string; wsId: string }) => {
      const { error } = await supabase.from('agents').delete().eq('id', agentId);
      if (error) throw error;
      return wsId;
    },
    onSuccess: (wsId) => {
      qc.invalidateQueries({ queryKey: QK.agents(wsId) });
    },
  });
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ agentId, updates }: { agentId: string; updates: Partial<Agent> }) => {
      const { data, error } = await supabase
        .from('agents')
        .update(updates)
        .eq('id', agentId)
        .select()
        .single();
      if (error) throw error;
      return data as Agent;
    },
    onSuccess: (agent) => {
      qc.invalidateQueries({ queryKey: QK.agent(agent.id) });
      qc.invalidateQueries({ queryKey: QK.agents(agent.workspace_id) });
    },
  });
}
