import { supabase } from './supabase';
import { getActiveWorkspaceId } from './workspaceContext';

export interface VoiceSettingsRecord {
  id: string;
  voice_provider: string;
  is_active: boolean;
  greeting_message?: string;
  system_prompt?: string;
  voice_settings?: Record<string, any>;
}

export interface VoiceCallHistoryItem {
  id: string;
  provider?: string | null;
  agent_id?: string | null;
  call_sid?: string | null;
  from_number?: string | null;
  to_number?: string | null;
  direction?: string | null;
  status?: string | null;
  duration_seconds?: number;
  transcript?: string | null;
  call_summary?: string | null;
  sentiment_score?: number | null;
  recording_url?: string | null;
  created_at?: string | null;
  ended_at?: string | null;
}

export interface OutboundCampaign {
  id: string;
  name: string;
  description?: string | null;
  status: 'draft' | 'active' | 'paused' | 'completed' | 'archived';
  assigned_agent_id?: string | null;
  timezone?: string | null;
  booking_enabled?: boolean;
  crm_sync_enabled?: boolean;
  form_capture_enabled?: boolean;
  metadata?: Record<string, any>;
  created_at?: string;
}

export interface CampaignStats {
  total_leads: number;
  total_calls: number;
  connected_calls: number;
  booked_leads: number;
  appointments: number;
  average_talk_seconds: number;
}

export interface CampaignLead {
  id: string;
  full_name?: string | null;
  phone: string;
  email?: string | null;
  company?: string | null;
  stage?: string | null;
  call_attempts?: number;
  next_call_at?: string | null;
  last_call_status?: string | null;
}

interface ApiSuccess<T> {
  success: true;
  [key: string]: unknown;
}

type LeadImportRow = {
  full_name: string;
  phone: string;
  email: string;
  company: string;
};

async function getAuthHeaders(contentType = true, workspaceId?: string): Promise<Record<string, string>> {
  const session = await supabase.auth.getSession();
  const resolvedWorkspaceId = workspaceId || getActiveWorkspaceId();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.data.session?.access_token || ''}`,
  };
  if (resolvedWorkspaceId) {
    headers['x-workspace-id'] = resolvedWorkspaceId;
  }
  if (contentType) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function parseJsonResponse<T>(response: Response, fallbackError: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || fallbackError);
  }
  return data as T;
}

async function getJson<T>(url: string, fallbackError: string, workspaceId?: string): Promise<T> {
  const headers = await getAuthHeaders(false, workspaceId);
  const response = await fetch(url, { headers });
  return parseJsonResponse<T>(response, fallbackError);
}

async function sendJson<T>(
  url: string,
  method: 'POST' | 'PATCH',
  body: unknown,
  fallbackError: string,
  workspaceId?: string
): Promise<T> {
  const headers = await getAuthHeaders(true, workspaceId);
  const response = await fetch(url, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  return parseJsonResponse<T>(response, fallbackError);
}

export async function listCampaigns(workspaceId?: string): Promise<OutboundCampaign[]> {
  try {
    const data = await getJson<{ success?: boolean; campaigns?: OutboundCampaign[]; error?: string }>(
      '/api/outbound/campaigns',
      'Failed to load campaigns',
      workspaceId
    );
    if (!data.success) {
      return [];
    }
    return Array.isArray(data.campaigns) ? data.campaigns : [];
  } catch (error) {
    console.warn('[callsApi] Falling back to empty campaign list:', error);
    return [];
  }
}

export async function getCampaignStats(campaignId: string, workspaceId?: string): Promise<CampaignStats | null> {
  const data = await getJson<{ success?: boolean; stats?: CampaignStats; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/stats`,
    'Failed to load campaign stats',
    workspaceId
  );
  return data.success && data.stats ? data.stats : null;
}

export async function createCampaign(payload: {
  name: string;
  description?: string | null;
  assigned_agent_id?: string | null;
}, workspaceId?: string): Promise<OutboundCampaign> {
  const data = await sendJson<{ success?: boolean; campaign?: OutboundCampaign; error?: string }>(
    '/api/outbound/campaigns',
    'POST',
    payload,
    'Failed to create campaign',
    workspaceId
  );
  if (!data.success || !data.campaign) {
    throw new Error(data.error || 'Failed to create campaign');
  }
  return data.campaign;
}

export async function updateCampaignStatus(
  campaignId: string,
  status: OutboundCampaign['status'],
  workspaceId?: string
): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/status`,
    'POST',
    { status },
    'Failed to update status',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to update status');
  }
}

export async function startNextCampaignCall(campaignId: string, workspaceId?: string): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/call-next`,
    'POST',
    {},
    'No lead available to call',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'No lead available to call');
  }
}

