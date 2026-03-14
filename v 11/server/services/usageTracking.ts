import { supabase } from '../lib/supabase.js';

export interface UsageLog {
  workspace_id: string;
  user_id: string;
  agent_id: string;
  action: 'gemini_chat' | 'gemini_session' | 'whatsapp_send' | 'facebook_send' | 'instagram_send' | 'google_sheets_sync' | 'sms_receive' | 'telegram_receive' | 'tiktok_receive' | 'email_receive';
  status: 'success' | 'failed' | 'rate_limited';
  cost_credits?: number;
  metadata?: Record<string, any>;
}

/**
 * Log API usage for billing and audit purposes
 */
export async function logUsage(log: UsageLog): Promise<void> {
  try {
    const { error } = await supabase.from('usage_logs').insert([
      {
        workspace_id: log.workspace_id,
        user_id: log.user_id,
        agent_id: log.agent_id,
        action: log.action,
        status: log.status,
        cost_credits: log.cost_credits || 1,
        metadata: log.metadata,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error('Failed to log usage:', error);
    }
  } catch (error) {
    console.error('Usage logging error:', error);
  }
}

/**
 * Get workspace usage stats
 */
export async function getUsageStats(
  workspace_id: string,
  period: 'day' | 'month' | 'year' = 'month'
): Promise<{
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  total_credits_used: number;
}> {
  try {
    const date = new Date();
    let sinceDate = new Date();

    switch (period) {
      case 'day':
        sinceDate.setHours(0, 0, 0, 0);
        break;
      case 'month':
        sinceDate.setDate(1);
        sinceDate.setHours(0, 0, 0, 0);
        break;
      case 'year':
        sinceDate.setMonth(0);
        sinceDate.setDate(1);
        sinceDate.setHours(0, 0, 0, 0);
        break;
    }

    const { data, error } = await supabase
      .from('usage_logs')
      .select('status, cost_credits')
      .eq('workspace_id', workspace_id)
      .gte('created_at', sinceDate.toISOString())
      .lte('created_at', date.toISOString());

    if (error) {
      console.error('Failed to fetch usage stats:', error);
      return {
        total_requests: 0,
        successful_requests: 0,
        failed_requests: 0,
        total_credits_used: 0,
      };
    }

    const stats = {
      total_requests: data?.length || 0,
      successful_requests: data?.filter((d: any) => d.status === 'success').length || 0,
      failed_requests: data?.filter((d: any) => d.status !== 'success').length || 0,
      total_credits_used: data?.reduce((sum: number, d: any) => sum + (d.cost_credits || 1), 0) || 0,
    };

    return stats;
  } catch (error) {
    console.error('Usage stats error:', error);
    return {
      total_requests: 0,
      successful_requests: 0,
      failed_requests: 0,
      total_credits_used: 0,
    };
  }
}

/**
 * Create audit log for sensitive operations
 */
export async function logAudit(data: {
  workspace_id: string;
  user_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  changes?: Record<string, any>;
  ip_address?: string;
}): Promise<void> {
  try {
    const { error } = await supabase.from('audit_logs').insert([
      {
        workspace_id: data.workspace_id,
        user_id: data.user_id,
        action: data.action,
        resource_type: data.resource_type,
        resource_id: data.resource_id,
        changes: data.changes,
        ip_address: data.ip_address,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error('Failed to log audit:', error);
    }
  } catch (error) {
    console.error('Audit logging error:', error);
  }
}
