/**
 * messageRouting.ts — Phase-2 refactor
 *  - Uses UniversalLLMAdapter (BYOK: any provider via workspace config)
 *  - JSONB containment query (@>) — works with GIN index on active_integrations
 *  - Single write: inbox_conversations + inbox_messages only (no legacy dual-write)
 *  - Actual token counts forwarded to logUsage cost_credits
 */
import crypto from 'node:crypto';
import { getSupabase } from '../lib/supabase.js';
import { logUsage, type UsageLog } from './usageTracking.js';
import { UniversalLLMAdapter, LLMMessage, chatWithRetry } from '../adapters/llmAdapter.js';
import { TwilioWhatsAppAdapter, FacebookMessengerAdapter, InstagramMessagingAdapter, TwilioSMSAdapter, TelegramBotAdapter } from '../adapters/messagingAdapters.js';
import { ChannelKeyManager, type ChannelType } from './channelKeyManager.js';
import { getProductContext } from './productContext.js';
import { syncContactToSheets } from './sheetsSync.js';
import { classifyIntent, buildIntentContextBlock, type MessageIntent } from './intentClassifier.js';
import { fireAutomationEvent, advanceContactStage } from './automationEngine.js';
import { executeFlows } from './flowExecutor.js';
import { buildAgentSystemPrompt } from './agentPrompt.js';

type ProviderAlias = 'whatsapp' | 'facebook' | 'instagram' | 'twilio_sms' | 'telegram_bot' | 'tiktok' | 'email_smtp';
type RoutedChannel = ProviderAlias | 'whatsapp_twilio' | 'whatsapp_business_api' | 'facebook_messenger' | 'instagram_messaging';

const CHANNEL_USAGE_ACTIONS: Record<ProviderAlias, UsageLog['action']> = {
  whatsapp: 'whatsapp_send',
  facebook: 'facebook_send',
  instagram: 'instagram_send',
  twilio_sms: 'sms_receive',
  telegram_bot: 'telegram_receive',
  tiktok: 'tiktok_receive',
  email_smtp: 'email_receive',
};

export function normalizeProviderAlias(channel: RoutedChannel): ProviderAlias {
  switch (channel) {
    case 'whatsapp':
    case 'whatsapp_twilio':
    case 'whatsapp_business_api':
      return 'whatsapp';
    case 'facebook':
    case 'facebook_messenger':
      return 'facebook';
    case 'instagram':
    case 'instagram_messaging':
      return 'instagram';
    case 'twilio_sms':
    case 'telegram_bot':
    case 'tiktok':
    case 'email_smtp':
      return channel; // already their own canonical alias
    default:
      return 'whatsapp'; // safety fallback
  }
}

export function resolveChannelConfigType(provider: ProviderAlias): ChannelType[] {
  switch (provider) {
    case 'whatsapp':
      // Prefer Twilio where available for two-way operational parity.
      return ['whatsapp_twilio', 'whatsapp_business_api'];
    case 'facebook':
      return ['facebook_messenger'];
    case 'instagram':
      return ['instagram_messaging'];
    case 'telegram_bot':
      return ['telegram_bot'];
    default:
      return [];
  }
}

/**
 * Route an incoming message to the workspace's active agent for the given channel,
 * generate an AI reply via the workspace's configured LLM, persist both turns
 * to the Unified Inbox, and send back via provider.
 */
