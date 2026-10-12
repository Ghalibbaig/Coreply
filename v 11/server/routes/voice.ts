import express, { Request, Response, Router, NextFunction } from 'express';
import twilio from 'twilio';
import { VoiceCallingAdapter } from '../adapters/voiceAdapter.js';
import { ChannelKeyManager, type VoiceProvider } from '../services/channelKeyManager.js';
import { verifyAuth } from '../middleware/auth.js';
import { getSupabase } from '../lib/supabase.js';
import { LLMKeyManager } from '../services/llmKeyManager.js';

const router: Router = express.Router();

/**
 * Validate the X-Twilio-Signature header on incoming voice webhook callbacks.
 * Prevents spoofed requests from triggering TwiML generation or call state changes.
 * Set SKIP_TWILIO_VERIFY=true in local dev when tunneling without a valid authToken.
 */
async function verifyTwilioVoiceSignature(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (process.env.SKIP_TWILIO_VERIFY === 'true') {
    return next();
  }
  try {
    const { workspace_id } = req.params;
    const signature = req.headers['x-twilio-signature'] as string | undefined;

    if (!signature) {
      console.warn(`[voice] Missing X-Twilio-Signature for workspace ${workspace_id}`);
      res.status(403).type('application/xml').send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Forbidden</Say></Response>'
      );
      return;
    }

    const settings = await ChannelKeyManager.getVoiceSettings(String(workspace_id));
    const authToken = (settings?.credentials as any)?.authToken;

    if (!authToken) {
      // No Twilio configured — let the route handler return an appropriate error
      return next();
    }

    const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
    const url = `${baseUrl}${req.originalUrl}`;
    const isValid = twilio.validateRequest(authToken, signature, url, req.body as Record<string, string>);

    if (!isValid) {
      console.warn(`[voice] Invalid Twilio signature for workspace ${workspace_id} url=${url}`);
      res.status(403).type('application/xml').send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Forbidden</Say></Response>'
      );
      return;
    }

    next();
  } catch (error) {
    console.error('[voice] Signature verification error:', error);
    // Fail closed on unexpected errors
    res.status(403).type('application/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Internal Error</Say></Response>'
    );
  }
}

async function findWorkspaceCallBySid(workspaceId: string, callSid: string) {
  const supabase = getSupabase();

  const bySid = await supabase
    .from('voice_call_logs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('call_sid', callSid)
    .maybeSingle();

  if (bySid.data) {
    return { data: bySid.data, error: null };
  }

  const byCallId = await supabase
    .from('voice_call_logs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('call_id', callSid)
    .maybeSingle();

  return { data: byCallId.data, error: bySid.error || byCallId.error };
}

// ============================================================================
// VOICE CALLING API ENDPOINTS
// ============================================================================

/**
 * POST /api/voice/config
 * Save or update voice calling configuration
 */
router.post('/config', verifyAuth, async (req: Request, res: Response) => {
  try {
    const {
      voice_provider,
      credentials,
      voice_settings,
      greeting_message,
      system_prompt
    } = req.body;

    if (!voice_provider || (!credentials && !voice_settings && !greeting_message && !system_prompt)) {
      return res.status(400).json({
        error: 'Missing required fields: voice_provider and configuration payload'
      });
    }

    const result = await ChannelKeyManager.saveVoiceSettings(
      req.workspace_id!,
      voice_provider as VoiceProvider,
      credentials,
      voice_settings,
      greeting_message,
      system_prompt
    );

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      success: true,
      message: 'Voice settings configured successfully'
    });
  } catch (error) {
    console.error('Error saving voice config:', error);
    res.status(500).json({
      error: 'Failed to save voice configuration'
    });
  }
});

/**
 * GET /api/voice/config
 * Get voice configuration for workspace
 */
router.get('/config', verifyAuth, async (req: Request, res: Response) => {
  try {
    const settings = await ChannelKeyManager.getVoiceSettings(req.workspace_id!);

    if (!settings) {
      return res.json({
        configured: false,
        message: 'Voice calling not configured for this workspace'
      });
    }

    // Don't expose credentials
    const { credentials, voice_credentials_encrypted, ...safe } = settings as any;

    res.json({
      configured: true,
      settings: safe
    });
  } catch (error) {
    console.error('Error getting voice config:', error);
    res.json({
      configured: false,
      message: 'Voice calling is unavailable right now. The dashboard will continue without a saved configuration.',
    });
  }
});

/**
 * POST /api/voice/validate
 * Validate voice provider credentials before saving
 */
