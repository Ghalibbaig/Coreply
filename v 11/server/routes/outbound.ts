import express, { Request, Response, Router } from 'express';
import { verifyAuth } from '../middleware/auth.js';
import { getSupabase } from '../lib/supabase.js';
import { VoiceCallingAdapter } from '../adapters/voiceAdapter.js';

const router: Router = express.Router();

async function dispatchLeadCall(workspaceId: string, campaign: any, lead: any) {
  const supabase = getSupabase();

  const callResult = await VoiceCallingAdapter.makeCall({
    workspaceId,
    to: String(lead.phone),
    agentId: campaign.assigned_agent_id || undefined,
    greeting: campaign.qualification_script || undefined,
    maxDuration: 5,
    enableRecording: true,
    enableTranscription: true,
  });

  if (!callResult.success) {
    return { success: false, error: callResult.error || 'Failed to start call' };
  }

  await supabase
    .from('outbound_campaign_leads')
    .update({
      stage: 'attempted',
      call_attempts: Number(lead.call_attempts || 0) + 1,
      last_call_at: new Date().toISOString(),
      last_call_status: 'queued_to_provider',
      updated_at: new Date().toISOString(),
    })
    .eq('id', lead.id);

  await supabase
    .from('voice_call_logs')
    .update({ campaign_id: campaign.id, lead_id: lead.id })
    .eq('workspace_id', workspaceId)
    .eq('call_sid', callResult.call_sid || '');

  return { success: true, call: callResult, lead_id: lead.id };
}

router.get('/campaigns', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('outbound_voice_campaigns')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.warn('[outbound] Falling back to empty campaign list:', error.message);
      return res.json({ success: true, campaigns: [] });
    }

    return res.json({ success: true, campaigns: data || [] });
  } catch (error) {
    console.error('Error loading campaigns:', error);
    return res.json({ success: true, campaigns: [] });
  }
});

router.post('/campaigns', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const {
      name,
      description,
      assigned_agent_id,
      timezone,
      max_attempts_per_lead,
      retry_delay_minutes,
      daily_call_limit,
      qualification_script,
    } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Campaign name is required' });
    }

    const payload = {
      workspace_id: req.workspace_id,
      name: String(name).trim(),
      description: description ? String(description) : null,
      assigned_agent_id: assigned_agent_id || null,
      timezone: timezone || 'UTC',
      max_attempts_per_lead: Number(max_attempts_per_lead || 3),
      retry_delay_minutes: Number(retry_delay_minutes || 30),
      daily_call_limit: Number(daily_call_limit || 200),
      qualification_script: qualification_script ? String(qualification_script) : null,
      created_by: req.user?.id || null,
    };

    const { data, error } = await supabase
      .from('outbound_voice_campaigns')
      .insert(payload)
      .select()
      .single();

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to create campaign' });
    }

    return res.json({ success: true, campaign: data });
  } catch (error) {
    console.error('Error creating campaign:', error);
    return res.status(500).json({ error: 'Failed to create campaign' });
  }
});

router.patch('/campaigns/:id', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const allowedFields = [
      'name',
      'description',
      'assigned_agent_id',
      'timezone',
      'max_attempts_per_lead',
      'retry_delay_minutes',
      'daily_call_limit',
      'qualification_script',
      'call_window_start',
      'call_window_end',
      'booking_enabled',
      'crm_sync_enabled',
      'form_capture_enabled',
      'metadata',
    ];

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    for (const field of allowedFields) {
      if (field in req.body) {
        updates[field] = req.body[field];
      }
    }

    if ('integration_webhooks' in req.body) {
      const { data: existingCampaign } = await supabase
        .from('outbound_voice_campaigns')
        .select('metadata')
        .eq('workspace_id', req.workspace_id)
        .eq('id', id)
        .maybeSingle();

      const currentMetadata = (existingCampaign?.metadata || {}) as Record<string, any>;
      updates.metadata = {
        ...currentMetadata,
        integration_webhooks: req.body.integration_webhooks || {},
      };
    }

    const { data, error } = await supabase
      .from('outbound_voice_campaigns')
      .update(updates)
      .eq('workspace_id', req.workspace_id)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Campaign not found or update failed' });
    }

    return res.json({ success: true, campaign: data });
  } catch (error) {
    console.error('Error updating campaign:', error);
    return res.status(500).json({ error: 'Failed to update campaign' });
  }
});

