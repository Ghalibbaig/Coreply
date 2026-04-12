import express, { Request, Response, Router } from 'express';
import crypto from 'crypto';
import { ChannelKeyManager, type ChannelType, type ChannelCredentials } from '../services/channelKeyManager.js';
import { MessagingAdapter, type MessagePayload } from '../adapters/messagingAdapter.js';
import { verifyAuth } from '../middleware/auth.js';
import { getSupabase, supabase } from '../lib/supabase.js';

const router: Router = express.Router();

type MetaProvider = 'facebook' | 'instagram';

interface MetaOAuthState {
  userId: string;
  workspaceId: string;
  provider: MetaProvider;
  createdAt: number;
}

const META_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const metaOAuthState = new Map<string, MetaOAuthState>();

function cleanupMetaOAuthState() {
  const now = Date.now();
  for (const [key, value] of metaOAuthState.entries()) {
    if (now - value.createdAt > META_OAUTH_STATE_TTL_MS) {
      metaOAuthState.delete(key);
    }
  }
}

// ============================================================================
// CHANNEL CONFIGURATION ENDPOINTS
// ============================================================================

/**
 * POST /api/channels/config
 * Save user's messaging channel credentials (encrypted)
 */
router.post('/config', verifyAuth, async (req: Request, res: Response) => {
  try {
    const {
      channel_type,
      display_name,
      credentials,
      phone_number,
      config_metadata
    } = req.body;

    if (!channel_type || !display_name || !credentials) {
      return res.status(400).json({
        error: 'Missing required fields: channel_type, display_name, credentials'
      });
    }

    const result = await ChannelKeyManager.saveChannelConfig(
      req.workspace_id!,
      channel_type as ChannelType,
      display_name,
      credentials,
      phone_number,
      config_metadata
    );

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    // Don't expose credentials in response
    const { credentials: _, ...configWithoutCreds } = result.config!;

    res.json({
      success: true,
      message: 'Channel configured successfully',
      config: {
        ...configWithoutCreds,
        webhook_url: result.config!.webhook_url
      }
    });
  } catch (error) {
    console.error('Error saving channel config:', error);
    res.status(500).json({
      error: 'Failed to save channel configuration',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/channels/config
 * List all configured channels for workspace (without exposing credentials)
 */
router.get('/config', verifyAuth, async (req: Request, res: Response) => {
  try {
    const configs = await ChannelKeyManager.listChannelConfigs(req.workspace_id!);

    // Remove credentials from response
    const sanitizedConfigs = configs.map(config => {
      const { credentials, credentials_encrypted, ...safe } = config as any;
      return safe;
    });

    res.json({
      success: true,
      channels: sanitizedConfigs
    });
  } catch (error) {
    console.error('Error listing channels:', error);
    res.status(500).json({
      error: 'Failed to list channels',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * DELETE /api/channels/config/:channel_type
 * Remove channel configuration
 */
router.delete('/config/:channel_type', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { channel_type } = req.params;

    const result = await ChannelKeyManager.deleteChannelConfig(
      req.workspace_id!,
      channel_type as ChannelType
    );

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      success: true,
      message: 'Channel configuration deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting channel:', error);
    res.status(500).json({
      error: 'Failed to delete channel',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * PATCH /api/channels/config/:channel_type/global-ai
 * Toggle workspace-level global AI auto-reply mode for a channel config.
 * For WhatsApp global OFF, we bulk-disable per-conversation ai_enabled so
 * operators can selectively re-enable specific chats as overrides.
 */
router.patch('/config/:channel_type/global-ai', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { channel_type } = req.params;
    const enabled = Boolean(req.body?.enabled);
    const workspaceId = req.workspace_id!;
    const supabase = getSupabase();

    const { data: existingConfig, error: fetchError } = await supabase
      .from('workspace_channel_configs')
      .select('id, config_metadata')
      .eq('workspace_id', workspaceId)
      .eq('channel_type', channel_type)
      .single();

    if (fetchError || !existingConfig) {
      return res.status(404).json({ error: 'Channel configuration not found' });
    }

    const existingMeta = (existingConfig.config_metadata || {}) as Record<string, any>;
    const nextMeta = {
      ...existingMeta,
      global_ai_enabled: enabled,
    };

    const { error: updateError } = await supabase
      .from('workspace_channel_configs')
      .update({
        config_metadata: nextMeta,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingConfig.id)
      .eq('workspace_id', workspaceId);

    if (updateError) {
      return res.status(500).json({ error: updateError.message });
    }

    const isWhatsAppChannel = channel_type === 'whatsapp_business_api' || channel_type === 'whatsapp_twilio';
    if (!enabled && isWhatsAppChannel) {
      await supabase
        .from('inbox_conversations')
        .update({ ai_enabled: false })
        .eq('workspace_id', workspaceId)
        .eq('channel', 'whatsapp');
    }

    return res.json({
      success: true,
      global_ai_enabled: enabled,
    });
  } catch (error) {
    console.error('Error updating global AI toggle:', error);
    return res.status(500).json({
      error: 'Failed to update global AI toggle',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/channels/validate
 * Validate channel credentials without saving
 */
router.post('/validate', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { channel_type, credentials } = req.body;

    if (!channel_type || !credentials) {
      return res.status(400).json({
        error: 'Missing required fields: channel_type, credentials'
      });
    }

    const validation = await ChannelKeyManager.validateChannelCredentials(
      channel_type as ChannelType,
      credentials
    );

    res.json({
      valid: validation.valid,
      error: validation.error
    });
  } catch (error) {
    console.error('Error validating channel:', error);
    res.status(500).json({
      error: 'Failed to validate channel',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/channels/providers
 * List available channel providers and their requirements
 */
router.get('/providers', verifyAuth, async (req: Request, res: Response) => {
  res.json({
    providers: [
      {
        type: 'whatsapp_business_api',
        name: 'WhatsApp Business API (Meta Direct)',
        description: 'Direct integration with Meta WhatsApp Business Platform',
        required_credentials: [
          'access_token',
          'phone_number_id',
          'business_account_id',
          'webhook_verify_token'
        ],
        setup_guide: 'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started',
        cost_estimate: '$0.005-0.04 per message (user pays Meta directly)'
      },
      {
        type: 'whatsapp_twilio',
        name: 'WhatsApp via Twilio',
        description: 'WhatsApp messaging through Twilio platform',
        required_credentials: [
          'account_sid',
          'auth_token',
          'phone_number'
        ],
        setup_guide: 'https://www.twilio.com/docs/whatsapp/quickstart',
        cost_estimate: '$0.005 per message + Twilio fees (user pays Twilio)'
      },
      {
        type: 'facebook_messenger',
        name: 'Facebook Messenger',
        description: 'Facebook Page Messenger integration',
        required_credentials: [
          'page_access_token',
          'app_id',
          'app_secret',
          'page_id',
          'verify_token'
        ],
        setup_guide: 'https://developers.facebook.com/docs/messenger-platform/getting-started',
        cost_estimate: 'Free (user pays $0)'
      },
      {
        type: 'instagram_messaging',
        name: 'Instagram Direct Messaging',
        description: 'Instagram Business Account messaging',
        required_credentials: [
          'page_access_token',
          'instagram_account_id',
          'page_id'
        ],
        setup_guide: 'https://developers.facebook.com/docs/messenger-platform/instagram',
        cost_estimate: 'Free (user pays $0)'
      },
      {
        type: 'twilio_sms',
        name: 'Twilio SMS',
        description: 'SMS messaging via Twilio',
        required_credentials: [
          'account_sid',
          'auth_token',
          'phone_number'
        ],
        setup_guide: 'https://www.twilio.com/docs/sms/quickstart',
        cost_estimate: '$0.0075-0.05 per SMS (user pays Twilio)'
      },
      {
        type: 'twilio_voice',
        name: 'Twilio Voice Calling',
        description: 'Voice calls with AI via Twilio',
        required_credentials: [
          'account_sid',
          'auth_token',
          'twiml_app_sid',
          'phone_numbers'
        ],
        setup_guide: 'https://www.twilio.com/docs/voice/quickstart',
        cost_estimate: '$0.013-0.09 per minute (user pays Twilio)'
      }
    ]
  });
});

/**
 * POST /api/channels/send
 * Send message through configured channel
 */
router.post('/send', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { channel_type, to, text, media, buttons, template } = req.body;

    if (!channel_type || !to) {
      return res.status(400).json({
        error: 'Missing required fields: channel_type, to'
      });
    }

    const payload: MessagePayload = {
      to,
      text,
      media,
      buttons,
      template
    };

    const result = await MessagingAdapter.sendMessage(
      req.workspace_id!,
      channel_type as ChannelType,
      payload
    );

    if (!result.success) {
      return res.status(400).json({
        error: result.error,
        channel: result.channel
      });
    }

    res.json(result);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      error: 'Failed to send message',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ============================================================================
// META OAUTH QUICK CONNECT (FACEBOOK / INSTAGRAM)
// ============================================================================

router.post('/oauth/meta/start', verifyAuth, async (req: Request, res: Response) => {
  try {
    cleanupMetaOAuthState();

    const provider = req.body?.provider as MetaProvider;

    if (!provider || !['facebook', 'instagram'].includes(provider)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const baseUrl = process.env.BASE_URL;

    if (!appId || !appSecret || !baseUrl) {
      return res.status(500).json({ error: 'Missing META_APP_ID, META_APP_SECRET, or BASE_URL' });
    }

    const sb = getSupabase();
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Missing authenticated user' });
    }

    const requestedWorkspaceId = typeof req.body?.workspace_id === 'string'
      ? req.body.workspace_id
      : undefined;
    let workspaceId = requestedWorkspaceId || '';

    if (requestedWorkspaceId) {
      const { data: membership, error: memberErr } = await sb
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .eq('workspace_id', requestedWorkspaceId)
        .maybeSingle();

      if (memberErr || !membership) {
        return res.status(403).json({ error: 'No access to requested workspace' });
      }
      workspaceId = membership.workspace_id;
    } else {
      const { data: membership, error: memberErr } = await sb
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      if (memberErr || !membership) {
        return res.status(403).json({ error: 'Workspace not found' });
      }
      workspaceId = membership.workspace_id;
    }

    const state = crypto.randomBytes(24).toString('hex');
    metaOAuthState.set(state, {
      userId,
      workspaceId,
      provider,
      createdAt: Date.now(),
    });

    const redirectUri = `${baseUrl}/api/channels/oauth/meta/callback`;
    const scopes = provider === 'instagram'
      ? 'pages_show_list,pages_manage_metadata,pages_read_engagement,instagram_basic,instagram_manage_messages,business_management'
      : 'pages_show_list,pages_manage_metadata,pages_messaging,business_management';

    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      state,
      response_type: 'code',
      scope: scopes,
    });

    const auth_url = `https://www.facebook.com/v18.0/dialog/oauth?${params.toString()}`;
    return res.json({ auth_url });
  } catch (error) {
    console.error('Meta OAuth start error:', error);
    return res.status(500).json({ error: 'Failed to start Meta OAuth' });
  }
});

router.get('/oauth/meta/callback', async (req: Request, res: Response) => {
  try {
    cleanupMetaOAuthState();

    const code = req.query.code as string;
    const state = req.query.state as string;

    if (!code || !state) {
      return res.status(400).send('Missing code or state');
    }

    const stateData = metaOAuthState.get(state);
    metaOAuthState.delete(state);

    if (!stateData) {
      return res.status(400).send('OAuth state expired or invalid');
    }

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const baseUrl = process.env.BASE_URL;

    if (!appId || !appSecret || !baseUrl) {
      return res.status(500).send('Server missing Meta OAuth env variables');
    }

    const redirectUri = `${baseUrl}/api/channels/oauth/meta/callback`;

    const tokenParams = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      client_secret: appSecret,
      code,
    });

    const tokenResp = await fetch(`https://graph.facebook.com/v18.0/oauth/access_token?${tokenParams.toString()}`);
    const tokenData = await tokenResp.json() as { access_token?: string; error?: { message?: string } };

    if (!tokenResp.ok || !tokenData.access_token) {
      return res.status(400).send(tokenData.error?.message || 'Failed to exchange OAuth code');
    }

    const userToken = tokenData.access_token;
    const pagesResp = await fetch(`https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(userToken)}`);
    const pagesData = await pagesResp.json() as { data?: Array<{ id: string; name: string; access_token: string; instagram_business_account?: { id: string } }>; error?: { message?: string } };

    if (!pagesResp.ok || !pagesData.data || pagesData.data.length === 0) {
      return res.status(400).send(pagesData.error?.message || 'No Facebook Pages found for this account');
    }

    const selectedPage = stateData.provider === 'instagram'
      ? pagesData.data.find((p) => Boolean(p.instagram_business_account?.id))
      : pagesData.data[0];

    if (!selectedPage) {
      return res.status(400).send('No Instagram-enabled Facebook Page found');
    }

    const verifyToken = crypto.randomBytes(18).toString('hex');

    if (stateData.provider === 'facebook') {
      await ChannelKeyManager.saveChannelConfig(
        stateData.workspaceId,
        'facebook_messenger',
        'Facebook Messenger',
        {
          page_access_token: selectedPage.access_token,
          app_id: appId,
          app_secret: appSecret,
          page_id: selectedPage.id,
          verify_token: verifyToken,
        }
      );
    } else {
      await ChannelKeyManager.saveChannelConfig(
        stateData.workspaceId,
        'instagram_messaging',
        'Instagram Messaging',
        {
          page_access_token: selectedPage.access_token,
          instagram_account_id: selectedPage.instagram_business_account!.id,
          page_id: selectedPage.id,
        }
      );
    }

    const channelId = stateData.provider;
    const resultPayload = JSON.stringify({
      type: 'meta_oauth_result',
      provider: stateData.provider,
      success: true,
      credentials: stateData.provider === 'facebook'
        ? {
            page_access_token: selectedPage.access_token,
            app_id: appId,
            app_secret: appSecret,
            page_id: selectedPage.id,
            verify_token: verifyToken,
          }
        : {
            page_access_token: selectedPage.access_token,
            instagram_account_id: selectedPage.instagram_business_account!.id,
            page_id: selectedPage.id,
          },
      integrationId: channelId,
    });

    return res.send(`<!doctype html>
<html>
  <body style="font-family: Arial, sans-serif; padding: 24px;">
    <h2>Connected successfully</h2>
    <p>You can close this window.</p>
    <script>
      (function () {
        var payload = ${resultPayload};
        if (window.opener) {
          window.opener.postMessage(payload, window.location.origin);
        }
        setTimeout(function () { window.close(); }, 200);
      })();
    </script>
  </body>
</html>`);
  } catch (error) {
    console.error('Meta OAuth callback error:', error);
    return res.status(500).send('Failed to complete Meta OAuth');
  }
});

export default router;
