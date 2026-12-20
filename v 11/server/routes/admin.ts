import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuthTokenOnly } from '../middleware/auth.js';
import { LLMKeyManager, LLMProvider } from '../services/llmKeyManager.js';

const router = Router();
const pageSize = 1000;
const userIdSchema = z.string().uuid();
const blockSchema = z.object({ blocked: z.boolean() });
const inviteSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().email(),
  role: z.enum(['user', 'agency', 'influencer']),
  planId: z.string().nullable(),
});

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const { data: profile, error } = await getSupabase()
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('[Admin] Failed to verify administrator role:', error);
    return res.status(500).json({ error: 'Could not verify administrator access' });
  }
  if (profile?.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }

  next();
}

router.use(verifyAuthTokenOnly, requireAdmin);

router.get('/users', async (_req: Request, res: Response) => {
  const supabase = getSupabase();
  const authUsers = [];

  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) {
      console.error('[Admin] Failed to list auth users:', error);
      return res.status(500).json({ error: 'Failed to load users' });
    }

    authUsers.push(...data.users);
    if (data.users.length < pageSize) break;
  }

  if (authUsers.length === 0) {
    return res.json({ users: [] });
  }

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, full_name, email, avatar_url, role, plan_id')
    .in('id', authUsers.map(authUser => authUser.id));

  if (profilesError) {
    console.error('[Admin] Failed to load user profiles:', profilesError);
    return res.status(500).json({ error: 'Failed to load user profiles' });
  }

  const profilesById = new Map((profiles || []).map(profile => [profile.id, profile]));
  const users = authUsers.map(authUser => {
    const profile = profilesById.get(authUser.id);
    const metadata = authUser.user_metadata || {};
    return {
      id: authUser.id,
      name: profile?.full_name || metadata.full_name || authUser.email?.split('@')[0] || 'Unknown',
      email: authUser.email || profile?.email || 'No Email',
      avatar: profile?.avatar_url || metadata.avatar_url || '',
      role: profile?.role || 'user',
      planId: profile?.plan_id || null,
      joinDate: authUser.created_at,
      lastSignInAt: authUser.last_sign_in_at || null,
      bannedUntil: authUser.banned_until || null,
    };
  });

  return res.json({ users });
});

router.post('/users/invite', async (req: Request, res: Response) => {
  const body = inviteSchema.safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ error: 'A valid name, email, role, and plan are required' });
  }

  const supabase = getSupabase();
  const { data: invitation, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(
    body.data.email,
    { data: { full_name: body.data.name } }
  );
  if (inviteError || !invitation.user) {
    console.error('[Admin] Failed to invite user:', inviteError);
    return res.status(400).json({ error: inviteError?.message || 'Failed to invite user' });
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: invitation.user.id,
    full_name: body.data.name,
    email: body.data.email,
    role: body.data.role,
    plan_id: body.data.planId,
    avatar_url: '',
    updated_at: new Date().toISOString(),
  });
  if (profileError) {
    console.error('[Admin] Failed to create invited user profile:', profileError);
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError) {
      console.error('[Admin] Failed to remove partially-created invited user:', cleanupError);
    }
    return res.status(500).json({
      error: cleanupError
        ? 'Invitation was sent but profile setup failed. Contact support.'
        : 'Profile setup failed; the invitation was canceled.',
    });
  }

  return res.status(201).json({
    user: {
      id: invitation.user.id,
      name: body.data.name,
      email: body.data.email,
      avatar: '',
      role: body.data.role,
      planId: body.data.planId,
      joinDate: invitation.user.created_at,
      lastSignInAt: invitation.user.last_sign_in_at || null,
      bannedUntil: invitation.user.banned_until || null,
    },
  });
});

