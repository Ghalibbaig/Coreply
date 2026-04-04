import { ChannelKeyManager, type VoiceProvider, type TwilioVoiceCredentials } from '../services/channelKeyManager.js';
import { UniversalLLMAdapter } from './llmAdapter.js';
import { supabase } from '../lib/supabase.js';

// ============================================================================
// AI VOICE CALLING ADAPTER
// ============================================================================
// Handles voice calls with AI using user's Twilio/Bland/Vapi/Retell credentials
// Platform pays $0 for voice infrastructure (BYOC model)
// ============================================================================

export interface VoiceCallConfig {
  workspaceId: string;
  to: string;
  from?: string;
  greeting?: string;
  systemPrompt?: string;
  agentId?: string;
  maxDuration?: number; // minutes
  enableRecording?: boolean;
  enableTranscription?: boolean;
}

export interface VoiceCallResponse {
  success: boolean;
  call_sid?: string;
  error?: string;
  provider: string;
  estimated_cost?: string;
}

export interface CallTranscript {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  confidence?: number;
}

interface AgentVoiceContext {
  greeting?: string;
  systemPrompt?: string;
  ttsVoice?: string;
}

export class VoiceCallingAdapter {
  // ============================================================================
  // INITIATE OUTBOUND CALL
  // ============================================================================

  static async makeCall(config: VoiceCallConfig): Promise<VoiceCallResponse> {
    try {
      // Get voice settings
      const voiceSettings = await ChannelKeyManager.getVoiceSettings(config.workspaceId);
      
      if (!voiceSettings) {
        return {
          success: false,
          error: 'Voice calling not configured for this workspace',
          provider: 'none'
        };
      }

      // Route to appropriate voice provider
      switch (voiceSettings.voice_provider) {
        case 'twilio':
          return await this.makeTwilioCall(
            voiceSettings.credentials as TwilioVoiceCredentials,
            config,
            voiceSettings
          );
        
        default:
          return {
            success: false,
            error: `Voice provider ${voiceSettings.voice_provider} not yet implemented`,
            provider: voiceSettings.voice_provider
          };
      }
    } catch (error) {
      console.error('Error making voice call:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: 'unknown'
      };
    }
  }

  // ============================================================================
  // TWILIO VOICE CALLING
  // ============================================================================