export async function routeIncomingMessage(
  workspaceId: string,
  provider: RoutedChannel,
  senderPhone: string,
  senderMessage: string,
  mediaUrl?: string
): Promise<{ success: boolean; agentId?: string; response?: string; error?: string }> {
  try {
    const supabase = getSupabase();
    const providerAlias = normalizeProviderAlias(provider);

    // ── Step 1: Find agent with this channel active (JSONB containment — GIN-indexable) ──
    // active_integrations lives inside agents.config JSONB, not as a top-level column.
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id, config')
      .eq('workspace_id', workspaceId)
      .eq('status', 'Live')
      .contains('config', { active_integrations: { [providerAlias]: true } })
      .limit(1)
      .maybeSingle();

    // Fallback: pick any Live agent for this workspace if the JSONB key is not populated
    let resolvedAgent = agent;
    if (!agent && !agentError) {
      const { data: fallback } = await supabase
        .from('agents')
        .select('id, config')
        .eq('workspace_id', workspaceId)
        .eq('status', 'Live')
        .limit(1)
        .maybeSingle();
      resolvedAgent = fallback;
    }

    if (!resolvedAgent) {
      console.log(`No active agent for ${providerAlias} in workspace ${workspaceId}`);
      return { success: false, error: 'No agent configured for this channel' };
    }

    const agentConfig = resolvedAgent.config || {};
    const systemPrompt = buildAgentSystemPrompt(agentConfig, {
      fallbackPrompt: 'You are a helpful assistant responding via messaging.',
      query: senderMessage,
    });

    // ── E-1: Classify intent before hitting the main LLM (fire parallel with contact upsert) ──
    const intentPromise = classifyIntent(workspaceId, senderMessage);

    // ── Step 2: Upsert contact (phone_or_id + provider columns added via migration) ──
    let contactId: string | undefined;
    let contactDisplayName: string | undefined;
    const { data: contact } = await supabase
      .from('contacts')
      .select('id, name')
      .eq('workspace_id', workspaceId)
      .eq('phone_or_id', senderPhone)
      .eq('provider', providerAlias)
      .maybeSingle();

    if (contact) {
      contactId = contact.id;
      contactDisplayName = contact.name || undefined;
    } else {
      const { data: newContact, error: createError } = await supabase
        .from('contacts')
        .insert([{
          workspace_id: workspaceId,
          phone_or_id:  senderPhone,
          phone:        senderPhone,
          name:         senderPhone,         // default display name until enriched
          provider:     providerAlias,
          status:       'New Lead',
          source:       providerAlias,
          created_at:   new Date().toISOString(),
        }])
        .select('id')
        .single();
      if (!createError) {
        contactId = newContact?.id;
        // M-1: Sync new contact to Google Sheets (fire-and-forget)
        syncContactToSheets(workspaceId, {
          name:       senderPhone,
          phone:      senderPhone,
          source:     providerAlias,
          status:     'New Lead',
          created_at: new Date().toISOString(),
        }).catch(() => {});
      }
    }

    // ── Step 3: Resolve or create conversation ID (must be a valid UUID) ──────────────────────────────────────────────────────────────────────────────────────────
    // Look up existing conversation by workspace + phone + channel using the unique index
    // added via migration. Fall back to a fresh UUID for new conversations.
    const now = new Date().toISOString();

    const { data: existingConv } = await supabase
      .from('inbox_conversations')
      .select('id, ai_enabled')
      .eq('workspace_id', workspaceId)
      .eq('phone', senderPhone)
      .eq('channel', providerAlias)
      .maybeSingle();

    let globalAiEnabled = true;
    if (providerAlias === 'whatsapp') {
      const candidateChannelTypes = resolveChannelConfigType(providerAlias);
      for (const channelType of candidateChannelTypes) {
        const channelConfig = await ChannelKeyManager.getChannelConfig(workspaceId, channelType);
        if (!channelConfig) continue;
        const metadata = (channelConfig.config_metadata || {}) as Record<string, any>;
        if (typeof metadata.global_ai_enabled === 'boolean') {
          globalAiEnabled = metadata.global_ai_enabled;
        }
        break;
      }
    }

    const isExistingConversation = !!existingConv?.id;
    const conversationAiEnabled = isExistingConversation
      ? existingConv.ai_enabled !== false
      : globalAiEnabled;

    const inboxConvId: string = existingConv?.id ?? crypto.randomUUID();

    const upsertPayload: Record<string, any> = {
      id: inboxConvId,
      workspace_id: workspaceId,
      agent_id: resolvedAgent.id,
      channel: providerAlias,
      contact_name: contactDisplayName || senderPhone,
      phone: senderPhone,
      last_message_preview: senderMessage,
      status: 'open',
      unread: true,
      updated_at: now,
    };
    if (!isExistingConversation) {
      upsertPayload.ai_enabled = conversationAiEnabled;
    }

    const { data: inboxConv, error: inboxConvError } = await supabase
      .from('inbox_conversations')
      .upsert(upsertPayload, { onConflict: 'id' })
      .select('id')
      .single();

    if (inboxConvError) {
      console.error('Failed to upsert inbox_conversation:', inboxConvError);
      return { success: false, error: 'Failed to persist conversation state' };
    }

    const userMsgTime = new Date(Date.now() - 100).toISOString();
    await supabase.from('inbox_messages').insert([
      { conversation_id: inboxConv.id, role: 'user', content: senderMessage, type: 'text', created_at: userMsgTime },
    ]);

    if (!conversationAiEnabled) {
      return { success: true, agentId: resolvedAgent.id, response: '' };
    }

    // ── Step 4: Load last 20 messages; compress older 14 into a summary (→ M-5) ──
    const { data: historyRows } = await supabase
      .from('inbox_messages')
      .select('role, content')
      .eq('conversation_id', inboxConvId)
      .order('created_at', { ascending: true })
      .limit(20);

    const allHistory: LLMMessage[] = (historyRows || []).map(r => ({
      role: (r.role === 'agent' ? 'assistant' : r.role) as LLMMessage['role'],
      content: r.content,
    }));

    // Compress oldest messages beyond the 6-message window into a system summary
    let conversationHistory: LLMMessage[];
    if (allHistory.length > 6) {
      const older = allHistory.slice(0, allHistory.length - 6);
      const recent = allHistory.slice(allHistory.length - 6);
      const summaryLines = older.map(m => `${m.role === 'assistant' ? 'Agent' : 'User'}: ${m.content}`).join('\n');
      conversationHistory = [
        { role: 'system', content: `Previous conversation summary:\n${summaryLines}` },
        ...recent,
      ];
    } else {
      conversationHistory = allHistory;
    }

    // ── Step 5: Call workspace LLM with retry (BYOK — any provider) ──────────────────────────────────────────
    const messages: LLMMessage[] = [
      ...conversationHistory,
      { role: 'user', content: senderMessage },
    ];

    // M-4: Inject product catalog context (Shopify / WooCommerce) if configured
    const productCtx = await getProductContext(workspaceId).catch(() => '');

    // E-1: Resolve intent (started in parallel earlier)
    const intent: MessageIntent = await intentPromise;
    const intentBlock = buildIntentContextBlock(intent);

    // E-3: Inject available booking slots when user is asking to book
    let slotsBlock = '';
    if (intent === 'booking') {
      const today = new Date().toISOString().split('T')[0];
      const { data: bookedSlots } = await supabase
        .from('calendar_events')
        .select('event_date, event_time')
        .eq('workspace_id', workspaceId)
        .gte('event_date', today)
        .order('event_date', { ascending: true })
        .limit(20);
      if (bookedSlots && bookedSlots.length > 0) {
        const slotLines = bookedSlots.map(s => `${s.event_date} ${s.event_time}`).join(', ');
        slotsBlock = `\n\n[ALREADY BOOKED SLOTS — do NOT offer these]: ${slotLines}`;
      }
    }

    // Build final enriched system prompt
    const enrichedSystemPrompt = [
      systemPrompt,
      productCtx || '',
      intentBlock || '',
      slotsBlock || '',
    ].filter(Boolean).join('\n\n');

    // E-7: If intent is spam, short-circuit — don't burn LLM tokens
    if (intent === 'spam') {
      return { success: true, agentId: resolvedAgent!.id, response: '' };
    }

    const aiResponse = await chatWithRetry(workspaceId, messages, enrichedSystemPrompt);
    const aiText = aiResponse.content || 'Unable to generate response';
    const tokensUsed = aiResponse.usage?.totalTokens;

    // ── Step 6: Persist agent reply to Unified Inbox ──────────────────────────
    await supabase.from('inbox_messages').insert([
      { conversation_id: inboxConv.id, role: 'agent', content: aiText, type: 'text', created_at: now },
    ]);

    // ── Step 7: Send reply via channel provider ────────────────────────────────
    const sendResult = await sendMessageViaProvider(workspaceId, providerAlias, senderPhone, aiText);
    if (!sendResult.success) {
      console.error(`Failed to send via ${providerAlias}:`, sendResult.error);
    }

    // ── Step 8: Log usage with real token count ────────────────────────────────
    await logUsage({
      workspace_id: workspaceId,
      user_id: 'system',
      agent_id: resolvedAgent!.id,
      action: CHANNEL_USAGE_ACTIONS[providerAlias],
      status: 'success',
      cost_credits: tokensUsed ? Math.ceil(tokensUsed / 1000) : 1,
      metadata: {
        contact_id: contactId,
        provider: providerAlias,
        media_received: !!mediaUrl,
        llm_provider: aiResponse.provider,
        llm_model: aiResponse.model,
        tokens_used: tokensUsed,
        intent,
      },
    });

    // ── E-8: Auto-tag contact with detected intent (fire-and-forget) ───────────────────
    const taggableIntents: MessageIntent[] = ['booking', 'support', 'sales'];
    if (contactId && taggableIntents.includes(intent)) {
      const intentTag = `intent:${intent}`;
      Promise.resolve(
        supabase
          .from('contacts')
          .select('tags')
          .eq('id', contactId)
          .eq('workspace_id', workspaceId)
          .maybeSingle()
      ).then(({ data: c }) => {
          const tags: string[] = Array.isArray(c?.tags) ? c.tags : [];
          if (!tags.includes(intentTag)) {
            supabase.from('contacts')
              .update({ tags: [...tags, intentTag] })
              .eq('id', contactId!)
              .eq('workspace_id', workspaceId)
              .then(() => {});
          }
        })
        .catch(() => {});
    }

    // ── E-4: Fire inbox_message automation + advance CRM stage (fire-and-forget) ──
    if (contactId) {
      fireAutomationEvent(workspaceId, 'inbox_message', {
        contact_id:   contactId,
        contact_name: contactDisplayName || senderPhone,
        phone:        senderPhone,
        channel:      providerAlias,
        intent,
      }).catch(() => {});

      // E-2: Execute visual flows
      executeFlows(workspaceId, 'inbox_message', {
        contact_id:   contactId,
        contact_name: contactDisplayName || senderPhone,
        phone:        senderPhone,
        channel:      providerAlias,
        intent,
        message:      senderMessage,
      }).catch(() => {});
    }

    return { success: true, agentId: resolvedAgent!.id, response: aiText };
  } catch (error: any) {
    console.error('Message routing error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send message via the appropriate provider adapter.
 * Reads credentials from workspace_channel_configs (canonical encrypted store).
 */
async function sendMessageViaProvider(
  workspaceId: string,
  provider: ProviderAlias,
  recipientId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const candidateChannelTypes = resolveChannelConfigType(provider);
    let channelRecord: Awaited<ReturnType<typeof ChannelKeyManager.getChannelConfig>> | null = null;
    for (const channelType of candidateChannelTypes) {
      channelRecord = await ChannelKeyManager.getChannelConfig(workspaceId, channelType);
      if (channelRecord) {
        break;
      }
    }

    const config: Record<string, any> | null = channelRecord?.credentials ?? null;

    if (!config) {
      return { success: false, error: `${provider} integration not configured` };
    }

    switch (provider) {
      case 'whatsapp': {
        const adapter = new TwilioWhatsAppAdapter({
          accountSid: config.accountSid || config.account_sid,
          authToken: config.authToken || config.auth_token,
          phoneNumber: config.phoneNumber || config.phone_number,
        });
        const result = await adapter.sendMessage({ to: recipientId, body: message });
        return { success: result.success, error: result.error };
      }
      case 'facebook': {
        const adapter = new FacebookMessengerAdapter(
          config.pageAccessToken || config.page_access_token,
          config.verifyToken || config.verify_token
        );
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      case 'instagram': {
        const adapter = new InstagramMessagingAdapter(config.pageAccessToken || config.page_access_token);
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      case 'twilio_sms': {
        const channelRecord = await ChannelKeyManager.getChannelConfig(workspaceId, 'twilio_sms');
        const creds = channelRecord?.credentials as any;
        if (!creds?.account_sid) return { success: false, error: 'twilio_sms credentials not configured' };
        const adapter = new TwilioSMSAdapter({
          accountSid:  creds.account_sid,
          authToken:   creds.auth_token,
          phoneNumber: creds.phone_number,
        });
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      case 'telegram_bot': {
        const channelRecord = await ChannelKeyManager.getChannelConfig(workspaceId, 'telegram_bot');
        const creds = channelRecord?.credentials as any;
        if (!creds?.bot_token) return { success: false, error: 'telegram_bot credentials not configured' };
        const adapter = new TelegramBotAdapter({ bot_token: creds.bot_token });
        const result = await adapter.sendMessage(recipientId, message);
        return { success: result.success, error: result.error };
      }
      case 'tiktok':
      case 'email_smtp':
        // Outbound replies for these channels are stored in the inbox.
        // Auto-send is not implemented here; use channel-specific endpoints for outbound.
        console.log(`[messageRouting] Inbox-only for '${provider}' — no auto-send.`);
        return { success: true };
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
  provider: RoutedChannel,
  senderPhone: string,
  message: string,
  mediaUrl?: string
): Promise<{ success: boolean; queueId?: string; error?: string }> {
  try {
    const supabase = getSupabase();
    const providerAlias = normalizeProviderAlias(provider);
    const { data: queued, error: queueError } = await supabase
      .from('webhook_queue')
      .insert([{
        workspace_id: workspaceId,
        provider: providerAlias,
        sender_phone: senderPhone,
        message,
        media_url: mediaUrl,
        status: 'pending',
        created_at: new Date().toISOString(),
      }])
      .select('id')
      .single();

    if (queueError) return { success: false, error: queueError.message };

    const result = await routeIncomingMessage(workspaceId, providerAlias, senderPhone, message, mediaUrl);

    await supabase
      .from('webhook_queue')
      .update({ status: result.success ? 'processed' : 'failed' })
      .eq('id', queued.id);

    return { success: result.success, queueId: queued.id, error: result.error };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