router.post('/campaigns/:id/status', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };
    const status = String(req.body?.status || '').toLowerCase();
    const allowed = new Set(['draft', 'active', 'paused', 'completed', 'archived']);

    if (!allowed.has(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const { data, error } = await supabase
      .from('outbound_voice_campaigns')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('workspace_id', req.workspace_id)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    return res.json({ success: true, campaign: data });
  } catch (error) {
    console.error('Error changing campaign status:', error);
    return res.status(500).json({ error: 'Failed to change campaign status' });
  }
});

router.post('/campaigns/:id/leads/import', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };
    const leads = Array.isArray(req.body?.leads) ? req.body.leads : [];

    if (leads.length === 0) {
      return res.status(400).json({ error: 'No leads provided' });
    }

    const rows = leads
      .filter((lead: any) => lead && lead.phone)
      .map((lead: any) => ({
        workspace_id: req.workspace_id,
        campaign_id: id,
        contact_id: lead.contact_id || null,
        full_name: lead.full_name || null,
        company: lead.company || null,
        phone: String(lead.phone),
        email: lead.email || null,
        timezone: lead.timezone || null,
        lead_source: lead.lead_source || null,
        stage: lead.stage || 'new',
        lead_score: typeof lead.lead_score === 'number' ? lead.lead_score : null,
        custom_fields: lead.custom_fields || {},
        next_call_at: lead.next_call_at || null,
        notes: lead.notes || null,
      }));

    if (rows.length === 0) {
      return res.status(400).json({ error: 'No valid leads with phone number' });
    }

    const { data, error } = await supabase
      .from('outbound_campaign_leads')
      .upsert(rows, { onConflict: 'campaign_id,phone' })
      .select('id');

    if (error) {
      return res.status(500).json({ error: 'Failed to import leads' });
    }

    return res.json({ success: true, imported: data?.length || 0 });
  } catch (error) {
    console.error('Error importing campaign leads:', error);
    return res.status(500).json({ error: 'Failed to import leads' });
  }
});

router.get('/campaigns/:id/leads', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data, error } = await supabase
      .from('outbound_campaign_leads')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .eq('campaign_id', id)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.warn('[outbound] Falling back to empty lead list:', error.message);
      return res.json({ success: true, leads: [] });
    }

    return res.json({ success: true, leads: data || [] });
  } catch (error) {
    console.error('Error loading campaign leads:', error);
    return res.json({ success: true, leads: [] });
  }
});

router.get('/campaigns/:id/leads/export', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: campaign } = await supabase
      .from('outbound_voice_campaigns')
      .select('name')
      .eq('workspace_id', req.workspace_id)
      .eq('id', id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('outbound_campaign_leads')
      .select('id, full_name, phone, email, company, stage, call_attempts, last_call_status, next_call_at, updated_at')
      .eq('workspace_id', req.workspace_id)
      .eq('campaign_id', id)
      .order('created_at', { ascending: false })
      .limit(5000);

    if (error) {
      return res.status(500).json({ error: 'Failed to export leads' });
    }

    const escapeCsv = (value: unknown) => {
      const raw = String(value ?? '');
      if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
        return `"${raw.replace(/"/g, '""')}"`;
      }
      return raw;
    };

    const rows = data || [];
    const header = [
      'id',
      'full_name',
      'phone',
      'email',
      'company',
      'stage',
      'call_attempts',
      'last_call_status',
      'next_call_at',
      'updated_at',
    ];

    const csv = [header, ...rows.map((row: any) => header.map((key) => escapeCsv(row[key])))]
      .map((line) => line.join(','))
      .join('\n');

    const campaignName = String(campaign?.name || 'campaign').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${campaignName}-leads.csv"`);
    return res.status(200).send(csv);
  } catch (error) {
    console.error('Error exporting campaign leads:', error);
    return res.status(500).json({ error: 'Failed to export leads' });
  }
});

