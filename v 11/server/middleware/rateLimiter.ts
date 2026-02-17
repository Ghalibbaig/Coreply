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
 * Check user's subscription plan and enforce usage limits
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

    // Get workspace subscription plan
    const { data: workspace, error: wsError } = await supabase
      .from('workspaces')
      .select('plan, plan_expiry, usage')
      .eq('id', req.workspace_id)
      .single();

    if (wsError || !workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    // Check if plan is still active
    if (workspace.plan !== 'free' && workspace.plan_expiry) {
      const expiryDate = new Date(workspace.plan_expiry);
      if (expiryDate < new Date()) {
        return res.status(402).json({ 
          error: 'Subscription expired',
          upgrade_required: true 
        });
      }
    }

    // Define plan limits
    const planLimits: Record<string, { dailyMessages: number; monthlyRequests: number }> = {
      free: { dailyMessages: 10, monthlyRequests: 100 },
      starter: { dailyMessages: 100, monthlyRequests: 3000 },
      pro: { dailyMessages: 1000, monthlyRequests: 50000 },
      enterprise: { dailyMessages: -1, monthlyRequests: -1 }, // Unlimited
    };

    const limits = planLimits[workspace.plan] || planLimits.free;

    // Store limits info for logging
    req.user.workspace_id = req.workspace_id; // Ensure workspace_id is in request
    res.locals.planLimits = limits;
    res.locals.plan = workspace.plan;

    next();
  } catch (error: any) {
    console.error('Plan limits check error:', error);
    res.status(500).json({ error: 'Plan verification failed' });
  }
}

/**
 * Check usage quota before AI operations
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
      return res.status(500).json({ error: 'Plan limits not available' });
    }

    // Get today's usage
    const today = new Date().toISOString().split('T')[0];
    const { data: usage, error: usageError } = await supabase
      .from('usage_logs')
      .select('count')
      .eq('workspace_id', req.workspace_id)
      .eq('date', today)
      .single();

    const dailyUsage = usage?.count || 0;

    // Check daily limit (unlimited for enterprise)
    if (planLimits.dailyMessages > 0 && dailyUsage >= planLimits.dailyMessages) {
      return res.status(429).json({
        error: 'Daily message limit reached',
        limit: planLimits.dailyMessages,
        used: dailyUsage,
        reset_at: new Date(new Date().getTime() + 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    // Attach quota info to response
    res.locals.quotaRemaining = planLimits.dailyMessages - dailyUsage;

    next();
  } catch (error: any) {
    console.error('Usage quota check error:', error);
    res.status(500).json({ error: 'Quota check failed' });
  }
}
