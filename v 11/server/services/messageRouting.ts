/**
 * messageRouting.ts — Phase-2 refactor
 *  - Uses UniversalLLMAdapter (BYOK: any provider via workspace config)
 *  - JSONB containment query (@>) — works with GIN index on active_integrations
 *  - Single write: inbox_conversations + inbox_messages only (no legacy dual-write)
 *  - Actual token counts forwarded to logUsage cost_credits
 */
import { getSupabase } from '../lib/supabase.js';
import { logUsage } from './usageTracking.js';
import { UniversalLLMAdapter, LLMMessage } from '../adapters/llmAdapter.js';
import { TwilioWhatsAppAdapter, FacebookMessengerAdapter, InstagramMessagingAdapter } from '../adapters/messagingAdapters.js';

type Channel = 'whatsapp' | 'facebook' | 'instagram';

const CHANNEL_USAGE_ACTIONS: Record<Channel, 'whatsapp_send' | 'facebook_send' | 'instagram_send'> = {
  whatsapp: 'whatsapp_send',
  facebook: 'facebook_send',
  instagram: 'instagram_send',
};

/**
 * Route an incoming message to the workspace's active agent for the given channel,
 * generate an AI reply via the workspace's configured LLM, persist both turns
 * to the Unified Inbox, and send back via provider.
 */
