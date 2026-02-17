import express, { Request, Response, Router } from 'express';
import { ChannelKeyManager, type ChannelType, type ChannelCredentials } from '../services/channelKeyManager.js';
import { MessagingAdapter, type MessagePayload } from '../adapters/messagingAdapter.js';
import { verifyAuth } from '../middleware/auth.js';
import { supabase } from '../lib/supabase.js';

const router: Router = express.Router();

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

export default router;
