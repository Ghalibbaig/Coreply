import { Router, Request, Response } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuth } from '../middleware/auth.js';

const router = Router();

function roleRank(role: string): number {
  const r = String(role || '').toLowerCase();
  if (r === 'owner' || r === 'admin') return 3;
  if (r === 'editor') return 2;
  return 1;
}

async function getWorkspaceRole(workspaceId: string, userId: string): Promise<string | null> {
  const supabase = getSupabase();
  const { data } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .maybeSingle();

  return data?.role || null;
}

router.post('/', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const {
      workspace_id,
      name,
      status,
      category,
      channels,
      config,
    } = req.body || {};

    if (!workspace_id || !name) {
      return res.status(400).json({ error: 'workspace_id and name are required' });
    }

    const role = await getWorkspaceRole(String(workspace_id), req.user!.id);
    if (!role || roleRank(role) < 2) {
      return res.status(403).json({ error: 'Only editors/admins can create agents' });
    }

    const { data, error } = await supabase
      .from('agents')
      .insert({
        workspace_id,
        name,
        status: status || 'Draft',
        category: category || 'Custom Bot',
        channels: Array.isArray(channels) ? channels : ['web'],
        config: config || {},
      })
      .select()
      .single();

    if (error || !data) {
      return res.status(500).json({ error: error?.message || 'Failed to create agent' });
    }

    return res.json({ success: true, agent: data });
  } catch (error: any) {
    console.error('Create agent error:', error);
    return res.status(500).json({ error: error.message || 'Failed to create agent' });
  }
});

router.patch('/:id', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: existing, error: existingErr } = await supabase
      .from('agents')
      .select('id, workspace_id')
      .eq('id', id)
      .maybeSingle();

    if (existingErr || !existing) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    const role = await getWorkspaceRole(existing.workspace_id, req.user!.id);
    if (!role || roleRank(role) < 2) {
      return res.status(403).json({ error: 'Only editors/admins can update agents' });
    }

    const updates: Record<string, any> = {};
    const allowed = ['name', 'status', 'category', 'channels', 'config'];
    for (const field of allowed) {
      if (field in req.body) {
        updates[field] = req.body[field];
      }
    }

    if ('status' in updates && !['Live', 'Draft', 'Training'].includes(updates.status)) {
      return res.status(400).json({ error: 'status must be Live, Draft or Training' });
    }

    const { data, error } = await supabase
      .from('agents')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return res.status(500).json({ error: error?.message || 'Failed to update agent' });
    }

    return res.json({ success: true, agent: data });
  } catch (error: any) {
    console.error('Update agent error:', error);
    return res.status(500).json({ error: error.message || 'Failed to update agent' });
  }
});

router.delete('/:id', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: existing, error: existingErr } = await supabase
      .from('agents')
      .select('id, workspace_id')
      .eq('id', id)
      .maybeSingle();

    if (existingErr || !existing) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    const role = await getWorkspaceRole(existing.workspace_id, req.user!.id);
    if (!role || roleRank(role) < 3) {
      return res.status(403).json({ error: 'Only workspace admins can delete agents' });
    }

    await supabase.from('contacts').update({ assigned_agent_id: null }).eq('assigned_agent_id', id);
    await supabase.from('inbox_conversations').update({ agent_id: null }).eq('agent_id', id);
    await supabase.from('calendar_events').update({ agent_id: null }).eq('agent_id', id);

    const { error } = await supabase.from('agents').delete().eq('id', id);
    if (error) {
      return res.status(500).json({ error: error.message || 'Failed to delete agent' });
    }

    return res.json({ success: true });
  } catch (error: any) {
    console.error('Delete agent error:', error);
    return res.status(500).json({ error: error.message || 'Failed to delete agent' });
  }
});

export default router;
