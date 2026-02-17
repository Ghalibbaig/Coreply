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
      text?: string;
      media_url?: string;
      message_id: string;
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
      default:
        console.log('Unsupported channel type:', channelType);
        return;
    }

    if (!message || !message.text) {
      console.log('No message text found in webhook payload');
      return;
    }

    console.log(`Received message from ${message.from} via ${channelType}: ${message.text}`);

    // Get or create conversation
    const conversation = await getOrCreateConversation(
      workspaceId,
      channelType,
      message.from
    );

    // Save incoming message
    await supabase
      .from('inbox_messages')
      .insert({
        conversation_id: conversation.id,
        role: 'user',
        content: message.text,
        type: 'text',
        created_at: new Date().toISOString()
      });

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

    // Generate AI response using user's LLM
    const aiResponse = await UniversalLLMAdapter.chat(
      workspaceId,
      messages,
      systemPrompt
    );

    // Save AI response
    await supabase
      .from('inbox_messages')
      .insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: aiResponse.content,
        type: 'text',
        created_at: new Date().toISOString()
      });

    // Send response back to user
    await MessagingAdapter.sendMessage(
      workspaceId,
      channelType as any,
      {
        to: message.from,
        text: aiResponse.content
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
  text?: string;
  media_url?: string;
  message_id: string;
} | null {
  try {
    const entry = payload.entry?.[0];
    const messaging = entry?.messaging?.[0];
    const message = messaging?.message;

    if (!message) return null;

    return {
      from: messaging.sender.id,
      text: message.text || message.quick_reply?.payload,
      media_url: message.attachments?.[0]?.payload?.url,
      message_id: message.mid
    };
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
  text?: string;
  media_url?: string;
  message_id: string;
} | null {
  try {
    const entry = payload.entry?.[0];
    const messaging = entry?.messaging?.[0];
    const message = messaging?.message;

    if (!message) return null;

    return {
      from: messaging.sender.id,
      text: message.text,
      media_url: message.attachments?.[0]?.payload?.url,
      message_id: message.mid
    };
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
 * Get or create conversation for contact
 */
async function getOrCreateConversation(
  workspaceId: string,
  channel: string,
  contactId: string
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
      contact_name: contactId,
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