export async function startCampaignBatch(campaignId: string, batchSize: number, workspaceId?: string): Promise<number> {
  const data = await sendJson<{ success?: boolean; started?: unknown[]; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/call-batch`,
    'POST',
    { batch_size: batchSize },
    'Failed to start call batch',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to start call batch');
  }
  return Array.isArray(data.started) ? data.started.length : 0;
}

export async function updateCampaign(
  campaignId: string,
  payload: Record<string, unknown>,
  workspaceId?: string
): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    `/api/outbound/campaigns/${campaignId}`,
    'PATCH',
    payload,
    'Failed to save campaign',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to save campaign');
  }
}

export async function exportCampaignLeads(campaignId: string, workspaceId?: string): Promise<Blob> {
  const headers = await getAuthHeaders(false, workspaceId);
  const response = await fetch(`/api/outbound/campaigns/${campaignId}/leads/export`, { headers });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || 'Failed to export leads CSV');
  }
  return response.blob();
}

export async function listCampaignLeads(campaignId: string, workspaceId?: string): Promise<CampaignLead[]> {
  const data = await getJson<{ success?: boolean; leads?: CampaignLead[]; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/leads`,
    'Failed to load leads',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to load leads');
  }
  return Array.isArray(data.leads) ? data.leads : [];
}

export async function importCampaignLeads(
  campaignId: string,
  leads: LeadImportRow[],
  workspaceId?: string
): Promise<number> {
  const data = await sendJson<{ success?: boolean; imported?: number; error?: string }>(
    `/api/outbound/campaigns/${campaignId}/leads/import`,
    'POST',
    { leads },
    'Failed to import leads',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to import leads');
  }
  return Number(data.imported || leads.length);
}

export async function listVoiceCalls(limit = 12, workspaceId?: string): Promise<VoiceCallHistoryItem[]> {
  try {
    const data = await getJson<{ success?: boolean; calls?: VoiceCallHistoryItem[]; error?: string }>(
      `/api/voice/calls?limit=${limit}`,
      'Failed to load call history',
      workspaceId
    );
    if (!data.success) {
      return [];
    }
    return Array.isArray(data.calls) ? data.calls : [];
  } catch (error) {
    console.warn('[callsApi] Falling back to empty call history:', error);
    return [];
  }
}

export async function getVoiceCall(callSid: string, workspaceId?: string): Promise<VoiceCallHistoryItem> {
  const data = await getJson<{ success?: boolean; call?: VoiceCallHistoryItem; error?: string }>(
    `/api/voice/calls/${encodeURIComponent(callSid)}`,
    'Failed to load call details',
    workspaceId
  );
  if (!data.success || !data.call) {
    throw new Error(data.error || 'Failed to load call details');
  }
  return data.call;
}

export async function retryVoiceCall(callSid: string, workspaceId?: string): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    `/api/voice/calls/${encodeURIComponent(callSid)}/retry`,
    'POST',
    {
      maxDuration: 5,
      enableRecording: true,
      enableTranscription: true,
    },
    'Retry failed',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Retry failed');
  }
}

export async function getVoiceConfig(workspaceId?: string): Promise<VoiceSettingsRecord | null> {
  try {
    const data = await getJson<{ configured?: boolean; settings?: VoiceSettingsRecord }>(
      '/api/voice/config',
      'Failed to load call settings',
      workspaceId
    );
    return data.configured ? (data.settings || null) : null;
  } catch (error) {
    console.warn('[callsApi] Falling back to no voice config:', error);
    return null;
  }
}

export async function validateVoiceConfig(payload: {
  voice_provider: string;
  credentials: Record<string, string>;
}, workspaceId?: string): Promise<{ valid: boolean; error?: string }> {
  return sendJson<{ valid: boolean; error?: string }>(
    '/api/voice/validate',
    'POST',
    payload,
    'Error validating voice credentials',
    workspaceId
  );
}

export async function saveVoiceConfig(payload: {
  voice_provider: string;
  credentials?: Record<string, string>;
  greeting_message: string;
  system_prompt: string;
  voice_settings: Record<string, unknown>;
}, workspaceId?: string): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    '/api/voice/config',
    'POST',
    payload,
    'Failed to save calls settings',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to save calls settings');
  }
}

export async function startVoiceCall(payload: {
  to: string;
  from?: string;
  greeting: string;
  systemPrompt: string;
  agentId?: string;
  maxDuration: number;
  enableRecording: boolean;
  enableTranscription: boolean;
}, workspaceId?: string): Promise<void> {
  const data = await sendJson<{ success?: boolean; error?: string }>(
    '/api/voice/call',
    'POST',
    payload,
    'Failed to start outbound call',
    workspaceId
  );
  if (!data.success) {
    throw new Error(data.error || 'Failed to start outbound call');
  }
}

export interface VoiceDiagnosticsCheck {
  id: string;
  label: string;
  status: 'healthy' | 'warning' | 'error';
  message: string;
}

export interface VoiceDiagnosticsResponse {
  success: boolean;
  checks: VoiceDiagnosticsCheck[];
  provider?: string | null;
  configured?: boolean;
  checked_at?: string;
}

export async function getVoiceDiagnostics(workspaceId?: string): Promise<VoiceDiagnosticsResponse> {
  try {
    return await getJson<VoiceDiagnosticsResponse>(
      '/api/voice/diagnostics',
      'Failed to load voice diagnostics',
      workspaceId
    );
  } catch (error) {
    console.warn('[callsApi] Falling back to degraded voice diagnostics:', error);
    return {
      success: false,
      configured: false,
      checks: [
        {
          id: 'voice-runtime',
          label: 'Voice Runtime',
          status: 'warning',
          message: 'Voice diagnostics unavailable right now. UI is running in fallback mode.',
        },
      ],
      checked_at: new Date().toISOString(),
    };
  }
}