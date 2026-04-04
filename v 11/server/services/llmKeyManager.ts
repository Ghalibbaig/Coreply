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
   * Falls back to system-wide GEMINI_API_KEY if no workspace key is configured.
   */
  static async getActiveProvider(workspaceId: string): Promise<LLMConfig | null> {
    // Try providers in order of preference
    const providers: LLMProvider[] = ['google', 'openai', 'anthropic', 'groq', 'mistral', 'openrouter'];
    
    for (const provider of providers) {
      const config = await this.getAPIKey(workspaceId, provider);
      if (config) {
        return config;
      }
    }

    // Fallback: use system-wide Gemini API key from environment
    const fallbackKey = process.env.GEMINI_API_KEY;
    if (fallbackKey) {
      return {
        provider: 'google',
        modelName: 'gemini-2.5-flash-native-audio-preview-12-2025',
        apiKey: fallbackKey,
      };
    }
    
    return null;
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
