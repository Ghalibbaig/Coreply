import { Request, Response, NextFunction } from 'express';
import { getSupabase } from '../lib/supabase.js';

function isEmailConfirmed(user: any): boolean {
  return !!(user?.email_confirmed_at || user?.confirmed_at);
}

// Extend Express Request to include auth data
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        workspace_id: string;
      };
      workspace_id?: string;
      agent_id?: string;
    }
  }
}

/**
 * Verify Supabase JWT token from Authorization header
 */
export async function verifyAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing authorization token' });
    }

    const token = authHeader.slice(7); // Remove "Bearer "

    // Verify token with Supabase
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (!isEmailConfirmed(data.user)) {
      return res.status(403).json({ error: 'Email confirmation required' });
    }

    // Resolve workspace: prefer explicit header. If omitted, only allow implicit
    // resolution when user belongs to exactly one workspace.
    const requestedWorkspaceId =
      (req.headers['x-workspace-id'] as string | undefined) ||
      (typeof req.body?.workspace_id === 'string' ? req.body.workspace_id : undefined) ||
      (typeof req.query?.workspace_id === 'string' ? req.query.workspace_id : undefined);
    let resolvedWorkspaceId: string;

    if (requestedWorkspaceId) {
      // Verify the user is actually a member of the requested workspace
      const { data: memberCheck, error: memberErr } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', data.user.id)
        .eq('workspace_id', requestedWorkspaceId)
        .maybeSingle();

      if (memberErr || !memberCheck) {
        return res.status(403).json({ error: 'No access to requested workspace' });
      }
      resolvedWorkspaceId = memberCheck.workspace_id;
    } else {
      const { data: memberships, error: wsError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', data.user.id)
        .limit(2);

      if (wsError || !memberships || memberships.length === 0) {
        return res.status(403).json({ error: 'User workspace not found' });
      }

      if (memberships.length > 1) {
        return res.status(400).json({
          error: 'Missing x-workspace-id header for multi-workspace user',
        });
      }

      resolvedWorkspaceId = memberships[0].workspace_id;
    }

    // Attach user and workspace to request
    req.user = {
      id: data.user.id,
      email: data.user.email || '',
      workspace_id: resolvedWorkspaceId
    };
    req.workspace_id = resolvedWorkspaceId;

    next();
  } catch (error: any) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

/**
 * Verify Supabase JWT token only (no workspace resolution/membership checks).
 * Use for operations that can run without an existing workspace context.
 */
export async function verifyAuthTokenOnly(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing authorization token' });
    }

    const token = authHeader.slice(7);
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (!isEmailConfirmed(data.user)) {
      return res.status(403).json({ error: 'Email confirmation required' });
    }

    req.user = {
      id: data.user.id,
      email: data.user.email || '',
      workspace_id: '',
    };

    next();
  } catch (error: any) {
    console.error('Token-only auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

/**
 * Extract workspace_id and agent_id from request body or query
 */
export function extractWorkspaceAndAgent(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const workspace_id = req.body.workspace_id || req.query.workspace_id;
    const agent_id = req.body.agent_id || req.query.agent_id;

    if (!workspace_id) {
      return res.status(400).json({ error: 'Missing workspace_id' });
    }

    if (!agent_id) {
      return res.status(400).json({ error: 'Missing agent_id' });
    }

    req.workspace_id = workspace_id as string;
    req.agent_id = agent_id as string;

    next();
  } catch (error: any) {
    console.error('Extract middleware error:', error);
    res.status(500).json({ error: 'Request parsing failed' });
  }
}

/**
 * Verify user has access to workspace
 */
export async function verifyWorkspaceAccess(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    if (!req.user || !req.workspace_id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Verify user belongs to this workspace
    const { data, error } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', req.workspace_id)
      .eq('user_id', req.user.id)
      .single();

    if (error || !data) {
      return res.status(403).json({ error: 'No access to this workspace' });
    }

    next();
  } catch (error: any) {
    console.error('Workspace access check error:', error);
    res.status(500).json({ error: 'Access verification failed' });
  }
}

/**
 * Verify agent belongs to workspace
 */
export async function verifyAgentOwnership(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    if (!req.workspace_id || !req.agent_id) {
      return res.status(400).json({ error: 'Missing workspace_id or agent_id' });
    }

    const { data, error } = await supabase
      .from('agents')
      .select('id')
      .eq('id', req.agent_id)
      .eq('workspace_id', req.workspace_id)
      .single();

    if (error || !data) {
      return res.status(403).json({ error: 'Agent not found in workspace' });
    }

    next();
  } catch (error: any) {
    console.error('Agent ownership check error:', error);
    res.status(500).json({ error: 'Agent verification failed' });
  }
}
