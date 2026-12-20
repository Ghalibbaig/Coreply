import { Router, Request, Response } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { logUsage, logAudit, getUsageStats } from '../services/usageTracking.js';
import { 
  verifyAuth, 
  extractWorkspaceAndAgent, 
  verifyWorkspaceAccess, 
  verifyAgentOwnership 
} from '../middleware/auth.js';
import { geminiLimiter, checkPlanLimits, checkUsageQuota } from '../middleware/rateLimiter.js';
import { UniversalLLMAdapter, chatWithRetry, isOverloadError } from '../adapters/llmAdapter.js';
import { LLMKeyManager } from '../services/llmKeyManager.js';
import { AgentService } from '../services/AgentService.js';
import { buildAgentSystemPrompt, buildKnowledgeQuery, widgetInstructions } from '../services/agentPrompt.js';

const router = Router();

// Type definitions
interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

async function generateVoiceAudioBase64(
  workspaceId: string,
  voiceName: string,
  text: string
): Promise<string | null> {
  const llmConfig = await LLMKeyManager.getAPIKey(workspaceId, 'google');
  if (!llmConfig) {
    return null;
  }

  const ttsRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${llmConfig.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
        },
      }),
    }
  );

  if (!ttsRes.ok) {
    return null;
  }

  const ttsData: any = await ttsRes.json();
  return ttsData?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
}


/**
 * POST /api/gemini/session
 * ✅ Workspace aware
 * ✅ Agent aware
 * ✅ Authenticated
 * ✅ Usage logged
 * ✅ Rate limited
 * ✅ Plan gated
 * 
 * Create a live session for voice/realtime chat
 */
router.post(
  '/session',
  geminiLimiter,
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  checkPlanLimits,
  checkUsageQuota,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { modelName, config = {} } = req.body;

      // Create session record in DB
      const { data: session, error: sessionError } = await supabase
        .from('gemini_sessions')
        .insert([
          {
            workspace_id: req.workspace_id,
            agent_id: req.agent_id,
            user_id: req.user?.id,
            model: modelName,
            config: config,
            status: 'active',
            created_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (sessionError || !session) {
        await logUsage({
          workspace_id: req.workspace_id || 'unknown',
          user_id: req.user?.id || 'unknown',
          agent_id: req.agent_id || 'unknown',
          action: 'gemini_session',
          status: 'failed',
        });
        return res.status(500).json({ error: 'Failed to create session' });
      }

      // Log successful session creation
      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'gemini_session',
        status: 'success',
      });

      await logAudit({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        action: 'CREATE_GEMINI_SESSION',
        resource_type: 'gemini_session',
        resource_id: session.id,
        ip_address: req.ip,
      });

      res.json({
        success: true,
        session_id: session.id,
        model: modelName,
        config,
        created_at: session.created_at,
        quota_remaining: res.locals.quotaRemaining,
      });
    } catch (error: any) {
      console.error('Gemini session error:', error);

      await logUsage({
        workspace_id: req.workspace_id || 'unknown',
        user_id: req.user?.id || 'unknown',
        agent_id: req.agent_id || 'unknown',
        action: 'gemini_session',
        status: 'failed',
      });

      res.status(500).json({
        error: 'Failed to create session',
        details: error.message,
      });
    }
  }
);

/**
 * POST /api/gemini/chat
 * ✅ Workspace aware
 * ✅ Agent aware
 * ✅ Authenticated
 * ✅ Usage logged
 * ✅ Rate limited
 * ✅ Plan gated
 * 
 * Send a text message using user's configured LLM (via UniversalLLMAdapter)
 */
