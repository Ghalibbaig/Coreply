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
      const twimlUrl = `${process.env.BASE_URL}/api/voice/twiml/${config.workspaceId}`;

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

  // ============================================================================
  // GENERATE TWIML FOR AI CONVERSATION
  // ============================================================================

  static async generateTwiML(workspaceId: string, callSid: string): Promise<string> {
    try {
      // Get voice settings
      const voiceSettings = await ChannelKeyManager.getVoiceSettings(workspaceId);
      const greeting = voiceSettings?.greeting_message || 
        'Hello! Thanks for calling. How can I help you today?';

      // TwiML response with AI-powered speech recognition
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${greeting}</Say>
  <Gather
    input="speech"
    action="${process.env.BASE_URL}/api/voice/respond/${workspaceId}/${callSid}"
    method="POST"
    speechTimeout="3"
    speechModel="phone_call"
    enhanced="true"
    language="en-US"
  >
    <Say voice="Polly.Joanna">Please speak after the tone.</Say>
  </Gather>
  <Say voice="Polly.Joanna">I didn't hear anything. Goodbye!</Say>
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
    confidence: number
  ): Promise<string> {
    try {
      // Get or create conversation for this call
      const { data: callLog } = await supabase
        .from('voice_call_logs')
        .select('*')
        .eq('call_sid', callSid)
        .single();

      if (!callLog) {
        throw new Error('Call log not found');
      }

      // Get conversation history
      let conversationId = callLog.conversation_id;
      
      if (!conversationId) {
        // Create new conversation
        const { data: conversation } = await supabase
          .from('conversations')
          .insert({
            workspace_id: workspaceId,
            contact_id: callLog.from_number,
            channel: 'voice',
            status: 'active',
            created_at: new Date().toISOString()
          })
          .select()
          .single();

        conversationId = conversation?.id;

        // Link conversation to call log
        await supabase
          .from('voice_call_logs')
          .update({ conversation_id: conversationId })
          .eq('call_sid', callSid);
      }

      // Save user's speech as message
      await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          role: 'user',
          content: speechResult,
          channel: 'voice',
          external_id: callSid,
          created_at: new Date().toISOString()
        });

      // Get message history
      const { data: messageHistory } = await supabase
        .from('messages')
        .select('role, content')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(10);

      const messages = messageHistory?.map((msg: any) => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content
      })) || [];

      // Get AI configuration
      const voiceSettings = await ChannelKeyManager.getVoiceSettings(workspaceId);
      const systemPrompt = voiceSettings?.system_prompt ||
        'You are a helpful phone assistant. Keep responses brief and conversational since this is a voice call. Avoid long explanations.';

      // Generate AI response
      const aiResponse = await UniversalLLMAdapter.chat(
        workspaceId,
        messages,
        systemPrompt
      );

      // Save AI response
      await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          role: 'assistant',
          content: aiResponse.content,
          channel: 'voice',
          model: aiResponse.model,
          provider: aiResponse.provider,
          created_at: new Date().toISOString()
        });

      // Update call transcript
      const currentTranscript = callLog.transcript || '';
      const updatedTranscript = currentTranscript + 
        `\nUser: ${speechResult}\nAI: ${aiResponse.content}`;

      await supabase
        .from('voice_call_logs')
        .update({ transcript: updatedTranscript })
        .eq('call_sid', callSid);

      // Generate TwiML response
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${this.escapeXml(aiResponse.content)}</Say>
  <Gather
    input="speech"
    action="${process.env.BASE_URL}/api/voice/respond/${workspaceId}/${callSid}"
    method="POST"
    speechTimeout="3"
    speechModel="phone_call"
    enhanced="true"
    language="en-US"
  >
    <Say voice="Polly.Joanna">Is there anything else I can help you with?</Say>
  </Gather>
  <Say voice="Polly.Joanna">Thank you for calling. Goodbye!</Say>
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
    } catch (error) {
      console.error('Error generating call summary:', error);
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
