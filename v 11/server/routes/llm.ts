import { Router, Request, Response } from 'express';
import { LLMKeyManager, LLMProvider } from '../services/llmKeyManager.js';
import { verifyAuth } from '../middleware/auth.js';
import { logAudit } from '../services/usageTracking.js';

const router = Router();

/**
 * POST /api/llm/config
 * Save user's LLM API key (encrypted)
 */
router.post(
  '/config',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { provider, model_name, api_key } = req.body;
      
      if (!provider || !model_name || !api_key) {
        return res.status(400).json({ 
          error: 'Missing required fields: provider, model_name, api_key' 
        });
      }
      
      if (!req.user?.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }
      
      // Validate provider
      const validProviders: LLMProvider[] = ['openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter'];
      if (!validProviders.includes(provider as LLMProvider)) {
        return res.status(400).json({ 
          error: `Invalid provider. Must be one of: ${validProviders.join(', ')}` 
        });
      }
      
      // Validate API key with provider
      const validation = await LLMKeyManager.validateAPIKey(
        provider as LLMProvider,
        api_key
      );
      
      if (!validation.valid) {
        return res.status(400).json({ 
          error: `Invalid API key: ${validation.error}`,
          provider 
        });
      }
      
      // Save encrypted API key
      const result = await LLMKeyManager.saveAPIKey(
        req.user.workspace_id,
        provider as LLMProvider,
        model_name,
        api_key
      );
      
      if (!result.success) {
        return res.status(500).json({ 
          error: `Failed to save API key: ${result.error}` 
        });
      }
      
      // Audit log (security-critical operation)
      await logAudit({
        workspace_id: req.user.workspace_id,
        user_id: req.user.id,
        action: 'LLM_API_KEY_CONFIGURED',
        resource_type: 'llm_config',
        resource_id: provider,
        changes: { provider, model: model_name },
        ip_address: req.ip
      });
      
      res.json({
        success: true,
        message: 'LLM API key configured successfully',
        provider,
        model: validation.model || model_name
      });
      
    } catch (error: any) {
      console.error('LLM config error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * GET /api/llm/config
 * Get configured LLM providers (without exposing keys)
 */
router.get(
  '/config',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      if (!req.user?.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }
      
      const providers = await LLMKeyManager.listProviders(req.user.workspace_id);
      const normalized = providers.map(p => ({
        provider: p.provider,
        model: p.modelName,
        is_active: p.isActive,
        // Never expose the actual API key!
        api_key_configured: true
      }));
      
      res.json({
        success: true,
        providers: normalized,
        // Compatibility payload for older frontend callers
        llm_configs: normalized.map((p, idx) => ({
          id: `${p.provider}-${idx}`,
          provider: p.provider,
          model_name: p.model,
          is_active: p.is_active
        }))
      });
      
    } catch (error: any) {
      console.error('Get LLM config error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/llm/validate
 * Test if API key is valid (without saving)
 */
router.post(
  '/validate',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { provider, api_key } = req.body;
      
      if (!provider || !api_key) {
        return res.status(400).json({ 
          error: 'Missing required fields: provider, api_key' 
        });
      }
      
      const validation = await LLMKeyManager.validateAPIKey(
        provider as LLMProvider,
        api_key
      );
      
      res.json({
        valid: validation.valid,
        error: validation.error,
        model: validation.model
      });
      
    } catch (error: any) {
      console.error('Validate API key error:', error);
      res.status(500).json({ 
        valid: false, 
        error: error.message 
      });
    }
  }
);

/**
 * DELETE /api/llm/config/:provider
 * Remove LLM configuration
 */
router.delete(
  '/config/:provider',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { provider } = req.params;
      
      if (!req.user?.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }
      
      const result = await LLMKeyManager.deleteAPIKey(
        req.user.workspace_id,
        provider as LLMProvider
      );
      
      if (!result.success) {
        return res.status(500).json({ 
          error: `Failed to delete API key: ${result.error}` 
        });
      }
      
      // Audit log
      await logAudit({
        workspace_id: req.user.workspace_id,
        user_id: req.user.id,
        action: 'LLM_API_KEY_DELETED',
        resource_type: 'llm_config',
        resource_id: provider as string,
        ip_address: req.ip
      });
      
      res.json({
        success: true,
        message: `${provider} configuration removed`
      });
      
    } catch (error: any) {
      console.error('Delete LLM config error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * GET /api/llm/providers
 * List available LLM providers and their models
 */
router.get(
  '/providers',
  async (req: Request, res: Response) => {
    res.json({
      providers: [
        {
          id: 'openai',
          name: 'OpenAI',
          models: [
            { id: 'gpt-4o', name: 'GPT-4o (Recommended)', pricing: '$0.15/1M tokens' },
            { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', pricing: '$0.10/1M tokens' },
            { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', pricing: '$0.02/1M tokens' }
          ],
          pricing: '$0.02 - $0.15 per 1M tokens',
          speed: 'Medium',
          quality: 'Excellent',
          signupUrl: 'https://platform.openai.com/signup'
        },
        {
          id: 'google',
          name: 'Google Gemini',
          models: [
            { id: 'gemini-2.5-flash-native-audio-preview-12-2025', name: 'Gemini 2.5 Flash Native Audio (Preview)', pricing: 'FREE tier!' },
            { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash', pricing: 'FREE tier!' },
            { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', pricing: '$0.05/1M tokens' }
          ],
          pricing: 'FREE tier available (60 req/min)',
          speed: 'Fast',
          quality: 'Excellent',
          signupUrl: 'https://aistudio.google.com/apikey'
        },
        {
          id: 'anthropic',
          name: 'Anthropic Claude',
          models: [
            { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet (Recommended)', pricing: '$0.30/1M tokens' },
            { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', pricing: '$1.50/1M tokens' },
            { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', pricing: '$0.08/1M tokens' }
          ],
          pricing: '$0.08 - $1.50 per 1M tokens',
          speed: 'Medium',
          quality: 'Best reasoning & coding',
          signupUrl: 'https://console.anthropic.com'
        },
        {
          id: 'groq',
          name: 'Groq',
          models: [
            { id: 'llama-3.1-70b-versatile', name: 'Llama 3.1 70B (Recommended)', pricing: 'FREE tier!' },
            { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B', pricing: 'FREE tier!' },
            { id: 'gemma-7b-it', name: 'Gemma 7B', pricing: 'FREE tier!' }
          ],
          pricing: 'FREE tier (30 req/min)',
          speed: '⚡ Ultra-fast (10x faster!)',
          quality: 'Good',
          signupUrl: 'https://console.groq.com'
        },
        {
          id: 'mistral',
          name: 'Mistral AI',
          models: [
            { id: 'mistral-large-latest', name: 'Mistral Large', pricing: '$0.20/1M tokens' },
            { id: 'mistral-medium-latest', name: 'Mistral Medium', pricing: '$0.10/1M tokens' },
            { id: 'mistral-small-latest', name: 'Mistral Small', pricing: '$0.05/1M tokens' }
          ],
          pricing: '$0.05 - $0.20 per 1M tokens',
          speed: 'Fast',
          quality: 'Good',
          signupUrl: 'https://console.mistral.ai'
        },
        {
          id: 'openrouter',
          name: 'OpenRouter',
          models: [
            { id: 'openai/gpt-4o', name: 'GPT-4o via OpenRouter', pricing: '$0.15/1M tokens' },
            { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 via OpenRouter', pricing: '$0.30/1M tokens' },
            { id: 'google/gemini-pro', name: 'Gemini Pro via OpenRouter', pricing: '$0.05/1M tokens' }
          ],
          pricing: 'Varies by model (access 50+ models)',
          speed: 'Varies',
          quality: 'Varies by model',
          signupUrl: 'https://openrouter.ai'
        }
      ]
    });
  }
);

/**
 * POST /api/llm/models
 * Fetch available models for a provider given an API key.
 * Does NOT persist the API key; purely for UX model discovery.
 */
router.post(
  '/models',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      const { provider, api_key } = req.body;
      
      if (!provider || !api_key) {
        return res.status(400).json({ 
          error: 'Missing required fields: provider, api_key' 
        });
      }
      
      if (!req.user?.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }
      
      // Validate provider
      const validProviders: LLMProvider[] = ['openai', 'google', 'anthropic', 'mistral', 'groq', 'openrouter'];
      if (!validProviders.includes(provider as LLMProvider)) {
        return res.status(400).json({ 
          error: `Invalid provider. Must be one of: ${validProviders.join(', ')}` 
        });
      }
      
      let result;
      
      // Route to provider-specific fetch
      switch (provider as LLMProvider) {
        case 'google':
          result = await LLMKeyManager.fetchGoogleModels(api_key);
          break;
        
        case 'openai':
          result = await LLMKeyManager.fetchOpenAIModels(api_key);
          break;
        
        default:
          // For other providers, return empty list with fallback
          result = {
            models: [],
            error: `Model discovery not yet supported for ${provider}`,
            source: 'fallback'
          };
          break;
      }
      
      res.json({
        success: true,
        provider,
        models: result.models,
        source: result.source,
        error: result.error || null
      });
      
    } catch (error: any) {
      console.error('Fetch models error:', error);
      res.status(500).json({ 
        error: 'Failed to fetch models',
        details: error.message 
      });
    }
  }
);

/**
 * GET /api/llm/available-models
 * Returns all models available across all configured providers for this workspace.
 * Used by the Agent Builder to populate the Brain Model fallback chain checklist.
 */
router.get(
  '/available-models',
  verifyAuth,
  async (req: Request, res: Response) => {
    try {
      if (!req.user?.workspace_id) {
        return res.status(403).json({ error: 'Workspace not found' });
      }

      const workspaceId = req.user.workspace_id;
      const allModels: Array<{
        provider: string;
        model_id: string;
        displayName: string;
        isRecommended: boolean;
      }> = [];

      const activeProviders: LLMProvider[] = ['google', 'openai', 'anthropic', 'groq', 'mistral', 'openrouter'];

      for (const provider of activeProviders) {
        const config = await LLMKeyManager.getAPIKey(workspaceId, provider);
        if (!config) continue;

        if (provider === 'google') {
          const result = await LLMKeyManager.fetchGoogleModels(config.apiKey);
          for (const m of result.models) {
            allModels.push({ provider, model_id: m.id, displayName: m.displayName, isRecommended: m.recommended });
          }
        } else if (provider === 'openai') {
          const result = await LLMKeyManager.fetchOpenAIModels(config.apiKey);
          for (const m of result.models) {
            allModels.push({ provider, model_id: m.id, displayName: m.displayName, isRecommended: m.recommended });
          }
        } else {
          // For providers without dynamic discovery, use the stored model_name as a single option
          allModels.push({
            provider,
            model_id: config.modelName,
            displayName: config.modelName,
            isRecommended: true,
          });
        }
      }

      res.json({ success: true, models: allModels });
    } catch (error: any) {
      console.error('Available models error:', error);
      res.status(500).json({ error: 'Failed to fetch available models', details: error.message });
    }
  }
);

export default router;