router.post('/users/:userId/block', async (req: Request, res: Response) => {
  const userId = userIdSchema.safeParse(req.params.userId);
  const body = blockSchema.safeParse(req.body);
  if (!userId.success || !body.success) {
    return res.status(400).json({ error: 'A valid user ID and blocked state are required' });
  }
  if (userId.data === req.user?.id) {
    return res.status(400).json({ error: 'You cannot block your own administrator account' });
  }

  const supabase = getSupabase();
  const { data: target, error: targetError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId.data)
    .maybeSingle();
  if (targetError) {
    console.error('[Admin] Failed to verify target user:', targetError);
    return res.status(500).json({ error: 'Could not verify target user' });
  }
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Administrator accounts cannot be blocked here' });
  }

  const { data, error } = await supabase.auth.admin.updateUserById(userId.data, {
    ban_duration: body.data.blocked ? '876000h' : 'none',
  });
  if (error) {
    console.error('[Admin] Failed to update user block status:', error);
    return res.status(500).json({ error: 'Failed to update user access' });
  }

  return res.json({
    blocked: Boolean(data.user.banned_until),
    bannedUntil: data.user.banned_until || null,
  });
});

router.delete('/users/:userId', async (req: Request, res: Response) => {
  const userId = userIdSchema.safeParse(req.params.userId);
  if (!userId.success) {
    return res.status(400).json({ error: 'A valid user ID is required' });
  }
  if (userId.data === req.user?.id) {
    return res.status(400).json({ error: 'You cannot delete your own administrator account' });
  }

  const supabase = getSupabase();
  const { data: target, error: targetError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId.data)
    .maybeSingle();
  if (targetError) {
    console.error('[Admin] Failed to verify target user:', targetError);
    return res.status(500).json({ error: 'Could not verify target user' });
  }
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Administrator accounts cannot be deleted here' });
  }

  const { error } = await supabase.auth.admin.deleteUser(userId.data);
  if (error) {
    console.error('[Admin] Failed to delete auth user:', error);
    return res.status(500).json({ error: 'Failed to delete user' });
  }

  return res.status(204).send();
});

// ──────────────────────────────────────────────────────────────────────────────
// System-wide API Key Management (Admin only)
// ──────────────────────────────────────────────────────────────────────────────

const systemApiKeySchema = z.object({
  provider: z.enum(['openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter']),
  modelName: z.string().trim().min(1).max(100),
  apiKey: z.string().trim().min(1),
});

// GET /api/admin/system/llm-keys — List configured system LLM keys (without exposing values)
router.get('/system/llm-keys', async (_req: Request, res: Response) => {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('system_llm_configs')
    .select('provider, model_name, is_active, created_at, updated_at')
    .order('provider');

  if (error) {
    console.error('[Admin] Failed to list system LLM keys:', error);
    return res.status(500).json({ error: 'Failed to load system LLM keys' });
  }

  return res.json({ keys: (data || []).map(k => ({
    provider: k.provider,
    modelName: k.model_name,
    isActive: k.is_active,
    createdAt: k.created_at,
    updatedAt: k.updated_at,
  })) });
});

// POST /api/admin/system/llm-keys — Save or update a system LLM API key
router.post('/system/llm-keys', async (req: Request, res: Response) => {
  const body = systemApiKeySchema.safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ error: 'Provider, model name, and API key are required' });
  }

  const { provider, modelName, apiKey } = body.data;

  // Validate the API key with the provider before saving
  const validation = await LLMKeyManager.validateAPIKey(provider as LLMProvider, apiKey);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error || 'Invalid API key' });
  }

  const saved = await LLMKeyManager.saveSystemAPIKey(provider as LLMProvider, modelName, apiKey);
  if (!saved.success) {
    console.error('[Admin] Failed to save system LLM key:', saved.error);
    return res.status(500).json({ error: 'Failed to save system API key' });
  }

  return res.status(201).json({
    provider,
    modelName,
    isActive: true,
  });
});

// DELETE /api/admin/system/llm-keys/:provider — Delete a system LLM API key
router.delete('/system/llm-keys/:provider', async (req: Request, res: Response) => {
  const provider = Array.isArray(req.params.provider) ? req.params.provider[0] : req.params.provider;
  if (!['openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter'].includes(provider)) {
    return res.status(400).json({ error: 'Invalid provider' });
  }

  const supabase = getSupabase();
  const { error } = await supabase
    .from('system_llm_configs')
    .delete()
    .eq('provider', provider);

  if (error) {
    console.error('[Admin] Failed to delete system LLM key:', error);
    return res.status(500).json({ error: 'Failed to delete system API key' });
  }

  return res.status(204).send();
});

export default router;
