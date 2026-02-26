import express, { Request, Response, Router } from 'express';
import { ChannelKeyManager } from '../services/channelKeyManager.js';
import { UniversalLLMAdapter } from '../adapters/llmAdapter.js';
import { MessagingAdapter } from '../adapters/messagingAdapter.js';
import { supabase } from '../lib/supabase.js';
import crypto from 'crypto';

const router: Router = express.Router();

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
    const { workspace_id, channel_type, token } = req.params;
    const mode = req.query['hub.mode'];
    const verifyToken = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    // Construct webhook URL
    const webhookUrl = `${process.env.BASE_URL}/api/webhooks/${workspace_id}/${channel_type}/${token}`;
    
    // Get channel config to verify token
    const config = await ChannelKeyManager.getChannelConfigByWebhook(webhookUrl);
    
    if (!config) {
      return res.status(404).send('Channel not found');
    }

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
    const { workspace_id, channel_type, token } = req.params;
    const body = req.body;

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

    // Get or create conversation
    const conversation = await getOrCreateConversation(
      workspaceId,
      targetChannel,
      message.from,
      message.contact_name
    );

    // Save incoming message
    await supabase
      .from('inbox_messages')
      .insert({
        conversation_id: conversation.id,
        role: 'user',
        content: message.text,
        type: isCommentEvent ? 'comment' : 'text',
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

    if (isCommentEvent) {
      console.log(`Stored social comment thread for ${message.from} via ${targetChannel}`);
      return;
    }

    // Get conversation history
    const { data: messageHistory } = await supabase
      .from('inbox_messages')
      .select('role, content')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true })
      .limit(20);

    const messages = messageHistory?.map((msg: any) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content
    })) || [];

    // Get AI agent configuration
    const { data: agent } = await supabase
      .from('agents')
      .select('name, config, status')
      .eq('workspace_id', workspaceId)
      .eq('status', 'Live')
      .single();

    const systemPrompt = (agent as any)?.config?.systemPrompt || 
      `You are ${agent?.name || 'a helpful AI assistant'}. Respond to customer inquiries professionally and helpfully.`;

    // Generate AI response using user's LLM (with fallback if no key configured)
    let aiContent: string;
    try {
      const aiResponse = await UniversalLLMAdapter.chat(
        workspaceId,
        messages,
        systemPrompt
      );
      aiContent = aiResponse.content;
    } catch (llmError: any) {
      console.error('LLM error for workspace', workspaceId, ':', llmError.message);
      if (llmError.message?.includes('No LLM configured')) {
        aiContent = `Thank you for your message! Our team will get back to you shortly.`;
      } else {
        aiContent = `I'm sorry, I'm experiencing a temporary issue. Please try again in a moment.`;
      }
    }

    // Save AI response
    await supabase
      .from('inbox_messages')
      .insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: aiContent,
        type: 'text',
        created_at: new Date().toISOString()
      });

    await supabase
      .from('inbox_conversations')
      .update({
        last_message_preview: aiContent,
        updated_at: new Date().toISOString()
      })
      .eq('id', conversation.id);

    // Send response back to user
    await MessagingAdapter.sendMessage(
      workspaceId,
      channelType as any,
      {
        to: message.from,
        text: aiContent
      }
    );

    console.log(`AI responded to ${message.from} via ${channelType}`);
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
    if (!text) return null;
    return {
      from: String(msg.from?.id || msg.chat?.id),
      contact_name: [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || msg.from?.username,
      text,
      message_id: String(msg.message_id)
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
