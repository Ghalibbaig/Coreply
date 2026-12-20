import { getSupabase } from '../lib/supabase.js';
import crypto from 'crypto';

// CRITICAL: Store this in environment variable, NEVER in code!
// Generate with: openssl rand -hex 32
let cachedEncryptionKey: string | null = null;

function getEncryptionKey(): string {
  if (!cachedEncryptionKey) {
    cachedEncryptionKey = process.env.LLM_KEY_ENCRYPTION_SECRET || '';
    
    if (!cachedEncryptionKey || cachedEncryptionKey.length !== 64) {
      throw new Error('❌ LLM_KEY_ENCRYPTION_SECRET must be 64 hex characters (32 bytes). Generate with: openssl rand -hex 32');
    }
  }
  return cachedEncryptionKey;
}

export type LLMProvider = 'openai' | 'google' | 'anthropic' | 'mistral' | 'groq' | 'openrouter';

const PROVIDER_PREFERENCE: LLMProvider[] = ['google', 'openai', 'anthropic', 'groq', 'mistral', 'openrouter'];

export interface LLMConfig {
  provider: LLMProvider;
  modelName: string;
  apiKey: string;
  config?: any;
}

/**
 * LLM Key Manager
 * Securely stores and retrieves user's LLM API keys with AES-256-GCM encryption
 */
export class LLMKeyManager {
  