router.post(
  '/chat',
  geminiLimiter,
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  checkPlanLimits,
  checkUsageQuota,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      const { message, conversationHistory = [], session_id, sandbox, tools, userData } = req.body;

      if (!message || message.trim().length === 0) {
        return res.status(400).json({ error: 'Message cannot be empty' });
      }

      // Sandbox mode: return synthetic response without calling the LLM
      if (sandbox === true) {
        return res.json({
          success: true,
          response: `[SANDBOX] Echo: ${message}`,
          provider: 'sandbox',
          model: 'mock',
          tokens_used: 0,
        });
      }

      // Get agent config — uses in-memory TTL cache (AgentService)
      const agent = await AgentService.getConfig(req.agent_id!);
      if (!agent) {
        return res.status(404).json({ error: 'Agent not found' });
      }

      const agentConfig = agent.config || {};
      const baseSystemPrompt = buildAgentSystemPrompt(agentConfig, {
        query: buildKnowledgeQuery(message, conversationHistory),
      });
      const identityParts: string[] = [];
      if (typeof userData?.name === 'string' && userData.name.trim()) identityParts.push(`name="${userData.name.trim()}"`);
      if (typeof userData?.email === 'string' && userData.email.trim()) identityParts.push(`email="${userData.email.trim()}"`);
      if (typeof userData?.phone === 'string' && userData.phone.trim()) identityParts.push(`phone="${userData.phone.trim()}"`);
      if (typeof userData?.address === 'string' && userData.address.trim()) identityParts.push(`address="${userData.address.trim()}"`);
      const identityInstruction = identityParts.length > 0
        ? `\n\nUSER IDENTITY (from pre-chat form): ${identityParts.join(', ')}. Use these details when relevant.`
        : '';
      // When tools are provided, instruct the LLM to actually call them instead of
      // just describing the action in text.
      const toolInstruction = (tools && tools.length > 0)
        ? '\n\nTOOL CALLING RULES: You have access to functions. For booking, first collect name/date/time/location and get explicit user confirmation (e.g. "yes confirm" / "book it") before calling book_appointment. Do NOT claim booking success unless the tool result is SUCCESS.'
        : '';
      const systemPrompt = baseSystemPrompt + identityInstruction + widgetInstructions(tools, toolInstruction);

      // Call user's configured LLM with retry (handles transient 429 / 5xx)
      const aiResponse = await chatWithRetry(
        req.workspace_id!,
        [
          ...conversationHistory.map((msg: ChatMessage) => ({
            role: msg.role,
            content: msg.content
          })),
          { role: 'user', content: message }
        ] as ChatMessage[],
        systemPrompt,
        tools || []
      );

      // If the LLM returned tool calls, send them back immediately for the frontend to execute
      if (aiResponse.toolCalls && aiResponse.toolCalls.length > 0) {
        return res.json({
          success: true,
          response: aiResponse.content || '',
          tool_calls: aiResponse.toolCalls,
          provider: aiResponse.provider,
          model: aiResponse.model,
          tokens_used: aiResponse.usage?.totalTokens,
        });
      }

      const responseText = aiResponse.content;

      // Save chat pair to gemini_messages (current schema)
      if (session_id) {
        const { error: msgError } = await supabase
          .from('gemini_messages')
          .insert([
            {
              session_id,
              user_message: message,
              assistant_message: responseText,
              tokens_used: aiResponse.usage?.totalTokens,
              created_at: new Date().toISOString(),
            },
          ]);

        if (msgError) {
          console.error('Failed to save gemini message pair:', msgError);
        }
      }

      // Log usage — cost_credits derived from actual token count (1 credit per 1 000 tokens)
      const tokensUsed = aiResponse.usage?.totalTokens;
      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'gemini_chat',
        status: 'success',
        cost_credits: tokensUsed ? Math.ceil(tokensUsed / 1000) : 1,
        metadata: {
          session_id,
          provider: aiResponse.provider,
          model: aiResponse.model,
          message_length: message.length,
          response_length: responseText.length,
          tokens_used: tokensUsed,
        },
      });

      res.json({
        success: true,
        response: responseText,
        tool_calls: [],
        provider: aiResponse.provider,
        model: aiResponse.model,
        tokens_used: aiResponse.usage?.totalTokens,
      });
    } catch (error: any) {
      console.error('LLM chat error:', error);
      // Fire-and-forget — do not await; a logUsage failure must never block the 500 response
      logUsage({
        workspace_id: req.workspace_id || 'unknown',
        user_id: req.user?.id || 'unknown',
        agent_id: req.agent_id || 'unknown',
        action: 'gemini_chat',
        status: 'failed',
      }).catch(() => {});

      const providerMessage = String(error?.message || '').toLowerCase();
      const providerSuspended = providerMessage.includes('consumer_suspended') || providerMessage.includes('consumer suspended');
      const modelUnavailable = providerMessage.includes('model') && (
        providerMessage.includes('not found') ||
        providerMessage.includes('no longer available')
      );

      const providerBusy = !providerSuspended && !modelUnavailable && isOverloadError(error);

      res.status(providerSuspended || modelUnavailable || providerBusy ? 503 : 500).json({
        error: providerSuspended
          ? 'AI provider is unavailable. Update the configured Gemini API key.'
          : modelUnavailable
            ? 'The configured AI model is no longer available. Choose a supported model.'
            : providerBusy
              ? 'AI provider is over capacity. Please try again in a moment.'
              : 'Failed to process message',
        code: providerSuspended
          ? 'AI_PROVIDER_SUSPENDED'
          : modelUnavailable
            ? 'AI_MODEL_UNAVAILABLE'
            : providerBusy
              ? 'AI_PROVIDER_BUSY'
              : 'AI_REQUEST_FAILED',
      });
    }
  }
);

/**
 * POST /api/gemini/voice-turn
 * Backend-mediated voice turn:
 * 1) generate assistant text via workspace-configured LLM
 * 2) optionally synthesize audio server-side via Gemini TTS
 */
