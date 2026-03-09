import express, { Request, Response, Router } from 'express';
import { VoiceCallingAdapter } from '../adapters/voiceAdapter.js';
import { ChannelKeyManager, type VoiceProvider } from '../services/channelKeyManager.js';
import { verifyAuth } from '../middleware/auth.js';

const router: Router = express.Router();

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

    if (!voice_provider || !credentials) {
      return res.status(400).json({
        error: 'Missing required fields: voice_provider, credentials'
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
      error: 'Failed to save voice configuration',
      details: error instanceof Error ? error.message : 'Unknown error'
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
    res.status(500).json({
      error: 'Failed to get voice configuration'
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
      error: 'Failed to initiate call',
      details: error instanceof Error ? error.message : 'Unknown error'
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
 * POST /api/voice/twiml/:workspace_id
 * Generate TwiML for call greeting and voice interaction
 * Called by Twilio during call setup
 */
router.post('/twiml/:workspace_id', async (req: Request, res: Response) => {
  try {
    const { workspace_id } = req.params as { workspace_id: string };
    const callSid = req.body.CallSid;

    const twiml = await VoiceCallingAdapter.generateTwiML(workspace_id as string, callSid);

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
router.post('/respond/:workspace_id/:call_sid', async (req: Request, res: Response) => {
  try {
    const { workspace_id, call_sid } = req.params as { workspace_id: string; call_sid: string };
    const speechResult = req.body.SpeechResult;
    const confidence = parseFloat(req.body.Confidence) || 0;

    const twiml = await VoiceCallingAdapter.processVoiceInput(
      workspace_id as string,
      call_sid as string,
      speechResult,
      confidence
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
router.post('/status/:workspace_id', async (req: Request, res: Response) => {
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
router.post('/recording/:workspace_id', async (req: Request, res: Response) => {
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