  /**
   * Save user's LLM API key (encrypted at rest)
   */
  static async saveAPIKey(
    workspaceId: string,
    provider: LLMProvider,
    modelName: string,
    apiKey: string,
    config?: any
  ): Promise<{ success: boolean; error?: string }> {
    
    try {
      const supabase = getSupabase();
      try {
        getEncryptionKey(); // Validate key is configured
      } catch (err) {
        return { success: false, error: (err as any).message };
      }
      
      // Encrypt API key before storing
      const encryptedKey = this.encrypt(apiKey);
      const encryptedConfig = config ? this.encrypt(JSON.stringify(config)) : null;
      
      const { error } = await supabase
        .from('workspace_llm_configs')
        .upsert([
          {
            workspace_id: workspaceId,
            provider,
            model_name: modelName,
            api_key_encrypted: encryptedKey,
            config_encrypted: encryptedConfig,
            is_active: true,
            updated_at: new Date().toISOString()
          }
        ], {
          onConflict: 'workspace_id,provider'
        });
      
      if (error) {
        console.error('Failed to save API key:', error);
        return { success: false, error: error.message };
      }
      
      return { success: true };
      
    } catch (error: any) {
      console.error('Encryption error:', error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Get user's LLM API key (decrypted)
   * NEVER expose this to frontend!
   */
  static async getAPIKey(
    workspaceId: string,
    provider?: LLMProvider
  ): Promise<LLMConfig | null> {
    
    try {
      const supabase = getSupabase();
      try {
        getEncryptionKey(); // Validate key is configured
      } catch (err) {
        console.error('Encryption key not configured');
        return null;
      }
      
      let query = supabase
        .from('workspace_llm_configs')
        .select('provider, api_key_encrypted, model_name, config_encrypted')
        .eq('workspace_id', workspaceId)
        .eq('is_active', true);
      
      if (provider) {
        query = query.eq('provider', provider);
      }
      
      const { data, error } = await query.single();
      
      if (error || !data) {
        return null;
      }
      
      // Decrypt API key (only in memory, never logged)
      const apiKey = this.decrypt(data.api_key_encrypted);
      const config = data.config_encrypted 
        ? JSON.parse(this.decrypt(data.config_encrypted))
        : undefined;
      
      return {
        provider: data.provider as LLMProvider,
        modelName: data.model_name,
        apiKey,
        config
      };
      
    } catch (error: any) {
      console.error('Decryption error:', error);
      return null;
    }
  }
  
  /**
   * Get active LLM provider for workspace (auto-detect)
   * Falls back to the platform key saved by an administrator, then to the
   * GEMINI_API_KEY environment variable, when the workspace has no key.
   */
  static async getActiveProvider(workspaceId: string): Promise<LLMConfig | null> {
    // Try providers in order of preference
    for (const provider of PROVIDER_PREFERENCE) {
      const config = await this.getAPIKey(workspaceId, provider);
      if (config) {
        return config;
      }
    }

    const systemConfig = await this.getSystemProvider();
    if (systemConfig) {
      return systemConfig;
    }

    // Fallback: use system-wide Gemini API key from environment
    const fallbackKey = process.env.GEMINI_API_KEY;
    if (fallbackKey) {
      return {
        provider: 'google',
        modelName: process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash',
        apiKey: fallbackKey,
      };
    }
    
    return null;
  }
  
  /**
   * Save a platform-wide LLM key (encrypted at rest). Used for workspaces
   * that have not configured their own key.
   */
  static async saveSystemAPIKey(
    provider: LLMProvider,
    modelName: string,
    apiKey: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await getSupabase()
        .from('system_llm_configs')
        .upsert([
          {
            provider,
            model_name: modelName,
            api_key_encrypted: this.encrypt(apiKey),
            is_active: true,
            updated_at: new Date().toISOString(),
          },
        ], { onConflict: 'provider' });

      if (error) {
        console.error('Failed to save system API key:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (error: any) {
      console.error('System key encryption error:', error?.message || error);
      return { success: false, error: error?.message || 'Could not encrypt the API key' };
    }
  }

  /**
   * Platform-wide LLM key, or null when none is stored or it cannot be decrypted.
   */
  static async getSystemProvider(): Promise<LLMConfig | null> {
    try {
      const { data, error } = await getSupabase()
        .from('system_llm_configs')
        .select('provider, model_name, api_key_encrypted')
        .eq('is_active', true);

      if (error || !data) return null;

      for (const provider of PROVIDER_PREFERENCE) {
        const row = data.find((entry) => entry.provider === provider && entry.api_key_encrypted);
        if (!row) continue;
        try {
          return { provider, modelName: row.model_name, apiKey: this.decrypt(row.api_key_encrypted) };
        } catch {
          console.error(`System LLM key for "${provider}" could not be decrypted; skipping it.`);
        }
      }
      return null;
    } catch (error: any) {
      console.error('System LLM key lookup failed:', error?.message || error);
      return null;
    }
  }

  /**
   * List all configured LLM providers for workspace
   */
  static async listProviders(workspaceId: string): Promise<Array<{
    provider: LLMProvider;
    modelName: string;
    isActive: boolean;
  }>> {
    
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('workspace_llm_configs')
      .select('provider, model_name, is_active')
      .eq('workspace_id', workspaceId);
    
    if (error || !data) {
      return [];
    }
    
    return data.map(d => ({
      provider: d.provider as LLMProvider,
      modelName: d.model_name,
      isActive: d.is_active
    }));
  }
  
  /**
   * Delete LLM configuration
   */
  static async deleteAPIKey(
    workspaceId: string,
    provider: LLMProvider
  ): Promise<{ success: boolean; error?: string }> {
    
    const supabase = getSupabase();
    const { error } = await supabase
      .from('workspace_llm_configs')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('provider', provider);
    
    if (error) {
      return { success: false, error: error.message };
    }
    
    return { success: true };
  }
  
  /**
   * Test if API key is valid for provider
   */
  static async validateAPIKey(
    provider: LLMProvider,
    apiKey: string
  ): Promise<{ valid: boolean; error?: string; model?: string }> {
    
    try {
      switch (provider) {
        case 'openai':
          return await this.validateOpenAI(apiKey);
        
        case 'google':
          return await this.validateGemini(apiKey);
        
        case 'anthropic':
          return await this.validateClaude(apiKey);
        
        case 'groq':
          return await this.validateGroq(apiKey);
        
        case 'mistral':
          return await this.validateMistral(apiKey);
        
        case 'openrouter':
          return await this.validateOpenRouter(apiKey);
        
        default:
          return { valid: false, error: 'Unknown provider' };
      }
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  }
  
  // Validation methods for each provider
  private static async validateOpenAI(apiKey: string) {
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    
    if (response.ok) {
      const data = (await response.json()) as any;
      return { 
        valid: true, 
        model: data.data?.[0]?.id || 'gpt-4o' 
      };
    }
    
    return { valid: false, error: 'Invalid OpenAI API key' };
  }
  
  private static async validateGemini(apiKey: string) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
    );
    
    if (response.ok) {
      return { valid: true, model: 'gemini-2.5-flash-native-audio-preview-12-2025' };
    }
    
    return { valid: false, error: 'Invalid Gemini API key' };
  }
  
  private static async validateClaude(apiKey: string) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'Hi' }]
      })
    });
    
    // Claude returns 400 for valid key with minimal request, 401 for invalid
    if (response.ok || response.status === 400) {
      return { valid: true, model: 'claude-3-5-sonnet-20241022' };
    }
    
    return { valid: false, error: 'Invalid Anthropic API key' };
  }
  
  private static async validateGroq(apiKey: string) {
    const response = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    
    if (response.ok) {
      return { valid: true, model: 'llama-3.1-70b-versatile' };
    }
    
    return { valid: false, error: 'Invalid Groq API key' };
  }
  
  private static async validateMistral(apiKey: string) {
    const response = await fetch('https://api.mistral.ai/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    
    if (response.ok) {
      return { valid: true, model: 'mistral-large-latest' };
    }
    
    return { valid: false, error: 'Invalid Mistral API key' };
  }
  
  private static async validateOpenRouter(apiKey: string) {
    const response = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    
    if (response.ok) {
      return { valid: true, model: 'openai/gpt-4o' };
    }
    
    return { valid: false, error: 'Invalid OpenRouter API key' };
  }
  
  /**
   * Fetch available models from Google Gemini API
   * Returns normalized models with metadata
   */
  static async fetchGoogleModels(apiKey: string): Promise<{
    models: Array<{ id: string; displayName: string; recommended: boolean }>;
    error?: string;
    source: 'fetched' | 'fallback';
  }> {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
      );
      
      if (!response.ok) {
        // Fall back to default list on invalid key or rate limit
        if (response.status === 401) {
          return {
            models: [],
            error: 'Invalid API key',
            source: 'fallback'
          };
        }
        if (response.status === 429) {
          return {
            models: [],
            error: 'Rate limited',
            source: 'fallback'
          };
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = (await response.json()) as any;
      const models = (data.models || [])
        .filter((m: any) => m.name && m.displayName)
        .map((m: any) => ({
          id: m.name.split('/').pop() || m.name,
          displayName: m.displayName,
          recommended: m.name.includes('flash') || m.name.includes('2.0')
        }))
        .sort((a: any, b: any) => {
          // Sort by recommended flag, then by name
          if (a.recommended !== b.recommended) {
            return b.recommended ? 1 : -1;
          }
          return a.displayName.localeCompare(b.displayName);
        });
      
      return {
        models: models.slice(0, 10), // Limit to top 10 models
        source: 'fetched'
      };
    } catch (error: any) {
      console.error('Failed to fetch Google models:', error.message);
      return {
        models: [],
        error: error.message,
        source: 'fallback'
      };
    }
  }
  
  /**
   * Fetch available models from OpenAI API
   * Returns normalized chat models with metadata
   */
  static async fetchOpenAIModels(apiKey: string): Promise<{
    models: Array<{ id: string; displayName: string; recommended: boolean }>;
    error?: string;
    source: 'fetched' | 'fallback';
  }> {
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          return {
            models: [],
            error: 'Invalid API key',
            source: 'fallback'
          };
        }
        if (response.status === 429) {
          return {
            models: [],
            error: 'Rate limited',
            source: 'fallback'
          };
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = (await response.json()) as any;
      const models = (data.data || [])
        .filter((m: any) => {
          // Filter for chat-capable models
          const id = m.id || '';
          return id.includes('gpt-4') || id.includes('gpt-3.5');
        })
        .map((m: any) => ({
          id: m.id,
          displayName: m.id.replace(/-/g, ' ').toUpperCase(),
          recommended: m.id.includes('gpt-4o') || m.id === 'gpt-4-turbo'
        }))
        .sort((a: any, b: any) => {
          // Sort by recommended flag, then by id
          if (a.recommended !== b.recommended) {
            return b.recommended ? 1 : -1;
          }
          return a.id.localeCompare(b.id);
        });
      
      return {
        models: models.slice(0, 10), // Limit to top 10 models
        source: 'fetched'
      };
    } catch (error: any) {
      console.error('Failed to fetch OpenAI models:', error.message);
      return {
        models: [],
        error: error.message,
        source: 'fallback'
      };
    }
  }

  /**
   * Encrypt using AES-256-GCM
   */
  private static encrypt(text: string): string {
    const encryptionKey = getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      Buffer.from(encryptionKey, 'hex'),
      iv
    );
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    // Return: iv + authTag + encrypted (all hex, separated by :)
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }
  
  /**
   * Decrypt using AES-256-GCM
   */
  private static decrypt(encryptedData: string): string {
    const encryptionKey = getEncryptionKey();
    const parts = encryptedData.split(':');
    
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];
    
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(encryptionKey, 'hex'),
      iv
    );
    
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}
