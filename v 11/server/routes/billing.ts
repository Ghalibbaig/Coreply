import { Router, Request, Response } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validation.js';
import { createSubscriptionSchema, updateSubscriptionSchema } from '../schemas/validation.js';
import { logAudit } from '../services/usageTracking.js';

/**
 * Note: This is the server-side route structure.
 * You'll need to install: npm install stripe
 * And add STRIPE_SECRET_KEY to your .env
 */

const router = Router();

function resolveStripePriceId(plan: string, clientPriceId?: string): string | null {
  if (typeof clientPriceId === 'string' && clientPriceId.trim().length > 0) {
    return clientPriceId.trim();
  }

  switch (String(plan).toLowerCase()) {
    case 'starter':
      return process.env.STRIPE_STARTER_PRICE_ID || null;
    case 'pro':
      return process.env.STRIPE_PRO_PRICE_ID || null;
    default:
      return null;
  }
}

function getFrontendUrl(req: Request): string {
  if (process.env.FRONTEND_URL) {
    return process.env.FRONTEND_URL;
  }

  const origin = req.headers.origin;
  if (origin && typeof origin === 'string') {
    return origin;
  }

  return 'http://localhost:5173';
}

// Lazy import Stripe to avoid error if key not configured
let stripe: any = null;
if (process.env.STRIPE_SECRET_KEY) {
  const Stripe = (await import('stripe')).default;
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
  });
}

/**
 * GET /api/billing/plans
 * Get available subscription plans
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const plans = {
      free: {
        id: 'free',
        name: 'Free',
        price: 0,
        currency: 'USD',
        billing_period: 'monthly',
        limits: {
          daily_messages: 10,
          monthly_requests: 100,
          users: 1,
          agents: 1,
          integrations: 0,
        },
        features: [
          'Up to 10 messages/day',
          '1 Agent',
          'Chat History',
          'Basic Support',
        ],
      },
      starter: {
        id: 'starter',
        name: 'Starter',
        price: 29,
        currency: 'USD',
        billing_period: 'monthly',
        stripe_price_id: process.env.STRIPE_STARTER_PRICE_ID,
        limits: {
          daily_messages: 100,
          monthly_requests: 3000,
          users: 3,
          agents: 5,
          integrations: 2,
        },
        features: [
          'Up to 100 messages/day',
          'Up to 5 Agents',
          '3 Team Members',
          'WhatsApp + 1 Integration',
          'Email Support',
          'Analytics',
        ],
      },
      pro: {
        id: 'pro',
        name: 'Professional',
        price: 99,
        currency: 'USD',
        billing_period: 'monthly',
        stripe_price_id: process.env.STRIPE_PRO_PRICE_ID,
        limits: {
          daily_messages: 1000,
          monthly_requests: 50000,
          users: 10,
          agents: 25,
          integrations: 10,
        },
        features: [
          'Up to 1000 messages/day',
          'Up to 25 Agents',
          '10 Team Members',
          'All Integrations',
          'Priority Support',
          'Advanced Analytics',
          'Webhook Access',
        ],
      },
      enterprise: {
        id: 'enterprise',
        name: 'Enterprise',
        price: 'custom',
        currency: 'USD',
        billing_period: 'annual',
        limits: {
          daily_messages: -1, // unlimited
          monthly_requests: -1,
          users: -1,
          agents: -1,
          integrations: -1,
        },
        features: [
          'Unlimited Everything',
          'Dedicated Account Manager',
          'Custom Integrations',
          '24/7 Premium Support',
          'SLA Guarantee',
          'White-label Option',
        ],
      },
    };

    res.json({ plans });
  } catch (error: any) {
    console.error('Plans fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/billing/workspace/:workspaceId
 * Get workspace subscription status
 */