  private static async makeTwilioCall(
    credentials: TwilioVoiceCredentials,
    config: VoiceCallConfig,
    voiceSettings: any
  ): Promise<VoiceCallResponse> {
    try {
      const auth = Buffer.from(`${credentials.account_sid}:${credentials.auth_token}`).toString('base64');
      const url = `https://api.twilio.com/2010-04-01/Accounts/${credentials.account_sid}/Calls.json`;

      // Build TwiML URL for AI voice interaction
      const twimlUrl = `${process.env.BASE_URL}/api/voice/twiml/${config.workspaceId}${config.agentId ? `?agent_id=${encodeURIComponent(config.agentId)}` : ''}`;

      const formData = new URLSearchParams();
      formData.append('To', config.to);
      formData.append('From', config.from || credentials.phone_numbers[0]);
      formData.append('Url', twimlUrl);
      formData.append('Method', 'POST');
      formData.append('StatusCallback', `${process.env.BASE_URL}/api/voice/status/${config.workspaceId}`);
      formData.append('StatusCallbackMethod', 'POST');
      
      if (config.enableRecording !== false) {
        formData.append('Record', 'true');
        formData.append('RecordingStatusCallback', `${process.env.BASE_URL}/api/voice/recording/${config.workspaceId}`);
      }

      if (config.maxDuration) {
        formData.append('Timeout', String(config.maxDuration * 60));
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData
      });

      const result = (await response.json()) as any;

      if (!response.ok) {
        return {
          success: false,
          error: result.message || 'Failed to initiate call',
          provider: 'twilio'
        };
      }

      // Save call log
      await supabase
        .from('voice_call_logs')
        .insert({
          workspace_id: config.workspaceId,
          agent_id: config.agentId || null,
          call_sid: result.sid,
          from_number: config.from || credentials.phone_numbers[0],
          to_number: config.to,
          direction: 'outbound',
          status: result.status,
          created_at: new Date().toISOString()
        });

      return {
        success: true,
        call_sid: result.sid,
        provider: 'twilio',
        estimated_cost: '$0.013-0.09 per minute (paid by user to Twilio)'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: 'twilio'
      };
    }
  }

  private static mapPrebuiltVoiceToTwilioPolly(voiceName?: string): string {
    const normalized = String(voiceName || '').trim().toLowerCase();
    const voiceMap: Record<string, string> = {
      zephyr: 'Polly.Joanna',
      puck: 'Polly.Matthew',
      charon: 'Polly.Brian',
      kore: 'Polly.Emma',
      fenrir: 'Polly.Joey',
      leda: 'Polly.Kendra',
      orus: 'Polly.Matthew',
      aoede: 'Polly.Amy',
      callirrhoe: 'Polly.Emma',
      autonoe: 'Polly.Joanna',
      enceladus: 'Polly.Kimberly',
      iapetus: 'Polly.Brian',
      umbriel: 'Polly.Amy',
      algieba: 'Polly.Emma',
      despina: 'Polly.Kendra',
      erinome: 'Polly.Joanna',
      algenib: 'Polly.Matthew',
      rasalgethi: 'Polly.Brian',
      laomedeia: 'Polly.Joey',
      achernar: 'Polly.Amy',
      alnilam: 'Polly.Matthew',
      schedar: 'Polly.Joanna',
      gacrux: 'Polly.Brian',
      pulcherrima: 'Polly.Emma',
      achird: 'Polly.Joanna',
      zubenelgenubi: 'Polly.Kevin',
      vindemiatrix: 'Polly.Amy',
      sadachbia: 'Polly.Kendra',
      sadaltager: 'Polly.Matthew',
      sulafat: 'Polly.Joanna',
    };

    return voiceMap[normalized] || 'Polly.Joanna';
  }

  private static async getAgentVoiceContext(workspaceId: string, agentId?: string): Promise<AgentVoiceContext | null> {
    if (!agentId) {
      return null;
    }

    try {
      const { data: agent } = await supabase
        .from('agents')
        .select('id, name, config, workspace_id')
        .eq('id', agentId)
        .eq('workspace_id', workspaceId)
        .single();

      if (!agent) {
        return null;
      }

      const agentConfig = (agent as any).config || {};
      const voiceConfig = agentConfig.integrationConfig?.voice || {};

      return {
        greeting: voiceConfig.incomingGreeting || agentConfig.welcomeMessage || `Hello, this is ${agent.name}. How can I help you today?`,
        systemPrompt: voiceConfig.systemPrompt || agentConfig.systemPrompt,
        ttsVoice: this.mapPrebuiltVoiceToTwilioPolly(agentConfig.voice || voiceConfig.voice),
      };
    } catch (error) {
      console.error('Error loading agent voice context:', error);
      return null;
    }
  }

  private static async getAssignedInboundAgentId(workspaceId: string): Promise<string | undefined> {
    try {
      const { data: agents } = await supabase
        .from('agents')
        .select('id, status, config')
        .eq('workspace_id', workspaceId);

      if (!agents || agents.length === 0) {
        return undefined;
      }

      const voiceAgents = agents.filter((agent: any) => Array.isArray(agent.config?.activeIntegrations) && agent.config.activeIntegrations.includes('voice'));
      const liveVoiceAgent = voiceAgents.find((agent: any) => String(agent.status).toLowerCase() === 'live');

      return liveVoiceAgent?.id || voiceAgents[0]?.id;
    } catch (error) {
      console.error('Error resolving inbound voice agent:', error);
      return undefined;
    }
  }

  // ============================================================================
  // GENERATE TWIML FOR AI CONVERSATION
  // ============================================================================

  static async generateTwiML(workspaceId: string, callSid: string, agentId?: string): Promise<string> {
    try {
      // Get voice settings
      const voiceSettings = await ChannelKeyManager.getVoiceSettings(workspaceId);
      const voiceSettingsMeta = (voiceSettings?.voice_settings || {}) as Record<string, unknown>;
      const defaultOutboundAgentId = typeof voiceSettingsMeta.default_outbound_agent_id === 'string'
        ? voiceSettingsMeta.default_outbound_agent_id
        : undefined;
      const inboundAgentId = await this.getAssignedInboundAgentId(workspaceId);
      const resolvedAgentId = agentId || inboundAgentId || defaultOutboundAgentId;
      const agentContext = await this.getAgentVoiceContext(workspaceId, resolvedAgentId);
      const greeting = agentContext?.greeting || voiceSettings?.greeting_message || 
        'Hello! Thanks for calling. How can I help you today?';
      const sayVoice = agentContext?.ttsVoice || String(voiceSettingsMeta.tts_voice || 'Polly.Joanna');
      const query = resolvedAgentId ? `?agent_id=${encodeURIComponent(String(resolvedAgentId))}` : '';

      // TwiML response with AI-powered speech recognition
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${sayVoice}">${this.escapeXml(greeting)}</Say>
  <Gather
    input="speech"
    action="${process.env.BASE_URL}/api/voice/respond/${workspaceId}/${callSid}${query}"
    method="POST"
    speechTimeout="3"
    speechModel="phone_call"
    enhanced="true"
    language="en-US"
  >
    <Say voice="${sayVoice}">Please speak after the tone.</Say>
  </Gather>
  <Say voice="${sayVoice}">I didn't hear anything. Goodbye!</Say>
</Response>`;

      return twiml;
    } catch (error) {
      console.error('Error generating TwiML:', error);
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Sorry, there was an error. Please try again later.</Say>
  <Hangup/>
</Response>`;
    }
  }

  // ============================================================================
  // PROCESS SPEECH AND GENERATE AI RESPONSE
  // ============================================================================

  static async processVoiceInput(
    workspaceId: string,
    callSid: string,
    speechResult: string,
    confidence: number,
    agentId?: string
  ): Promise<string> {
    try {
      // Get call log for this call
      const { data: callLog } = await supabase
        .from('voice_call_logs')
        .select('*')
        .eq('call_sid', callSid)
        .single();

      if (!callLog) {
        throw new Error('Call log not found');
      }

      // Build short conversational context from accumulated transcript
      const existingTranscript = String(callLog.transcript || '').trim();
      const transcriptLines = existingTranscript
        ? existingTranscript.split('\n').map((line: string) => line.trim()).filter(Boolean)
        : [];
      const recentTranscript = transcriptLines.slice(-12).join('\n');

      const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
      if (recentTranscript) {
        messages.push({
          role: 'assistant',
          content: `Conversation context so far:\n${recentTranscript}`
        });
      }
      messages.push({ role: 'user', content: speechResult });

      // Get AI configuration
      const voiceSettings = await ChannelKeyManager.getVoiceSettings(workspaceId);
      const voiceSettingsMeta = (voiceSettings?.voice_settings || {}) as Record<string, unknown>;
      const defaultOutboundAgentId = typeof voiceSettingsMeta.default_outbound_agent_id === 'string'
        ? voiceSettingsMeta.default_outbound_agent_id
        : undefined;
      const inboundAgentId = await this.getAssignedInboundAgentId(workspaceId);
      const resolvedAgentId = agentId || inboundAgentId || defaultOutboundAgentId;
      const agentContext = await this.getAgentVoiceContext(workspaceId, resolvedAgentId);
      const systemPrompt = agentContext?.systemPrompt || voiceSettings?.system_prompt ||
        'You are a helpful phone assistant. Keep responses brief and conversational since this is a voice call. Avoid long explanations.';
      const sayVoice = agentContext?.ttsVoice || String(voiceSettingsMeta.tts_voice || 'Polly.Joanna');
      const query = resolvedAgentId ? `?agent_id=${encodeURIComponent(String(resolvedAgentId))}` : '';

      // Generate AI response
      const aiResponse = await UniversalLLMAdapter.chat(
        workspaceId,
        messages,
        systemPrompt
      );

      // Update call transcript
      const currentTranscript = existingTranscript;
      const updatedTranscript = currentTranscript + 
        `${currentTranscript ? '\n' : ''}User: ${speechResult}\nAI: ${aiResponse.content}`;

      await supabase
        .from('voice_call_logs')
        .update({ transcript: updatedTranscript })
        .eq('call_sid', callSid);

      // Generate TwiML response
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${sayVoice}">${this.escapeXml(aiResponse.content)}</Say>
  <Gather
    input="speech"
    action="${process.env.BASE_URL}/api/voice/respond/${workspaceId}/${callSid}${query}"
    method="POST"
    speechTimeout="3"
    speechModel="phone_call"
    enhanced="true"
    language="en-US"
  >
    <Say voice="${sayVoice}">Is there anything else I can help you with?</Say>
  </Gather>
  <Say voice="${sayVoice}">Thank you for calling. Goodbye!</Say>
  <Hangup/>
</Response>`;

      return twiml;
    } catch (error) {
      console.error('Error processing voice input:', error);
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Sorry, I encountered an error. Please try again.</Say>
  <Hangup/>
</Response>`;
    }
  }

  // ============================================================================
  // CALL STATUS UPDATES
  // ============================================================================

  static async updateCallStatus(
    callSid: string,
    status: string,
    duration?: number,
    recordingUrl?: string
  ): Promise<void> {
    try {
      const updateData: any = {
        status,
        updated_at: new Date().toISOString()
      };

      if (status === 'completed') {
        updateData.ended_at = new Date().toISOString();
        updateData.duration_seconds = duration || 0;
      }

      if (recordingUrl) {
        updateData.recording_url = recordingUrl;
      }

      await supabase
        .from('voice_call_logs')
        .update(updateData)
        .eq('call_sid', callSid);
    } catch (error) {
      console.error('Error updating call status:', error);
    }
  }

  // ============================================================================
  // GENERATE CALL SUMMARY WITH AI
  // ============================================================================

  static async generateCallSummary(callSid: string, workspaceId: string): Promise<void> {
    try {
      const { data: callLog } = await supabase
        .from('voice_call_logs')
        .select('*')
        .eq('call_sid', callSid)
        .single();

      if (!callLog || !callLog.transcript) {
        return;
      }

      // Use AI to generate call summary
      const summaryPrompt = `Summarize this phone conversation in 2-3 sentences:\n\n${callLog.transcript}`;
      
      const summary = await UniversalLLMAdapter.chat(
        workspaceId,
        [{ role: 'user', content: summaryPrompt }],
        'You are a call summarization assistant. Create brief, professional summaries.'
      );

      // Analyze sentiment
      const sentimentPrompt = `Analyze the sentiment of this conversation. Reply with only a number between -1 (very negative) and 1 (very positive):\n\n${callLog.transcript}`;
      
      const sentimentResponse = await UniversalLLMAdapter.chat(
        workspaceId,
        [{ role: 'user', content: sentimentPrompt }],
        'You analyze sentiment. Reply with only a decimal number between -1 and 1.'
      );

      const sentimentScore = parseFloat(sentimentResponse.content) || 0;

      // Update call log
      await supabase
        .from('voice_call_logs')
        .update({
          call_summary: summary.content,
          sentiment_score: Math.max(-1, Math.min(1, sentimentScore))
        })
        .eq('call_sid', callSid);

      await this.syncOutboundLeadOutcome(callSid, workspaceId, callLog, summary.content, sentimentScore);
    } catch (error) {
      console.error('Error generating call summary:', error);
    }
  }

  private static detectLeadOutcome(transcript: string, summary: string) {
    const full = `${transcript || ''}\n${summary || ''}`.toLowerCase();
    const isBooked = /(booked|appointment|schedule|meeting confirmed)/.test(full);
    const doNotCall = /(do not call|don't call|stop calling|unsubscribe)/.test(full);
    const notInterested = /(not interested|no thanks|no longer interested)/.test(full);

    if (doNotCall) return { stage: 'do_not_call', doNotCall: true };
    if (isBooked) return { stage: 'booked', doNotCall: false };
    if (notInterested) return { stage: 'not_interested', doNotCall: false };
    return { stage: 'connected', doNotCall: false };
  }

  private static async postIntegrationWebhook(url: string | undefined, payload: Record<string, unknown>) {
    if (!url) {
      return;
    }

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error('Integration webhook dispatch failed:', error);
    }
  }

  private static async syncOutboundLeadOutcome(
    callSid: string,
    workspaceId: string,
    callLog: any,
    summary: string,
    sentimentScore: number
  ) {
    try {
      if (!callLog?.campaign_id || !callLog?.lead_id) {
        return;
      }

      const outcome = this.detectLeadOutcome(String(callLog.transcript || ''), summary);
      const now = new Date().toISOString();

      const { data: lead } = await supabase
        .from('outbound_campaign_leads')
        .update({
          stage: outcome.stage,
          do_not_call: outcome.doNotCall,
          last_call_status: String(callLog.status || 'completed'),
          updated_at: now,
        })
        .eq('workspace_id', workspaceId)
        .eq('id', callLog.lead_id)
        .select('*')
        .maybeSingle();

      const { data: campaign } = await supabase
        .from('outbound_voice_campaigns')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('id', callLog.campaign_id)
        .maybeSingle();

      if (!campaign) {
        return;
      }

      const metadata = (campaign.metadata || {}) as Record<string, any>;
      const webhooks = (metadata.integration_webhooks || {}) as Record<string, string>;

      const payload = {
        event: 'outbound_call_completed',
        workspace_id: workspaceId,
        campaign_id: campaign.id,
        lead_id: callLog.lead_id,
        call_sid: callSid,
        status: callLog.status || 'completed',
        outcome_stage: outcome.stage,
        do_not_call: outcome.doNotCall,
        sentiment_score: Math.max(-1, Math.min(1, Number(sentimentScore || 0))),
        summary,
        transcript: callLog.transcript || '',
        lead,
        campaign_name: campaign.name,
        created_at: now,
      };

      if (campaign.crm_sync_enabled) {
        await this.postIntegrationWebhook(webhooks.crm, { ...payload, target: 'crm' });
      }

      if (campaign.form_capture_enabled) {
        await this.postIntegrationWebhook(webhooks.form, { ...payload, target: 'form' });
      }

      if (campaign.booking_enabled && outcome.stage === 'booked') {
        await this.postIntegrationWebhook(webhooks.calendar, { ...payload, target: 'calendar' });
      }

      // E-6: Send post-call confirmation message when call outcome is 'booked'
      if (outcome.stage === 'booked' && lead) {
        await this.sendPostCallConfirmation(workspaceId, lead, campaign, summary).catch(err =>
          console.error('[VoiceAdapter] post-call confirmation failed:', err.message)
        );
      }
    } catch (error) {
      console.error('Error syncing outbound lead outcome:', error);
    }
  }

  /**
   * E-6: Send a booking confirmation message to the lead via WhatsApp or SMS
   * using the workspace's configured messaging channel adapter.
   */
  private static async sendPostCallConfirmation(
    workspaceId: string,
    lead: Record<string, any>,
    campaign: Record<string, any>,
    summary: string
  ): Promise<void> {
    const phone: string = String(lead.phone || lead.phone_number || '');
    if (!phone) return;

    const agentName: string = String(campaign.name || 'our team');
    const confirmationText =
      `Hi ${lead.first_name || 'there'}! Your appointment has been confirmed with ${agentName}. ` +
      `We'll send you a reminder before your booking. Reply STOP to opt out.`;

    // Try WhatsApp Twilio first, fall back to SMS
    const { ChannelKeyManager } = await import('../services/channelKeyManager.js');
    const { TwilioWhatsAppAdapter, TwilioSMSAdapter } = await import('./messagingAdapters.js');

    // Attempt WhatsApp
    const waConfig = await ChannelKeyManager.getChannelConfig(workspaceId, 'whatsapp_twilio');
    if (waConfig?.credentials) {
      const creds: any = waConfig.credentials;
      const adapter = new TwilioWhatsAppAdapter({
        accountSid:  creds.account_sid || creds.accountSid,
        authToken:   creds.auth_token  || creds.authToken,
        phoneNumber: creds.phone_number || creds.phoneNumber,
      });
      const result = await adapter.sendMessage({ to: phone, body: confirmationText });
      if (result.success) {
        console.log(`[VoiceAdapter] WhatsApp confirmation sent to ${phone}`);
        return;
      }
    }

    // Fall back to SMS
    const smsConfig = await ChannelKeyManager.getChannelConfig(workspaceId, 'twilio_sms');
    if (smsConfig?.credentials) {
      const creds: any = smsConfig.credentials;
      const adapter = new TwilioSMSAdapter({
        accountSid:  creds.account_sid || creds.accountSid,
        authToken:   creds.auth_token  || creds.authToken,
        phoneNumber: creds.phone_number || creds.phoneNumber,
      });
      const result = await adapter.sendMessage(phone, confirmationText);
      if (result.success) {
        console.log(`[VoiceAdapter] SMS confirmation sent to ${phone}`);
      }
    }
  }

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  private static escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