export async function routeIncomingMessage(
  workspaceId: string,
  provider: Channel,
  senderPhone: string,
  senderMessage: string,
  mediaUrl?: string
): Promise<{ success: boolean; agentId?: string; response?: string; error?: string }> {
  try {
    const supabase = getSupabase();

    // ── Step 1: Find agent with this channel active (JSONB containment — GIN-indexable) ──
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id, config')
      .eq('workspace_id', workspaceId)
      .contains('active_integrations', { [provider]: true })
      .limit(1)
      .maybeSingle();

    if (agentError || !agent) {
      console.log(`No active agent for ${provider} in workspace ${workspaceId}`);
      return { success: false, error: 'No agent configured for this channel' };
    }

    const agentConfig = agent.config || {};
    const systemPrompt = agentConfig.systemPrompt || 'You are a helpful assistant responding via messaging.';

    // ── Step 2: Upsert contact ─────────────────────────────────────────────────
    let contactId: string | undefined;
    const { data: contact } = await supabase
      .from('contacts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('phone_or_id', senderPhone)
      .eq('provider', provider)
      .maybeSingle();

    if (contact) {
      contactId = contact.id;
    } else {
      const { data: newContact, error: createError } = await supabase
        .from('contacts')
        .insert([{ workspace_id: workspaceId, phone_or_id: senderPhone, provider, created_at: new Date().toISOString() }])
        .select('id')
        .single();
      if (!createError) contactId = newContact?.id;
    }

    // ── Step 3: Load last 10 messages from Unified Inbox as history ────────────
    const inboxConvId = `${provider}_${senderPhone.replace(/[^\w]/g, '_')}_${workspaceId}`;
    const now = new Date().toISOString();

    const { data: historyRows } = await supabase
      .from('inbox_messages')
      .select('role, content')
      .eq('conversation_id', inboxConvId)
      .order('created_at', { ascending: true })
      .limit(10);

    const conversationHistory: LLMMessage[] = (historyRows || []).map(r => ({
      role: (r.role === 'agent' ? 'assistant' : r.role) as LLMMessage['role'],
      content: r.content,
    }));

    // ── Step 4: Call workspace LLM (BYOK — any provider) ──────────────────────
    const messages: LLMMessage[] = [
      ...conversationHistory,
      { role: 'user', content: senderMessage },
    ];

    const aiResponse = await UniversalLLMAdapter.chat(workspaceId, messages, systemPrompt);
    const aiText = aiResponse.content || 'Unable to generate response';
    const tokensUsed = aiResponse.usage?.totalTokens;

    // ── Step 5: Single write to Unified Inbox ─────────────────────────────────
    const { data: inboxConv, error: inboxConvError } = await supabase
      .from('inbox_conversations')
      .upsert(
        {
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
        },
        { onConflict: 'id' }
      )
      .select('id')
      .single();

    if (inboxConvError) {
      console.error('Failed to upsert inbox_conversation:', inboxConvError);
    } else if (inboxConv) {
      const userMsgTime = new Date(Date.now() - 100).toISOString();
      await supabase.from('inbox_messages').insert([
        { conversation_id: inboxConv.id, role: 'user',  content: senderMessage, type: 'text', created_at: userMsgTime },
        { conversation_id: inboxConv.id, role: 'agent', content: aiText,        type: 'text', created_at: now },
      ]);
    }

    // ── Step 6: Send reply via channel provider ────────────────────────────────
    const sendResult = await sendMessageViaProvider(workspaceId, provider, senderPhone, aiText);
    if (!sendResult.success) {
      console.error(`Failed to send via ${provider}:`, sendResult.error);
    }

    // ── Step 7: Log usage with real token count ────────────────────────────────
    await logUsage({
      workspace_id: workspaceId,
      user_id: 'system',
      agent_id: agent.id,
      action: CHANNEL_USAGE_ACTIONS[provider],
      status: 'success',
      cost_credits: tokensUsed ? Math.ceil(tokensUsed / 1000) : 1,
      metadata: {
        contact_id: contactId,
        provider,
        media_received: !!mediaUrl,
        llm_provider: aiResponse.provider,
        llm_model: aiResponse.model,
        tokens_used: tokensUsed,
      },
    });

    return { success: true, agentId: agent.id, response: aiText };
  } catch (error: any) {
    console.error('Message routing error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send message via the appropriate provider adapter.
 * Reads credentials from channel_configs (canonical store) with fallback to workspace_integrations.
 */
async function sendMessageViaProvider(
  workspaceId: string,
  provider: Channel,
  recipientId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabase();

    // channel_configs is the canonical store written by ChannelKeyManager
    const { data: channelConfig } = await supabase
      .from('channel_configs')
      .select('config')
      .eq('workspace_id', workspaceId)
      .eq('provider', provider)
      .eq('is_active', true)
      .maybeSingle();

    // Fallback to legacy workspace_integrations table
    let config = channelConfig?.config;
    if (!config) {
      const { data: legacyIntegration } = await supabase
        .from('workspace_integrations')
        .select('config')
        .eq('workspace_id', workspaceId)
        .eq('provider', provider)
        .maybeSingle();
      config = legacyIntegration?.config;
    }

    if (!config) {
      return { success: false, error: `${provider} integration not configured` };
    }

    switch (provider) {
      case 'whatsapp': {
        const adapter = new TwilioWhatsAppAdapter({
          accountSid: config.accountSid,
          authToken: config.authToken,
          phoneNumber: config.phoneNumber,
        });
        const result = await adapter.sendMessage({ to: recipientId, body: message });
        return { success: result.success, error: result.error };
      }
      case 'facebook': {
        const adapter = new FacebookMessengerAdapter(config.pageAccessToken, config.verifyToken);
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      case 'instagram': {
        const adapter = new InstagramMessagingAdapter(config.pageAccessToken);
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      default:
        return { success: false, error: `Unknown provider: ${provider}` };
    }
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Queue and immediately process a webhook message.
 * Logs to webhook_queue for auditability; replace routeIncomingMessage
 * call with a job queue (e.g. BullMQ / pg-boss) when horizontal scale is needed.
 */
export async function queueWebhookMessage(
  workspaceId: string,
  provider: Channel,
  senderPhone: string,
  message: string,
  mediaUrl?: string
): Promise<{ success: boolean; queueId?: string; error?: string }> {
  try {
    const supabase = getSupabase();
    const { data: queued, error: queueError } = await supabase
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

    if (queueError) return { success: false, error: queueError.message };

    const result = await routeIncomingMessage(workspaceId, provider, senderPhone, message, mediaUrl);

    await supabase
      .from('webhook_queue')
      .update({ status: result.success ? 'processed' : 'failed' })
      .eq('id', queued.id);

    return { success: result.success, queueId: queued.id, error: result.error };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
