import { Router, Request, Response } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuth, verifyAuthTokenOnly } from '../middleware/auth.js';

const router = Router();

async function insertWorkspaceMembership(
  supabase: ReturnType<typeof getSupabase>,
  workspaceId: string,
  userId: string
) {
  const candidateRoles = ['owner', 'admin', 'Admin', 'editor', 'Editor'];
  let lastErr: any = null;

  for (const role of candidateRoles) {
    const { error } = await supabase.from('workspace_members').insert({
      workspace_id: workspaceId,
      user_id: userId,
      role,
    });

    if (!error) return { ok: true as const, role };

    lastErr = error;
    const isRoleConstraint =
      String(error?.message || '').toLowerCase().includes('workspace_members_role_check') ||
      error?.code === '23514';

    if (!isRoleConstraint) break;
  }

  return { ok: false as const, error: lastErr };
}

function isWorkspaceAdminRole(role: string): boolean {
  const r = String(role || '').toLowerCase();
  return r === 'owner' || r === 'admin';
}

router.post('/', verifyAuthTokenOnly, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { name, accent_color, logo_url } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Workspace name is required' });
    }

    const { data: ws, error: wsErr } = await supabase
      .from('workspaces')
      .insert({
        name: String(name).trim(),
        accent_color: accent_color || null,
        logo_url: logo_url || null,
      })
      .select('id, name, accent_color, logo_url')
      .single();

    if (wsErr || !ws) {
      return res.status(500).json({ error: wsErr?.message || 'Failed to create workspace' });
    }

    const memberInsert = await insertWorkspaceMembership(supabase, ws.id, req.user!.id);

    if (!memberInsert.ok) {
      // best-effort rollback
      await supabase.from('workspaces').delete().eq('id', ws.id);
      return res.status(500).json({ error: memberInsert.error?.message || 'Failed to add workspace member' });
    }

    return res.json({ success: true, workspace: ws });
  } catch (error: any) {
    console.error('Create workspace error:', error);
    return res.status(500).json({ error: error.message || 'Failed to create workspace' });
  }
});

router.patch('/:id', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: member, error: memberErr } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', id)
      .eq('user_id', req.user!.id)
      .maybeSingle();

    if (memberErr || !member || !isWorkspaceAdminRole(member.role)) {
      return res.status(403).json({ error: 'Only workspace admins can update workspace settings' });
    }

    const updates: Record<string, any> = {};
    if (typeof req.body?.name === 'string') updates.name = req.body.name.trim();
    if ('accent_color' in req.body) updates.accent_color = req.body.accent_color || null;
    if ('logo_url' in req.body) updates.logo_url = req.body.logo_url || null;

    const { data, error } = await supabase
      .from('workspaces')
      .update(updates)
      .eq('id', id)
      .select('id, name, accent_color, logo_url')
      .single();

    if (error || !data) {
      return res.status(500).json({ error: error?.message || 'Failed to update workspace' });
    }

    return res.json({ success: true, workspace: data });
  } catch (error: any) {
    console.error('Update workspace error:', error);
    return res.status(500).json({ error: error.message || 'Failed to update workspace' });
  }
});

router.delete('/:id', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { id } = req.params as { id: string };

    const { data: member, error: memberErr } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', id)
      .eq('user_id', req.user!.id)
      .maybeSingle();

    if (memberErr || !member || !isWorkspaceAdminRole(member.role)) {
      return res.status(403).json({ error: 'Only workspace admins can delete workspace' });
    }

    const { error } = await supabase.from('workspaces').delete().eq('id', id);
    if (error) {
      return res.status(500).json({ error: error.message || 'Failed to delete workspace' });
    }

    return res.json({ success: true });
  } catch (error: any) {
    console.error('Delete workspace error:', error);
    return res.status(500).json({ error: error.message || 'Failed to delete workspace' });
  }
});

export default router;
