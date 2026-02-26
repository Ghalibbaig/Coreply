import { Router, Request, Response } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { TwilioWhatsAppAdapter, FacebookMessengerAdapter, InstagramMessagingAdapter } from '../adapters/messagingAdapters.js';
import { GoogleSheetsAdapter } from '../adapters/googleSheetsAdapter.js';
import { logUsage, logAudit } from '../services/usageTracking.js';
import { verifyAuth, extractWorkspaceAndAgent, verifyWorkspaceAccess, verifyAgentOwnership } from '../middleware/auth.js';
import { queueWebhookMessage } from '../services/messageRouting.js';

const router = Router();

/**
 * POST /api/integrations/whatsapp/send
 * Send WhatsApp message via Twilio
 */
router.post(
  '/whatsapp/send',
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { to, message } = req.body;

      if (!to || !message) {
        return res.status(400).json({ error: 'Missing to or message' });
      }

      // Get workspace integration config
      const { data: workspace, error: wsError } = await supabase
        .from('workspace_integrations')
        .select('config')
        .eq('workspace_id', req.workspace_id)
        .eq('provider', 'whatsapp')
        .single();

      if (wsError || !workspace) {
        return res.status(404).json({ error: 'WhatsApp integration not configured' });
      }

      const config = workspace.config;
      const adapter = new TwilioWhatsAppAdapter({
        accountSid: config.accountSid,
        authToken: config.authToken,
        phoneNumber: config.phoneNumber,
      });

      const result = await adapter.sendMessage({
        to,
        body: message,
      });

      if (!result.success) {
        await logUsage({
          workspace_id: req.workspace_id!,
          user_id: req.user!.id,
          agent_id: req.agent_id!,
          action: 'whatsapp_send',
          status: 'failed',
        });
        return res.status(500).json({ error: result.error });
      }

      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'whatsapp_send',
        status: 'success',
      });

      await logAudit({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        action: 'SEND_WHATSAPP',
        resource_type: 'whatsapp_message',
        resource_id: result.messageSid || 'unknown',
      });

      res.json({
        success: true,
        messageSid: result.messageSid,
      });
    } catch (error: any) {
      console.error('WhatsApp send error:', error);
      await logUsage({
        workspace_id: req.workspace_id || 'unknown',
        user_id: req.user?.id || 'unknown',
        agent_id: req.agent_id || 'unknown',
        action: 'whatsapp_send',
        status: 'failed',
      });
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/integrations/whatsapp/webhook
 * Receive incoming WhatsApp messages
 */
router.post('/whatsapp/webhook', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const { workspace_id } = req.body;

    // Get workspace integration config
    const { data: workspace, error: wsError } = await supabase
      .from('workspace_integrations')
      .select('config')
      .eq('workspace_id', workspace_id)
      .eq('provider', 'whatsapp')
      .single();

    if (wsError || !workspace) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    const config = workspace.config;
    const adapter = new TwilioWhatsAppAdapter({
      accountSid: config.accountSid,
      authToken: config.authToken,
      phoneNumber: config.phoneNumber,
    });

    // Verify webhook signature
    const signature = req.headers['x-twilio-signature'] as string;
    const isValid = adapter.verifyWebhookSignature(
      JSON.stringify(req.body),
      signature,
      `${process.env.BASE_URL}/api/integrations/whatsapp/webhook`
    );

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Parse message
    const message = adapter.parseIncomingMessage(req.body);

    if (message) {
      // Store raw in incoming_messages for audit trail
      await supabase.from('incoming_messages').insert([
        {
          workspace_id,
          provider: 'whatsapp',
          from: message.from,
          body: message.body,
          media_url: message.mediaUrl,
          created_at: new Date().toISOString(),
        },
      ]).then(({ error }) => {
        if (error) console.error('Failed to store raw message:', error);
      });

      // Route through inbox pipeline (writes inbox_conversations + inbox_messages)
      queueWebhookMessage(workspace_id, 'whatsapp', message.from, message.body, message.mediaUrl)
        .catch((err: any) => console.error('Failed to route WhatsApp message:', err));
    }

    res.status(200).send('OK');
  } catch (error: any) {
    console.error('WhatsApp webhook error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/integrations/facebook/send
 * Send Facebook Messenger message
 */
router.post(
  '/facebook/send',
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { recipientId, message } = req.body;

      if (!recipientId || !message) {
        return res.status(400).json({ error: 'Missing recipientId or message' });
      }

      // Get workspace integration config
      const { data: workspace, error: wsError } = await supabase
        .from('workspace_integrations')
        .select('config')
        .eq('workspace_id', req.workspace_id)
        .eq('provider', 'facebook')
        .single();

      if (wsError || !workspace) {
        return res.status(404).json({ error: 'Facebook integration not configured' });
      }

      const adapter = new FacebookMessengerAdapter(
        workspace.config.pageAccessToken,
        workspace.config.verifyToken
      );

      const result = await adapter.sendMessage(recipientId, message);

      if (!result.success) {
        return res.status(500).json({ error: result.error });
      }

      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'facebook_send',
        status: 'success',
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error('Facebook send error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/integrations/instagram/send
 * Send Instagram message
 */
router.post(
  '/instagram/send',
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { recipientId, message } = req.body;

      if (!recipientId || !message) {
        return res.status(400).json({ error: 'Missing recipientId or message' });
      }

      // Get workspace integration config
      const { data: workspace, error: wsError } = await supabase
        .from('workspace_integrations')
        .select('config')
        .eq('workspace_id', req.workspace_id)
        .eq('provider', 'instagram')
        .single();

      if (wsError || !workspace) {
        return res.status(404).json({ error: 'Instagram integration not configured' });
      }

      const adapter = new InstagramMessagingAdapter(
        workspace.config.pageAccessToken
      );

      const result = await adapter.sendMessage(recipientId, message);

      if (!result.success) {
        return res.status(500).json({ error: result.error });
      }

      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'instagram_send',
        status: 'success',
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error('Instagram send error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);


/**
 * GET /api/integrations/whatsapp/webhook
 * Meta hub.challenge verification for WhatsApp Business API
 */
router.get('/whatsapp/webhook', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'] as string;
  const token = req.query['hub.verify_token'] as string;
  const challenge = req.query['hub.challenge'] as string;
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'coreply_verify_token';
  if (mode === 'subscribe' && token === verifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

/**
 * GET /api/integrations/facebook/webhook
 * Meta hub.challenge verification for Facebook Messenger
 */
router.get('/facebook/webhook', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'] as string;
  const token = req.query['hub.verify_token'] as string;
  const challenge = req.query['hub.challenge'] as string;
  const verifyToken = process.env.FACEBOOK_VERIFY_TOKEN || 'coreply_verify_token';
  if (mode === 'subscribe' && token === verifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

/**
 * GET /api/integrations/instagram/webhook
 * Meta hub.challenge verification for Instagram Messaging
 */
router.get('/instagram/webhook', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'] as string;
  const token = req.query['hub.verify_token'] as string;
  const challenge = req.query['hub.challenge'] as string;
  const verifyToken = process.env.INSTAGRAM_VERIFY_TOKEN || 'coreply_verify_token';
  if (mode === 'subscribe' && token === verifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

export default router;

