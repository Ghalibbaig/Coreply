import express, { Request, Response, Router } from 'express';
import crypto from 'node:crypto';
import twilio from 'twilio';
import { ChannelKeyManager } from '../services/channelKeyManager.js';
import { supabase } from '../lib/supabase.js';
import { queueWebhookMessage } from '../services/messageRouting.js';

const router: Router = express.Router();

function buildWebhookUrl(req: Request, workspaceId: string, channelType: string, token: string): string {
  const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/api/webhooks/${workspaceId}/${channelType}/${token}`;
}

function readHeader(req: Request, headerName: string): string {
  const value = req.headers[headerName.toLowerCase()];
  if (Array.isArray(value)) return String(value[0] || '');
  return String(value || '');
}

function timingSafeEqual(a: string, b: string): boolean {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function verifyProviderSignature(
  req: Request,
  channelType: string,
  credentials: Record<string, any>,
  webhookUrl: string
): boolean {
  // Twilio callbacks
  if (channelType === 'whatsapp_twilio' || channelType === 'twilio_sms') {
    const signature = readHeader(req, 'x-twilio-signature');
    const authToken = String(credentials.auth_token || credentials.authToken || '');
    if (!signature || !authToken) return false;
    return twilio.validateRequest(authToken, signature, webhookUrl, req.body as Record<string, string>);
  }

  // Telegram optional secret header validation
  if (channelType === 'telegram_bot') {
    const configuredSecret = String(
      credentials.webhookSecret || credentials.webhook_secret || credentials.secret_token || ''
    );
    if (!configuredSecret) return false;
    const incomingSecret = readHeader(req, 'x-telegram-bot-api-secret-token');
    return timingSafeEqual(incomingSecret, configuredSecret);
  }

  // Generic token header validation (for custom integrations that provide a shared secret)
  const sharedSecret = String(
    credentials.webhook_secret || credentials.webhookSecret || credentials.signature_secret || ''
  );
  if (!sharedSecret) {
    return true;
  }

  const incoming = readHeader(req, 'x-webhook-token') || readHeader(req, 'x-signature-token');
  return timingSafeEqual(incoming, sharedSecret);
}

async function verifyWebhookTarget(req: Request, workspaceId: string, channelType: string, token: string) {
  const webhookUrl = buildWebhookUrl(req, workspaceId, channelType, token);
  const config = await ChannelKeyManager.getChannelConfigByWebhook(webhookUrl);

  if (!config) {
    return { ok: false as const, code: 404, error: 'Channel not found' };
  }

  const cfg: any = config;
  if (cfg.workspace_id && cfg.workspace_id !== workspaceId) {
    return { ok: false as const, code: 403, error: 'Workspace mismatch' };
  }
  if (cfg.channel_type && cfg.channel_type !== channelType) {
    return { ok: false as const, code: 403, error: 'Channel mismatch' };
  }

  return { ok: true as const, config };
}

// ============================================================================
// UNIFIED WEBHOOK HANDLER - Multi-Channel Incoming Messages
// ============================================================================
// Receives messages from WhatsApp, Facebook, Instagram, SMS
// Routes to AI chatbot and responds automatically
// ============================================================================

/**
 * GET /api/webhooks/:workspace_id/:channel_type/:token
 * Webhook verification for Facebook/WhatsApp/Instagram
 */
router.get('/:workspace_id/:channel_type/:token', async (req: Request, res: Response) => {
  try {
    const workspace_id = String(req.params.workspace_id || '');
    const channel_type = String(req.params.channel_type || '');
    const token = String(req.params.token || '');
    const mode = req.query['hub.mode'];
    const verifyToken = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    const verification = await verifyWebhookTarget(req, workspace_id, channel_type, token);
    if (!verification.ok) {
      return res.status(verification.code).send(verification.error);
    }
    const config = verification.config;

    // Verify webhook token
    if (mode === 'subscribe') {
      let isValid = false;

      // For WhatsApp Business API and Facebook
      if (channel_type === 'whatsapp_business_api' || 
          channel_type === 'facebook_messenger' ||
          channel_type === 'instagram_messaging') {
        const creds = config.credentials as any;
        isValid = verifyToken === creds.webhook_verify_token || verifyToken === creds.verify_token;
      }

      if (isValid && challenge) {
        // Mark channel as verified
        await supabase
          .from('workspace_channel_configs')
          .update({
            is_verified: true,
            last_verified_at: new Date().toISOString()
          })
          .eq('id', config.id);

        return res.status(200).send(challenge);
      }
    }

    res.status(403).send('Forbidden');
  } catch (error) {
    console.error('Webhook verification error:', error);
    res.status(500).send('Internal Server Error');
  }
});

/**
 * POST /api/webhooks/:workspace_id/:channel_type/:token
 * Receive incoming messages from all channels
 */
router.post('/:workspace_id/:channel_type/:token', async (req: Request, res: Response) => {
  try {
    const workspace_id = String(req.params.workspace_id || '');
    const channel_type = String(req.params.channel_type || '');
    const token = String(req.params.token || '');
    const body = req.body;

    // Enforce webhook URL token + channel/workspace match before accepting payload
    const verification = await verifyWebhookTarget(req, workspace_id, channel_type, token);
    if (!verification.ok) {
      return res.status(verification.code).send(verification.error);
    }

    const webhookUrl = buildWebhookUrl(req, workspace_id, channel_type, token);
    const isSignatureValid = verifyProviderSignature(
      req,
      channel_type,
      (verification.config.credentials || {}) as Record<string, any>,
      webhookUrl
    );
    if (!isSignatureValid) {
      return res.status(401).send('Invalid webhook signature');
    }

    // Acknowledge receipt immediately (required by providers)
    res.status(200).send('OK');

    // Process message asynchronously
    processIncomingMessage(workspace_id as string, channel_type as string, token as string, body).catch(error => {
      console.error('Error processing message:', error);
    });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Internal Server Error');
  }
});

/**
 * Process incoming message and respond with AI
 */
async function processIncomingMessage(
  workspaceId: string,
  channelType: string,
  token: string,
  webhookPayload: any
) {
  try {
    // Parse message based on channel type
    let message: {
      from: string;
      contact_name?: string;
      text?: string;
      media_url?: string;
      message_id: string;
      kind?: 'dm' | 'comment';
      channel_override?: string;
    } | null = null;

    switch (channelType) {
      case 'whatsapp_business_api':
        message = parseWhatsAppBusinessAPI(webhookPayload);
        break;
      case 'whatsapp_twilio':
        message = parseTwilioWhatsApp(webhookPayload);
        break;
      case 'facebook_messenger':
        message = parseFacebookMessenger(webhookPayload);
        break;
      case 'instagram_messaging':
        message = parseInstagram(webhookPayload);
        break;
      case 'twilio_sms':
        message = parseTwilioSMS(webhookPayload);
        break;
      case 'telegram_bot':
        message = parseTelegram(webhookPayload);
        break;
      case 'tiktok':
        message = parseTikTokWebhook(webhookPayload);
        break;
      case 'email_smtp':
        message = parseInboundEmail(webhookPayload);
        break;
      default:
        console.log('Unsupported channel type:', channelType);
        return;
    }

    if (!message || !message.text) {
      console.log('No message text found in webhook payload');
      return;
    }

    const targetChannel = message.channel_override || channelType;
    const isCommentEvent = message.kind === 'comment';

    if (message.message_id) {
      const { data: existing } = await supabase
        .from('incoming_messages')
        .select('id, processed')
        .eq('workspace_id', workspaceId)
        .eq('provider', targetChannel)
        .eq('provider_message_id', message.message_id)
        .maybeSingle();

      if (existing?.processed) {
        console.log(`Duplicate webhook ignored for message_id=${message.message_id} (${targetChannel})`);
        return;
      }

      if (!existing) {
        await supabase
          .from('incoming_messages')
          .insert({
            workspace_id: workspaceId,
            provider: targetChannel,
            from: message.from,
            body: message.text,
            media_url: message.media_url || null,
            provider_message_id: message.message_id,
            processed: false,
            created_at: new Date().toISOString()
          });
      }
    }

    console.log(`Received ${isCommentEvent ? 'comment' : 'message'} from ${message.from} via ${targetChannel}: ${message.text}`);

    if (isCommentEvent) {
      // Store social comment in the inbox without triggering an AI reply
      const conversation = await getOrCreateConversation(
        workspaceId,
        targetChannel,
        message.from,
        message.contact_name
      );
      await supabase
        .from('inbox_messages')
        .insert({
          conversation_id: conversation.id,
          role: 'user',
          content: message.text,
          type: 'comment',
          created_at: new Date().toISOString()
        });
      await supabase
        .from('inbox_conversations')
        .update({
          unread: true,
          last_message_preview: message.text,
          updated_at: new Date().toISOString()
        })
        .eq('id', conversation.id);
      if (message.message_id) {
        await supabase
          .from('incoming_messages')
          .update({ processed: true })
          .eq('workspace_id', workspaceId)
          .eq('provider', targetChannel)
          .eq('provider_message_id', message.message_id);
      }
      console.log(`Stored social comment thread for ${message.from} via ${targetChannel}`);
      return;
    }

    // Mark as processed, then delegate to the canonical routing pipeline
    if (message.message_id) {
      await supabase
        .from('incoming_messages')
        .update({ processed: true })
        .eq('workspace_id', workspaceId)
        .eq('provider', targetChannel)
        .eq('provider_message_id', message.message_id);
    }

    await queueWebhookMessage(workspaceId, targetChannel as any, message.from, message.text, message.media_url);
    console.log(`Routed ${targetChannel} message from ${message.from} to messageRouting pipeline`);
  } catch (error) {
    console.error('Error processing incoming message:', error);
  }
}

/**
 * Parse WhatsApp Business API webhook payload
 */
function parseWhatsAppBusinessAPI(payload: any): {
  from: string;
  text?: string;
  media_url?: string;
  message_id: string;
} | null {
  try {
    const entry = payload.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const message = value?.messages?.[0];

    if (!message) return null;

    return {
      from: message.from,
      text: message.text?.body || message.interactive?.button_reply?.title,
      media_url: message.image?.url || message.video?.url || message.document?.url,
      message_id: message.id
    };
  } catch (error) {
    console.error('Error parsing WhatsApp Business API payload:', error);
    return null;
  }
}

/**
 * Parse Twilio WhatsApp webhook payload
 */
function parseTwilioWhatsApp(payload: any): {
  from: string;
  text?: string;
  media_url?: string;
  message_id: string;
} | null {
  try {
    return {
      from: payload.From?.replace('whatsapp:', ''),
      text: payload.Body,
      media_url: payload.MediaUrl0,
      message_id: payload.MessageSid
    };
  } catch (error) {
    console.error('Error parsing Twilio WhatsApp payload:', error);
    return null;
  }
}

/**
 * Parse Facebook Messenger webhook payload
 */
function parseFacebookMessenger(payload: any): {
  from: string;
  contact_name?: string;
  text?: string;
  media_url?: string;
  message_id: string;
  kind?: 'dm' | 'comment';
  channel_override?: string;
} | null {
  try {
    const entry = payload.entry?.[0];
    const messaging = entry?.messaging?.[0];
    const message = messaging?.message;

    if (message) {
      return {
        from: messaging.sender.id,
        text: message.text || message.quick_reply?.payload,
        media_url: message.attachments?.[0]?.payload?.url,
        message_id: message.mid,
        kind: 'dm'
      };
    }

    const commentChange = entry?.changes?.find((change: any) =>
      change?.field === 'feed' && change?.value?.item === 'comment' && change?.value?.verb === 'add'
    )?.value;

    if (commentChange?.message) {
      return {
        from: commentChange.from?.id || 'unknown_commenter',
        contact_name: commentChange.from?.name,
        text: commentChange.message,
        message_id: commentChange.comment_id || `${commentChange.post_id || 'post'}_${Date.now()}`,
        kind: 'comment',
        channel_override: 'facebook_comment'
      };
    }

    return null;
  } catch (error) {
    console.error('Error parsing Facebook Messenger payload:', error);
    return null;
  }
}

/**
 * Parse Instagram webhook payload
 */
function parseInstagram(payload: any): {
  from: string;
  contact_name?: string;
  text?: string;
  media_url?: string;
  message_id: string;
  kind?: 'dm' | 'comment';
  channel_override?: string;
} | null {
  try {
    const entry = payload.entry?.[0];
    const messaging = entry?.messaging?.[0];
    const message = messaging?.message;

    if (message) {
      return {
        from: messaging.sender.id,
        text: message.text,
        media_url: message.attachments?.[0]?.payload?.url,
        message_id: message.mid,
        kind: 'dm'
      };
    }

    const commentChange = entry?.changes?.find((change: any) =>
      change?.field === 'comments' || (change?.field === 'feed' && change?.value?.item === 'comment')
    )?.value;

    if (commentChange?.text || commentChange?.message) {
      return {
        from: commentChange.from?.id || commentChange.username || 'unknown_commenter',
        contact_name: commentChange.from?.username || commentChange.username,
        text: commentChange.text || commentChange.message,
        message_id: commentChange.id || `${commentChange.media?.id || 'media'}_${Date.now()}`,
        kind: 'comment',
        channel_override: 'instagram_comment'
      };
    }

    return null;
  } catch (error) {
    console.error('Error parsing Instagram payload:', error);
    return null;
  }
}

/**
 * Parse Twilio SMS webhook payload
 */
function parseTwilioSMS(payload: any): {
  from: string;
  text?: string;
  media_url?: string;
  message_id: string;
} | null {
  try {
    return {
      from: payload.From,
      text: payload.Body,
      media_url: payload.MediaUrl0,
      message_id: payload.MessageSid
    };
  } catch (error) {
    console.error('Error parsing Twilio SMS payload:', error);
    return null;
  }
}

/**
 * Parse Telegram Bot webhook payload
 */
function parseTelegram(payload: any): {
  from: string;
  contact_name?: string;
  text?: string;
  message_id: string;
} | null {
  try {
    const msg = payload.message || payload.edited_message || payload.channel_post;
    if (!msg) return null;
    const text = msg.text || msg.caption;
    const chatId = msg.chat?.id ?? msg.from?.id;
    if (!text || chatId == null || msg.message_id == null) return null;
    return {
      from: String(chatId),
      contact_name: [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || msg.from?.username,
      text,
      message_id: `${chatId}:${msg.message_id}`
    };
  } catch (error) {
    console.error('Error parsing Telegram payload:', error);
    return null;
  }
}

/**
 * Parse TikTok webhook payload (comment/DM events)
 */
function parseTikTokWebhook(payload: any): {
  from: string;
  contact_name?: string;
  text?: string;
  message_id: string;
  kind?: 'dm' | 'comment';
  channel_override?: string;
} | null {
  try {
    // TikTok comment event
    const comment = payload.comment || payload.data?.comment || payload.event?.comment;
    if (comment) {
      return {
        from: comment.user?.unique_id || String(comment.user_id || 'tiktok_user'),
        contact_name: comment.user?.nickname || comment.user?.unique_id,
        text: comment.text || comment.content,
        message_id: String(comment.comment_id || comment.id || Date.now()),
        kind: 'comment',
        channel_override: 'tiktok_comment'
      };
    }
    // TikTok DM event
    const dm = payload.message || payload.data?.message;
    if (dm) {
      return {
        from: String(dm.from_user_id || dm.sender_id || 'tiktok_user'),
        contact_name: dm.from_username,
        text: dm.content || dm.text,
        message_id: String(dm.message_id || Date.now())
      };
    }
    return null;
  } catch (error) {
    console.error('Error parsing TikTok payload:', error);
    return null;
  }
}

/**
 * Parse inbound email webhook payload
 * Compatible with SendGrid Inbound Parse, Mailgun Routes, and generic email webhooks
 */
function parseInboundEmail(payload: any): {
  from: string;
  contact_name?: string;
  text?: string;
  message_id: string;
} | null {
  try {
    const rawFrom = payload.from || payload.sender || payload.From || payload.headers?.from;
    const text = payload.text || payload.body_plain || payload.plain || payload.stripped_text || payload.Text;
    const subject = payload.subject || payload.Subject || '';
    const messageId = payload.message_id || payload['Message-Id'] || payload.headers?.['message-id'] || `email_${Date.now()}`;

    if (!rawFrom || !text) return null;

    // Extract email address from "Name <email@domain.com>" format
    const emailMatch = rawFrom.match(/<([^>]+)>/);
    const emailAddress = emailMatch ? emailMatch[1] : rawFrom.trim();
    const senderName = emailMatch ? rawFrom.replace(/<[^>]+>/, '').trim().replace(/"/g, '') : emailAddress;

    return {
      from: emailAddress,
      contact_name: senderName || emailAddress,
      text: subject ? `[Subject: ${subject}]\n\n${text}` : text,
      message_id: messageId
    };
  } catch (error) {
    console.error('Error parsing inbound email payload:', error);
    return null;
  }
}

/**
 * Get or create conversation for contact
 */
async function getOrCreateConversation(
  workspaceId: string,
  channel: string,
  contactId: string,
  contactName?: string
) {
  // Try to find existing conversation
  const { data: existing } = await supabase
    .from('inbox_conversations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('phone', contactId)
    .eq('channel', channel)
    .in('status', ['New', 'Open', 'Pending', 'Needs Reply'])
    .single();

  if (existing) {
    return existing;
  }

  // Create new conversation
  const { data: conversation, error } = await supabase
    .from('inbox_conversations')
    .insert({
      workspace_id: workspaceId,
      contact_name: contactName || contactId,
      phone: contactId,
      channel: channel,
      status: 'New',
      unread: true,
      last_message_preview: null,
      created_at: new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return conversation;
}

export default router;