router.post('/campaigns/:id/call-next', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: campaign, error: campaignError } = await supabase
      .from('outbound_voice_campaigns')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .eq('id', id)
      .single();

    if (campaignError || !campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    if (!campaign.assigned_agent_id) {
      return res.status(400).json({ error: 'Assign an outbound agent before calling leads' });
    }

    const { data: lead, error: leadError } = await supabase
      .from('outbound_campaign_leads')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .eq('campaign_id', id)
      .eq('do_not_call', false)
      .in('stage', ['new', 'queued', 'attempted'])
      .or(`next_call_at.is.null,next_call_at.lte.${new Date().toISOString()}`)
      .order('next_call_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (leadError || !lead) {
      return res.status(404).json({ error: 'No lead available to call' });
    }

    const result = await dispatchLeadCall(req.workspace_id!, campaign, lead);
    if (!result.success) {
      return res.status(400).json({ error: result.error || 'Failed to call next lead' });
    }

    return res.json(result);
  } catch (error) {
    console.error('Error calling next lead:', error);
    return res.status(500).json({ error: 'Failed to call next lead' });
  }
});

router.post('/campaigns/:id/call-batch', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };
    const batchSizeRaw = Number(req.body?.batch_size || 5);
    const batchSize = Number.isFinite(batchSizeRaw) ? Math.max(1, Math.min(25, Math.floor(batchSizeRaw))) : 5;

    const { data: campaign, error: campaignError } = await supabase
      .from('outbound_voice_campaigns')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .eq('id', id)
      .single();

    if (campaignError || !campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    if (!campaign.assigned_agent_id) {
      return res.status(400).json({ error: 'Assign an outbound agent before batch calling' });
    }

    const nowIso = new Date().toISOString();
    const { data: leads, error: leadError } = await supabase
      .from('outbound_campaign_leads')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .eq('campaign_id', id)
      .eq('do_not_call', false)
      .in('stage', ['new', 'queued', 'attempted'])
      .or(`next_call_at.is.null,next_call_at.lte.${nowIso}`)
      .order('next_call_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(batchSize);

    if (leadError) {
      return res.status(500).json({ error: 'Failed to load batch leads' });
    }

    const queue = leads || [];
    if (queue.length === 0) {
      return res.status(404).json({ error: 'No leads available for batch call' });
    }

    const started: Array<{ lead_id: string; call_sid?: string }> = [];
    const failed: Array<{ lead_id: string; error: string }> = [];

    for (const lead of queue) {
      const result = await dispatchLeadCall(req.workspace_id!, campaign, lead);
      if (result.success) {
        started.push({ lead_id: String(result.lead_id), call_sid: result.call?.call_sid });
      } else {
        failed.push({ lead_id: String(lead.id), error: result.error || 'Failed to call lead' });
      }
    }

    return res.json({
      success: true,
      requested: batchSize,
      attempted: queue.length,
      started,
      failed,
    });
  } catch (error) {
    console.error('Error running call batch:', error);
    return res.status(500).json({ error: 'Failed to run batch calls' });
  }
});

router.get('/campaigns/:id/stats', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const [leadRes, callsRes, apptRes] = await Promise.all([
      supabase
        .from('outbound_campaign_leads')
        .select('stage, call_attempts', { count: 'exact' })
        .eq('workspace_id', req.workspace_id)
        .eq('campaign_id', id),
      supabase
        .from('voice_call_logs')
        .select('status, duration_seconds', { count: 'exact' })
        .eq('workspace_id', req.workspace_id)
        .eq('campaign_id', id),
      supabase
        .from('outbound_campaign_appointments')
        .select('id', { count: 'exact' })
        .eq('workspace_id', req.workspace_id)
        .eq('campaign_id', id),
    ]);

    if (leadRes.error || callsRes.error || apptRes.error) {
      return res.status(500).json({ error: 'Failed to load campaign stats' });
    }

    const leads = leadRes.data || [];
    const calls = callsRes.data || [];

    const bookedLeads = leads.filter((lead: any) => lead.stage === 'booked').length;
    const connectedCalls = calls.filter((call: any) => ['in-progress', 'completed'].includes(String(call.status || '').toLowerCase())).length;
    const totalDurationSeconds = calls.reduce((sum: number, call: any) => sum + Math.max(0, Number(call.duration_seconds || 0)), 0);
    const totalCalls = calls.length;

    return res.json({
      success: true,
      stats: {
        total_leads: leadRes.count || leads.length,
        total_calls: callsRes.count || totalCalls,
        connected_calls: connectedCalls,
        booked_leads: bookedLeads,
        appointments: apptRes.count || 0,
        average_talk_seconds: totalCalls > 0 ? Math.round(totalDurationSeconds / totalCalls) : 0,
      }
    });
  } catch (error) {
    console.error('Error loading campaign stats:', error);
    return res.status(500).json({ error: 'Failed to load campaign stats' });
  }
});

export default router;