router.post('/validate', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { voice_provider, credentials } = req.body;

    if (!voice_provider || !credentials) {
      return res.status(400).json({
        valid: false,
        error: 'Missing required fields: voice_provider, credentials'
      });
    }

    if (voice_provider !== 'twilio') {
      return res.json({
        valid: false,
        error: `${voice_provider} validation is not available yet`
      });
    }

    const validation = await ChannelKeyManager.validateChannelCredentials(
      'twilio_voice',
      credentials as any
    );

    return res.json({
      valid: validation.valid,
      error: validation.error
    });
  } catch (error) {
    console.error('Error validating voice credentials:', error);
    return res.status(500).json({
      valid: false,
      error: 'Failed to validate voice credentials'
    });
  }
});

/**
 * POST /api/voice/call
 * Initiate an outbound AI voice call
 */
router.post('/call', verifyAuth, async (req: Request, res: Response) => {
  try {
    const {
      to,
      from,
      greeting,
      systemPrompt,
      agentId,
      maxDuration,
      enableRecording,
      enableTranscription
    } = req.body;

    if (!to) {
      return res.status(400).json({ error: 'Missing required field: to (phone number)' });
    }

    const result = await VoiceCallingAdapter.makeCall({
      workspaceId: req.workspace_id!,
      to,
      from,
      greeting,
      systemPrompt,
      agentId,
      maxDuration,
      enableRecording,
      enableTranscription
    });

    if (!result.success) {
      return res.status(400).json({
        error: result.error,
        provider: result.provider
      });
    }

    res.json(result);
  } catch (error) {
    console.error('Error initiating call:', error);
    res.status(500).json({
      error: 'Failed to initiate call'
    });
  }
});

/**
 * GET /api/voice/providers
 * List available voice providers
 */
router.get('/providers', verifyAuth, (req: Request, res: Response) => {
  res.json({
    providers: [
      {
        id: 'twilio',
        name: 'Twilio Voice',
        description: 'Make and receive voice calls with AI',
        setup_guide: 'https://www.twilio.com/docs/voice/quickstart',
        required_credentials: [
          'account_sid',
          'auth_token',
          'twiml_app_sid',
          'phone_numbers (array)'
        ],
        cost: '$0.013-0.09 per minute (user pays Twilio)',
        status: 'available'
      },
      {
        id: 'bland_ai',
        name: 'Bland AI',
        description: 'AI voice agents for outbound calling',
        setup_guide: 'https://docs.bland.ai',
        required_credentials: ['api_key', 'phone_number', 'voice_id (optional)'],
        cost: '$0.45-0.75 per minute (user pays Bland)',
        status: 'coming_soon'
      },
      {
        id: 'vapi',
        name: 'Vapi',
        description: 'Voice AI platform with advanced features',
        setup_guide: 'https://docs.vapi.ai',
        required_credentials: ['api_key', 'assistant_id', 'phone_number'],
        cost: '$0.02-0.10 per minute (user pays Vapi)',
        status: 'coming_soon'
      },
      {
        id: 'retell_ai',
        name: 'Retell AI',
        description: 'Ultra-low latency voice AI',
        setup_guide: 'https://docs.retellai.com',
        required_credentials: ['api_key', 'agent_id', 'phone_number'],
        cost: '$0.30-0.50 per minute (user pays Retell)',
        status: 'coming_soon'
      }
    ]
  });
});

/**
 * GET /api/voice/diagnostics
 * Runtime diagnostics for calls infrastructure and voice reliability.
 */