router.post(
  '/voice-turn',
  geminiLimiter,
  verifyAuth,
  extractWorkspaceAndAgent,
  verifyWorkspaceAccess,
  verifyAgentOwnership,
  checkPlanLimits,
  checkUsageQuota,
  async (req: Request, res: Response) => {
    try {
      const { message, conversationHistory = [], voiceName = 'Kore' } = req.body;

      if (!message || message.trim().length === 0) {
        return res.status(400).json({ error: 'Message cannot be empty' });
      }

      const agent = await AgentService.getConfig(req.agent_id!);
      if (!agent) {
        return res.status(404).json({ error: 'Agent not found' });
      }

      const systemPrompt = buildAgentSystemPrompt(agent.config, {
        query: buildKnowledgeQuery(message, conversationHistory),
      });

      const aiResponse = await chatWithRetry(
        req.workspace_id!,
        [
          ...conversationHistory.map((msg: ChatMessage) => ({
            role: msg.role,
            content: msg.content,
          })),
          { role: 'user', content: message },
        ] as ChatMessage[],
        systemPrompt
      );

      const responseText = aiResponse.content || '';
      const audioData = await generateVoiceAudioBase64(req.workspace_id!, voiceName, responseText).catch(() => null);

      await logUsage({
        workspace_id: req.workspace_id!,
        user_id: req.user!.id,
        agent_id: req.agent_id!,
        action: 'gemini_chat',
        status: 'success',
        cost_credits: aiResponse.usage?.totalTokens ? Math.ceil(aiResponse.usage.totalTokens / 1000) : 1,
        metadata: {
          mode: 'voice_turn',
          provider: aiResponse.provider,
          model: aiResponse.model,
          tokens_used: aiResponse.usage?.totalTokens,
          voice_name: voiceName,
          has_audio: Boolean(audioData),
        },
      });

      return res.json({
        success: true,
        response: responseText,
        audioData,
        provider: aiResponse.provider,
        model: aiResponse.model,
        tokens_used: aiResponse.usage?.totalTokens,
      });
    } catch (error: any) {
      console.error('voice-turn error:', error);

      logUsage({
        workspace_id: req.workspace_id || 'unknown',
        user_id: req.user?.id || 'unknown',
        agent_id: req.agent_id || 'unknown',
        action: 'gemini_chat',
        status: 'failed',
      }).catch(() => {});

      return res.status(500).json({ error: 'Failed to process voice turn', details: error.message });
    }
  }
);

/**
 * GET /api/gemini/status
 * Check LLM configuration status and workspace usage
 */
router.get(
  '/status',
  verifyAuth,
  extractWorkspaceAndAgent,
  async (req: Request, res: Response) => {
    try {
      const supabase = getSupabase();
      // Check if workspace has LLM config
      const { data: llmConfig } = await supabase
        .from('workspace_llm_configs')
        .select('*')
        .eq('workspace_id', req.workspace_id)
        .eq('is_active', true)
        .limit(1)
        .single();

      const stats = await getUsageStats(req.workspace_id || 'unknown', 'month');

      res.json({
        configured: !!llmConfig,
        provider: llmConfig?.provider || null,
        workspace_id: req.workspace_id,
        usage_stats: stats,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Status check error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * GET /api/gemini/usage
 * Get LLM usage statistics
 */
router.get(
  '/usage',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      if (!req.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }

      const period = (req.query.period as 'day' | 'month' | 'year') || 'month';
      const stats = await getUsageStats(req.workspace_id, period);

      res.json({
        workspace_id: req.workspace_id,
        period,
        ...stats,
      });
    } catch (error: any) {
      console.error('Usage retrieval error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/gemini/ai/enhance-prompt
 * Server-side prompt enhancement — replaces direct frontend GoogleGenAI call
 * Requires auth; uses workspace's configured LLM provider
 */
router.post(
  '/ai/enhance-prompt',
  geminiLimiter,
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { systemPrompt } = req.body;
      if (!systemPrompt || !systemPrompt.trim()) {
        return res.status(400).json({ error: 'systemPrompt is required' });
      }

      const aiResponse = await chatWithRetry(
        req.workspace_id!,
        [
          {
            role: 'user',
            content: `Rewrite the following system prompt for an AI assistant to be more professional, detailed, and robust. Maintain the core intent but improve clarity and persona instructions:\n\n"${systemPrompt}"`
          }
        ],
        'You are an expert AI prompt engineer.'
      );

      res.json({ success: true, enhancedPrompt: aiResponse.content.trim() });
    } catch (error: any) {
      console.error('enhance-prompt error:', error);
      res.status(500).json({ error: 'Failed to enhance prompt', details: error.message });
    }
  }
);

/**
 * POST /api/gemini/ai/preview-voice
 * Server-side TTS preview using Gemini — replaces direct frontend GoogleGenAI call
 * Requires workspace Gemini API key; returns base64 audio PCM data
 */
router.post(
  '/ai/preview-voice',
  geminiLimiter,
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { voiceName, text } = req.body;
      if (!voiceName) return res.status(400).json({ error: 'voiceName is required' });

      const previewText = text || `Hello! I am ${voiceName}, your AI assistant. I am ready to help your customers.`;

      const base64Audio = await generateVoiceAudioBase64(req.workspace_id!, voiceName, previewText);
      if (!base64Audio) {
        return res.status(400).json({ error: 'No Google API key configured or TTS API returned no audio.' });
      }

      res.json({ success: true, audioData: base64Audio });
    } catch (error: any) {
      console.error('preview-voice error:', error);
      res.status(500).json({ error: 'Failed to generate voice preview', details: error.message });
    }
  }
);

export default router;
