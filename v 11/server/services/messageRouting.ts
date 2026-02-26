import { getSupabase } from '../lib/supabase.js';
import { logUsage, logAudit } from './usageTracking.js';
import { TwilioWhatsAppAdapter, FacebookMessengerAdapter, InstagramMessagingAdapter } from '../adapters/messagingAdapters.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

/**
 * Route an incoming message to an agent and respond via the same provider
 * This is the core message routing logic for multi-channel support
 */
export async function routeIncomingMessage(
  workspaceId: string,
  provider: 'whatsapp' | 'facebook' | 'instagram',
  senderPhone: string,
  senderMessage: string,
  mediaUrl?: string
): Promise<{
  success: boolean;
  agentId?: string;
  response?: string;
  error?: string;
}> {
  try {
    const supabase = getSupabase();
    if (!genAI) {
      return {
        success: false,
        error: 'Gemini AI not configured',
      };
    }

    // Step 1: Find agent assigned to this workspace
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id, config')
      .eq('workspace_id', workspaceId)
      .eq(`active_integrations->>${provider}`, 'true')
      .single();

    if (agentError || !agent) {
      console.log(`No active agent for ${provider} in workspace ${workspaceId}`);
      return {
        success: false,
        error: 'No agent configured for this channel',
      };
    }

    // Step 2: Get or create contact/conversation
    const { data: contact, error: contactError } = await supabase
      .from('contacts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('phone_or_id', senderPhone)
      .eq('provider', provider)
      .single();

    let contactId = contact?.id;

    if (!contact) {
      // Create new contact
      const { data: newContact, error: createError } = await supabase
        .from('contacts')
        .insert([{
          workspace_id: workspaceId,
          phone_or_id: senderPhone,
          provider,
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (createError) {
        console.error('Failed to create contact:', createError);
        contactId = undefined;
      } else {
        contactId = newContact?.id;
      }
    }

    // Step 3: Get conversation history for context
    const { data: messages, error: historyError } = await supabase
      .from('conversations')
      .select('role, message')
      .eq('workspace_id', workspaceId)
      .eq('agent_id', agent.id)
      .eq('contact_id', contactId || 'null')
      .order('created_at', { ascending: true })
      .limit(10); // Last 10 messages for context

    const conversationHistory = messages?.map(m => ({
      role: m.role,
      text: m.message,
    })) || [];

    // Step 4: Call Gemini with context
    const systemPrompt = agent.config?.systemPrompt || 'You are a helpful assistant responding via messaging.';
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp' });
    
    const chat = model.startChat({
      history: conversationHistory.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      })),
      systemInstruction: systemPrompt,
    });

    const result = await chat.sendMessage(senderMessage);
    const aiResponse = result.response.candidates?.[0]?.content?.parts?.[0]?.text || 'Unable to generate response';

    // Step 5: Save conversation to DB (legacy conversations table)
    if (contactId) {
      await supabase.from('conversations').insert([
        {
          workspace_id: workspaceId,
          agent_id: agent.id,
          contact_id: contactId,
          role: 'user',
          message: senderMessage,
          provider,
          created_at: new Date().toISOString(),
        },
        {
          workspace_id: workspaceId,
          agent_id: agent.id,
          contact_id: contactId,
          role: 'assistant',
          message: aiResponse,
          provider,
          created_at: new Date().toISOString(),
        },
      ]);
    }

    // Step 5b: Sync to inbox_conversations + inbox_messages tables (for Unified Inbox UI)
    const inboxConvId = `${provider}_${senderPhone.replace(/[^\w]/g, '_')}_${workspaceId}`;
    const now = new Date().toISOString();

    const { data: inboxConv, error: inboxConvError } = await supabase
      .from('inbox_conversations')
      .upsert({
        id: inboxConvId,
        workspace_id: workspaceId,
        agent_id: agent.id,
        channel: provider,
        contact_name: senderPhone,
        phone: senderPhone,
        last_message_preview: senderMessage,
        status: 'open',
        unread: true,
        updated_at: now,
      }, { onConflict: 'id' })
      .select('id')
      .single();

    if (!inboxConvError && inboxConv) {
      const userMsgTime = new Date(Date.now() - 100).toISOString();
      await supabase.from('inbox_messages').insert([
        {
          conversation_id: inboxConv.id,
          role: 'user',
          content: senderMessage,
          type: 'text',
          created_at: userMsgTime,
        },
        {
          conversation_id: inboxConv.id,
          role: 'agent',
          content: aiResponse,
          type: 'text',
          created_at: now,
        },
      ]);
    } else if (inboxConvError) {
      console.error('Failed to upsert inbox_conversation:', inboxConvError);
    }

    // Step 6: Send response back via provider
    const sendResult = await sendMessageViaProvider(
      workspaceId,
      provider,
      senderPhone,
      aiResponse
    );

    if (!sendResult.success) {
      console.error(`Failed to send via ${provider}:`, sendResult.error);
    }

    // Step 7: Log usage
    const actionMap: Record<string, 'whatsapp_send' | 'facebook_send' | 'instagram_send'> = {
      'whatsapp': 'whatsapp_send',
      'facebook': 'facebook_send',
      'instagram': 'instagram_send'
    };
    
    await logUsage({
      workspace_id: workspaceId,
      user_id: 'system', // automated
      agent_id: agent.id,
      action: actionMap[provider] || 'whatsapp_send',
      status: 'success',
      cost_credits: 1,
      metadata: {
        contact_id: contactId,
        provider,
        media_received: !!mediaUrl,
      },
    });

    return {
      success: true,
      agentId: agent.id,
      response: aiResponse,
    };
  } catch (error: any) {
    console.error('Message routing error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Send message via the appropriate provider
 */
async function sendMessageViaProvider(
  workspaceId: string,
  provider: 'whatsapp' | 'facebook' | 'instagram',
  recipientId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabase();
    // Get integration config from workspace
    const { data: integration, error: integError } = await supabase
      .from('workspace_integrations')
      .select('config')
      .eq('workspace_id', workspaceId)
      .eq('provider', provider)
      .single();

    if (integError || !integration) {
      return {
        success: false,
        error: `${provider} integration not configured`,
      };
    }

    const config = integration.config;

    // Send via appropriate provider
    switch (provider) {
      case 'whatsapp': {
        const adapter = new TwilioWhatsAppAdapter({
          accountSid: config.accountSid,
          authToken: config.authToken,
          phoneNumber: config.phoneNumber,
        });

        const result = await adapter.sendMessage({
          to: recipientId,
          body: message,
        });

        return {
          success: result.success,
          error: result.error,
        };
      }

      case 'facebook': {
        const adapter = new FacebookMessengerAdapter(
          config.pageAccessToken,
          config.verifyToken
        );

        const result = await adapter.sendMessage(recipientId, message);
        return {
          success: result.success,
          error: result.error,
        };
      }

      case 'instagram': {
        const adapter = new InstagramMessagingAdapter(
          config.pageAccessToken
        );

        const result = await adapter.sendMessage(recipientId, message);
        return {
          success: result.success,
          error: result.error,
        };
      }

      default:
        return {
          success: false,
          error: `Unknown provider: ${provider}`,
        };
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Process webhook message asynchronously (queue it for processing)
 * Call this from webhook handlers to queue processing
 */
export async function queueWebhookMessage(
  workspaceId: string,
  provider: 'whatsapp' | 'facebook' | 'instagram',
  senderPhone: string,
  message: string,
  mediaUrl?: string
): Promise<{ success: boolean; queueId?: string; error?: string }> {
  try {
    const supabase = getSupabase();
    // Store in webhook queue for processing
    const { data, error } = await supabase
      .from('webhook_queue')
      .insert([{
        workspace_id: workspaceId,
        provider,
        sender_phone: senderPhone,
        message,
        media_url: mediaUrl,
        status: 'pending',
        created_at: new Date().toISOString(),
      }])
      .select('id')
      .single();

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    // TODO: Trigger processing via worker
    // For now, process immediately (sync)
    const result = await routeIncomingMessage(
      workspaceId,
      provider,
      senderPhone,
      message,
      mediaUrl
    );

    // Update queue status
    const supabase2 = getSupabase();
    await supabase2
      .from('webhook_queue')
      .update({ status: result.success ? 'processed' : 'failed' })
      .eq('id', data.id);

    return {
      success: result.success,
      queueId: data.id,
      error: result.error,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
    };
  }
}