router.get('/diagnostics', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id!;
  const checks: Array<{ id: string; label: string; status: 'healthy' | 'warning' | 'error'; message: string }> = [];

  try {
    const settings = await ChannelKeyManager.getVoiceSettings(workspaceId);
    const provider = settings?.voice_provider || null;
    const providerConfigured = Boolean(settings?.is_active);

    checks.push({
      id: 'provider-config',
      label: 'Voice Provider Configuration',
      status: providerConfigured ? 'healthy' : 'warning',
      message: providerConfigured
        ? `${provider} is configured for this workspace.`
        : 'No active voice provider is configured.',
    });

    const llmConfig = await LLMKeyManager.getAPIKey(workspaceId, 'google');
    checks.push({
      id: 'gemini-config',
      label: 'Gemini API Configuration',
      status: llmConfig ? 'healthy' : 'warning',
      message: llmConfig
        ? 'Gemini credentials are configured.'
        : 'Gemini credentials are missing. Voice AI responses may fail.',
    });

    const healthUrl = process.env.VOICE_SERVER_HEALTH_URL || 'http://localhost:3002/';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);

    let voiceServerStatus: 'healthy' | 'warning' | 'error' = 'error';
    let voiceServerMessage = 'Voice server is unreachable.';

    try {
      const healthResponse = await fetch(healthUrl, { signal: controller.signal });
      if (healthResponse.ok) {
        const payload = await healthResponse.json().catch(() => ({}));
        const activeSessions = Number((payload as any)?.activeSessions ?? 0);
        voiceServerStatus = 'healthy';
        voiceServerMessage = `Voice server reachable. Active sessions: ${activeSessions}.`;
      } else {
        voiceServerStatus = 'warning';
        voiceServerMessage = `Voice server responded with HTTP ${healthResponse.status}.`;
      }
    } catch (error) {
      voiceServerStatus = 'error';
      voiceServerMessage = 'Voice server health check timed out or failed.';
    } finally {
      clearTimeout(timeout);
    }

    checks.push({
      id: 'voice-server',
      label: 'Realtime Voice Server',
      status: voiceServerStatus,
      message: voiceServerMessage,
    });

    checks.push({
      id: 'websocket-path',
      label: 'WebSocket Route',
      status: 'healthy',
      message: 'Expected websocket route is /ws/voice via reverse proxy.',
    });

    return res.json({
      success: true,
      checks,
      provider,
      configured: providerConfigured,
      checked_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error loading voice diagnostics:', error);
    return res.json({
      success: false,
      checks: [
        {
          id: 'voice-runtime',
          label: 'Voice Runtime',
          status: 'error',
          message: 'Voice diagnostics are temporarily unavailable. The dashboard will continue without runtime checks.',
        },
      ],
      provider: null,
      configured: false,
      checked_at: new Date().toISOString(),
    });
  }
});

/**
 * GET /api/voice/calls
 * Get recent call logs for the workspace (MVP history panel)
 */
router.get('/calls', verifyAuth, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const limitRaw = req.query.limit;
    const parsedLimit = typeof limitRaw === 'string' ? Number(limitRaw) : Number(limitRaw || 20);
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 20;

    const { data, error } = await supabase
      .from('voice_call_logs')
      .select('*')
      .eq('workspace_id', req.workspace_id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.warn('[voice] Falling back to empty call history:', error.message);
      return res.json({ success: true, calls: [] });
    }

    const calls = (data || []).map((row: any) => ({
      id: row.id,
      provider: row.provider || null,
      agent_id: row.agent_id || null,
      call_sid: row.call_sid || row.call_id || null,
      from_number: row.from_number || null,
      to_number: row.to_number || null,
      direction: row.direction || null,
      status: row.status || null,
      duration_seconds: row.duration_seconds || 0,
      transcript: row.transcript || null,
      call_summary: row.call_summary || null,
      sentiment_score: typeof row.sentiment_score === 'number' ? row.sentiment_score : null,
      recording_url: row.recording_url || null,
      created_at: row.created_at || null,
      ended_at: row.ended_at || null,
    }));

    return res.json({ success: true, calls });
  } catch (error) {
    console.error('Error loading voice call history:', error);
    return res.json({ success: true, calls: [] });
  }
});

/**
 * GET /api/voice/calls/:call_sid
 * Get a single call log with full details
 */
router.get('/calls/:call_sid', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { call_sid } = req.params as { call_sid: string };
    const lookup = await findWorkspaceCallBySid(req.workspace_id!, call_sid);

    if (!lookup.data) {
      return res.status(404).json({ error: 'Call not found' });
    }

    const row: any = lookup.data;
    return res.json({
      success: true,
      call: {
        id: row.id,
        provider: row.provider || null,
        agent_id: row.agent_id || null,
        call_sid: row.call_sid || row.call_id || null,
        from_number: row.from_number || null,
        to_number: row.to_number || null,
        direction: row.direction || null,
        status: row.status || null,
        duration_seconds: row.duration_seconds || 0,
        transcript: row.transcript || null,
        call_summary: row.call_summary || null,
        sentiment_score: typeof row.sentiment_score === 'number' ? row.sentiment_score : null,
        recording_url: row.recording_url || null,
        created_at: row.created_at || null,
        ended_at: row.ended_at || null,
      }
    });
  } catch (error) {
    console.error('Error loading call detail:', error);
    return res.status(500).json({ error: 'Failed to load call detail' });
  }
});

/**
 * POST /api/voice/calls/:call_sid/retry
 * Retry an outbound call using previous call numbers/agent
 */