router.get(
  '/workspace/:workspaceId',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { workspaceId } = req.params;

      // Verify user has access to this workspace
      const { data: membership, error: memError } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', req.user?.id)
        .single();

      if (memError || !membership) {
        return res.status(403).json({ error: 'No access to this workspace' });
      }

      // Get subscription info
      const { data: plan, error: planError } = await supabase
        .from('workspace_plans')
        .select('*')
        .eq('workspace_id', workspaceId)
        .single();

      if (planError && planError.code !== 'PGRST116') {
        throw planError;
      }

      // Get usage stats
      const today = new Date().toISOString().split('T')[0];
      const { data: usage } = await supabase
        .from('usage_logs')
        .select('count', { count: 'exact' })
        .eq('workspace_id', workspaceId)
        .eq('created_date', today);

      res.json({
        workspace_id: workspaceId,
        subscription: plan || {
          plan: 'free',
          status: 'active',
          created_at: new Date().toISOString(),
        },
        usage_today: usage?.length || 0,
        role: membership.role,
      });
    } catch (error: any) {
      console.error('Billing info error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/billing/create-checkout-session
 * Create Stripe checkout session for upgrading subscription
 */
router.post(
  '/create-checkout-session',
  verifyAuth,
  validateBody(createSubscriptionSchema),
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      if (!stripe) {
        return res.status(503).json({ error: 'Billing not configured' });
      }

      const { workspace_id, plan, stripe_price_id } = req.body;
      const resolvedStripePriceId = resolveStripePriceId(plan, stripe_price_id);

      if (!resolvedStripePriceId) {
        return res.status(400).json({
          error: `Stripe price is not configured for plan '${plan}'.`,
        });
      }

      // Verify user has access
      const { data: membership } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspace_id)
        .eq('user_id', req.user?.id)
        .single();

      const role = String(membership?.role || '').toLowerCase();
      if (!membership || (role !== 'owner' && role !== 'admin')) {
        return res.status(403).json({ error: 'Only workspace owner can upgrade' });
      }

      // Get workspace info
      const { data: workspace } = await supabase
        .from('workspaces')
        .select('id, name')
        .eq('id', workspace_id)
        .single();

      if (!workspace) {
        return res.status(404).json({ error: 'Workspace not found' });
      }

      // Create checkout session
      const frontendUrl = getFrontendUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [
          {
            price: resolvedStripePriceId,
            quantity: 1,
          },
        ],
        customer_email: req.user?.email,
        metadata: {
          workspace_id,
          plan,
          user_id: req.user?.id,
        },
        success_url: `${frontendUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${frontendUrl}/billing/cancel`,
      });

      res.json({
        checkout_url: session.url,
        session_id: session.id,
      });
    } catch (error: any) {
      console.error('Checkout session error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/billing/webhook
 * Stripe webhook handler for subscription events
 */
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    if (!stripe) {
      return res.status(503).json({ error: 'Billing not configured' });
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      return res.status(503).json({ error: 'Stripe webhook secret not configured' });
    }

    const signature = req.headers['stripe-signature'] as string;
    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));

    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    switch (event.type) {
      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const { workspace_id, plan } = subscription.metadata;

        // Update subscription in DB
        await supabase
          .from('workspace_plans')
          .update({
            plan,
            stripe_subscription_id: subscription.id,
            status: subscription.status,
            plan_expiry: new Date(subscription.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('workspace_id', workspace_id);

        await logAudit({
          workspace_id,
          user_id: 'stripe', // system event
          action: 'UPDATE_SUBSCRIPTION',
          resource_type: 'subscription',
          resource_id: subscription.id,
          changes: { status: subscription.status, plan },
        });

        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        const { workspace_id } = subscription.metadata;

        // Downgrade to free plan
        await supabase
          .from('workspace_plans')
          .update({
            plan: 'free',
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('workspace_id', workspace_id);

        await logAudit({
          workspace_id,
          user_id: 'stripe',
          action: 'CANCEL_SUBSCRIPTION',
          resource_type: 'subscription',
          resource_id: subscription.id,
        });

        break;
      }

      case 'invoice.paid': {
        const invoice = event.data.object;
        const { workspace_id } = invoice.metadata;

        console.log(`✅ Invoice paid for workspace: ${workspace_id}`);

        await logAudit({
          workspace_id,
          user_id: 'stripe',
          action: 'INVOICE_PAID',
          resource_type: 'invoice',
          resource_id: invoice.id,
        });

        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        const { workspace_id } = invoice.metadata;

        console.log(`❌ Invoice failed for workspace: ${workspace_id}`);

        await logAudit({
          workspace_id,
          user_id: 'stripe',
          action: 'INVOICE_FAILED',
          resource_type: 'invoice',
          resource_id: invoice.id,
        });

        break;
      }
    }

    res.json({ received: true });
  } catch (error: any) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /api/billing/usage/:workspaceId
 * Get detailed usage for billing purposes
 */
router.get(
  '/usage/:workspaceId',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { workspaceId } = req.params;

      // Verify access
      const { data: membership } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', req.user?.id)
        .single();

      if (!membership) {
        return res.status(403).json({ error: 'No access' });
      }

      // Get subscription plan
      const { data: plan } = await supabase
        .from('workspace_plans')
        .select('plan')
        .eq('workspace_id', workspaceId)
        .single();

      // Get usage by action type
      const { data: usage } = await supabase
        .from('usage_logs')
        .select('action, count', { count: 'exact' })
        .eq('workspace_id', workspaceId)
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      const breakdownByAction: Record<string, number> = {};
      usage?.forEach((row: any) => {
        breakdownByAction[row.action as string] = (breakdownByAction[row.action as string] || 0) + 1;
      });

      res.json({
        workspace_id: workspaceId,
        current_plan: plan?.plan || 'free',
        period: 'last_30_days',
        total_requests: usage?.length || 0,
        breakdown: breakdownByAction,
      });
    } catch (error: any) {
      console.error('Usage error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

export default router;
