import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { getSupabase } from '../lib/supabase.js';

/**
 * Rate limiter for general API endpoints (100 requests per 15 minutes)
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter for Gemini AI calls (20 requests per hour)
 */
export const geminiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  message: 'AI request quota exceeded. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    // Allow admin users to bypass
    return req.user?.id === process.env.ADMIN_USER_ID;
  },
});

/**
 * Plan-based rate limit control
 * Reads plan from workspace_plans (active subscription) or workspaces.plan_id fallback,
 * then loads machine-readable limits from billing_plans.plan_limits.
 */
export async function checkPlanLimits(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    if (!req.workspace_id || !req.user) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // 1. Resolve plan id: active subscription row first, fallback to workspaces.plan_id
    const { data: ws, error: wsError } = await supabase
      .from('workspaces')
      .select('plan_id')
      .eq('id', req.workspace_id)
      .single();

    if (wsError || !ws) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    const { data: subPlan } = await supabase
      .from('workspace_plans')
      .select('plan, plan_expiry, status')
      .eq('workspace_id', req.workspace_id)
      .eq('status', 'active')
      .maybeSingle();

    // 2. Check subscription expiry
    if (subPlan && subPlan.plan !== 'free' && subPlan.plan_expiry) {
      if (new Date(subPlan.plan_expiry) < new Date()) {
        return res.status(402).json({
          error: 'Subscription expired',
          upgrade_required: true,
        });
      }
    }

    const resolvedPlanId = subPlan?.plan || ws.plan_id || 'starter';

    // 3. Load machine-readable limits from billing_plans
    const { data: bp } = await supabase
      .from('billing_plans')
      .select('plan_limits')
      .eq('id', resolvedPlanId)
      .maybeSingle();

    const defaultLimits = {
      max_agents: 2,
      max_messages_per_month: 1000,
      max_voice_minutes: 0,
      max_storage_mb: 500,
      max_api_calls_per_month: 5000,
      max_workspaces: 1,
    };

    const limits = { ...defaultLimits, ...(bp?.plan_limits || {}) };

    // normalise: -1 means unlimited (enterprise/agency)
    const planLimits = {
      dailyMessages:   limits.max_messages_per_month === -1 ? -1 : Math.ceil(limits.max_messages_per_month / 30),
      monthlyMessages: limits.max_messages_per_month,
      voiceMinutes:    limits.max_voice_minutes,
      storageMb:       limits.max_storage_mb,
      apiCallsMonthly: limits.max_api_calls_per_month,
      maxAgents:       limits.max_agents,
    };

    res.locals.planLimits   = planLimits;
    res.locals.plan         = resolvedPlanId;
    res.locals.rawPlanLimits = limits;

    next();
  } catch (error: any) {
    console.error('Plan limits check error:', error);
    res.status(500).json({ error: 'Plan verification failed' });
  }
}

/**
 * Check usage quota before AI operations.
 * Uses workspace_usage.messages_used for the current billing period.
 */
export async function checkUsageQuota(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supabase = getSupabase();
    if (!req.workspace_id) {
      return res.status(403).json({ error: 'Workspace not found' });
    }

    const planLimits = res.locals.planLimits;
    if (!planLimits) {
      return next(); // let it pass; plan limits not available means we couldn't load them
    }

    // Skip quota check for unlimited plans
    if (planLimits.monthlyMessages === -1) {
      res.locals.quotaRemaining = -1;
      return next();
    }

    // Read current-period message usage from workspace_usage table
    const periodStart = new Date();
    periodStart.setDate(1);
    periodStart.setHours(0, 0, 0, 0);
    const periodStartStr = periodStart.toISOString().split('T')[0];

    const { data: usage } = await supabase
      .from('workspace_usage')
      .select('messages_used')
      .eq('workspace_id', req.workspace_id)
      .eq('period_start', periodStartStr)
      .maybeSingle();

    const messagesUsed = usage?.messages_used || 0;

    if (planLimits.monthlyMessages > 0 && messagesUsed >= planLimits.monthlyMessages) {
      return res.status(429).json({
        error: 'Monthly message limit reached',
        limit: planLimits.monthlyMessages,
        used: messagesUsed,
        reset_at: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      });
    }

    res.locals.quotaRemaining = planLimits.monthlyMessages - messagesUsed;

    next();
  } catch (error: any) {
    console.error('Usage quota check error:', error);
    // Non-fatal: let the request through rather than blocking on a quota error
    next();
  }
}