router.post('/calls/:call_sid/retry', verifyAuth, async (req: Request, res: Response) => {
  try {
    const { call_sid } = req.params as { call_sid: string };
    const lookup = await findWorkspaceCallBySid(req.workspace_id!, call_sid);

    if (!lookup.data) {
      return res.status(404).json({ error: 'Call not found' });
    }

    const previousCall: any = lookup.data;
    if (!previousCall.to_number) {
      return res.status(400).json({ error: 'Previous call has no target number to retry' });
    }

    const {
      greeting,
      systemPrompt,
      maxDuration,
      enableRecording,
      enableTranscription,
      from,
      to
    } = req.body || {};

    const result = await VoiceCallingAdapter.makeCall({
      workspaceId: req.workspace_id!,
      to: String(to || previousCall.to_number),
      from: from || previousCall.from_number || undefined,
      greeting,
      systemPrompt,
      agentId: previousCall.agent_id || undefined,
      maxDuration: typeof maxDuration === 'number' ? maxDuration : 5,
      enableRecording: typeof enableRecording === 'boolean' ? enableRecording : true,
      enableTranscription: typeof enableTranscription === 'boolean' ? enableTranscription : true,
    });

    if (!result.success) {
      return res.status(400).json({
        error: result.error,
        provider: result.provider
      });
    }

    return res.json({
      success: true,
      previous_call_sid: previousCall.call_sid || previousCall.call_id || null,
      retried_call_sid: result.call_sid,
      provider: result.provider,
      estimated_cost: result.estimated_cost,
    });
  } catch (error) {
    console.error('Error retrying call:', error);
    return res.status(500).json({ error: 'Failed to retry call' });
  }
});

/**
 * POST /api/voice/twiml/:workspace_id
 * Generate TwiML for call greeting and voice interaction
 * Called by Twilio during call setup
 */
router.post('/twiml/:workspace_id', verifyTwilioVoiceSignature, async (req: Request, res: Response) => {
  try {
    const { workspace_id } = req.params as { workspace_id: string };
    const callSid = req.body.CallSid;
    const agentId = typeof req.query.agent_id === 'string' ? req.query.agent_id : undefined;

    const twiml = await VoiceCallingAdapter.generateTwiML(workspace_id as string, callSid, agentId);

    res.type('application/xml').send(twiml);
  } catch (error) {
    console.error('Error generating TwiML:', error);
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Sorry, there was an error. Please try again later.</Say>
  <Hangup/>
</Response>`);
  }
});

/**
 * POST /api/voice/respond/:workspace_id/:call_sid
 * Process speech input and generate AI response
 * Called by Twilio when user speaks
 */
router.post('/respond/:workspace_id/:call_sid', verifyTwilioVoiceSignature, async (req: Request, res: Response) => {
  try {
    const { workspace_id, call_sid } = req.params as { workspace_id: string; call_sid: string };
    const speechResult = req.body.SpeechResult;
    const confidence = parseFloat(req.body.Confidence) || 0;
    const agentId = typeof req.query.agent_id === 'string' ? req.query.agent_id : undefined;

    const twiml = await VoiceCallingAdapter.processVoiceInput(
      workspace_id as string,
      call_sid as string,
      speechResult,
      confidence,
      agentId
    );

    res.type('application/xml').send(twiml);
  } catch (error) {
    console.error('Error processing voice response:', error);
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Sorry, I didn't understand that. Let me try again.</Say>
</Response>`);
  }
});

/**
 * POST /api/voice/status/:workspace_id
 * Receive call status updates from Twilio
 */
router.post('/status/:workspace_id', verifyTwilioVoiceSignature, async (req: Request, res: Response) => {
  try {
    const { workspace_id } = req.params as { workspace_id: string };
    const callSid = req.body.CallSid;
    const callStatus = req.body.CallStatus;
    const callDuration = parseInt(req.body.CallDuration) || 0;

    await VoiceCallingAdapter.updateCallStatus(callSid, callStatus, callDuration);

    // If call ended, generate summary
    if (callStatus === 'completed') {
      await VoiceCallingAdapter.generateCallSummary(callSid, workspace_id as string);
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('Error updating call status:', error);
    res.status(500).send('Error');
  }
});

/**
 * POST /api/voice/recording/:workspace_id
 * Receive recording URL when call ends
 */
router.post('/recording/:workspace_id', verifyTwilioVoiceSignature, async (req: Request, res: Response) => {
  try {
    const { workspace_id } = req.params;
    const callSid = req.body.CallSid;
    const recordingUrl = req.body.RecordingUrl;

    await VoiceCallingAdapter.updateCallStatus(callSid, 'completed', 0, recordingUrl);

    res.status(200).send('OK');
  } catch (error) {
    console.error('Error processing recording:', error);
    res.status(500).send('Error');
  }
});

export default router;
