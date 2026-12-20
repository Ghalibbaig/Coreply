import { LLMKeyManager, LLMProvider, LLMConfig } from '../services/llmKeyManager.js';
import { GoogleGenerativeAI, FunctionDeclarationSchemaType } from '@google/generative-ai';

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

/** A function/tool definition passed to the LLM (OpenAI / Gemini format) */
export interface LLMTool {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties: Record<string, { type: string; description?: string; enum?: string[] }>;
    required?: string[];
  };
}

function normalizeJsonSchemaType(rawType: unknown, fallback: string): string {
  const value = String(rawType || '').trim().toLowerCase();
  if (!value) return fallback;

  switch (value) {
    case 'object':
    case 'string':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'array':
    case 'null':
      return value;
    default:
      return fallback;
  }
}

function normalizeTools(tools?: LLMTool[]): LLMTool[] {
  if (!Array.isArray(tools) || tools.length === 0) {
    return [];
  }

  return tools
    .filter((tool) => tool && typeof tool.name === 'string' && typeof tool.description === 'string')
    .map((tool) => ({
      ...tool,
      parameters: {
        type: normalizeJsonSchemaType(tool.parameters?.type, 'object'),
        properties: Object.fromEntries(
          Object.entries(tool.parameters?.properties || {}).map(([key, spec]) => [
            key,
            {
              ...spec,
              type: normalizeJsonSchemaType(spec?.type, 'string'),
            },
          ])
        ),
        required: Array.isArray(tool.parameters?.required)
          ? tool.parameters.required.filter((v) => typeof v === 'string')
          : undefined,
      },
    }));
}

/** A tool call returned by the LLM */
export interface LLMToolCall {
  id: string;
  name: string;
  args: Record<string, any>;
}

/**
 * Maps known model IDs to their provider.
 * Used to resolve which API key to load during fallback chain switching.
 */
export const MODEL_PROVIDER_MAP: Record<string, LLMProvider> = {
  // Google Gemini
  'gemini-2.5-pro': 'google',
  'gemini-2.5-flash': 'google',
  'gemini-2.5-flash-preview-04-17': 'google',
  'gemini-2.0-flash': 'google',
  'gemini-2.0-flash-exp': 'google',
  'gemini-2.0-flash-lite': 'google',
  'gemini-1.5-pro': 'google',
  'gemini-1.5-flash': 'google',
  'gemini-1.0-pro': 'google',
  'gemini-pro': 'google',
  // OpenAI
  'gpt-4o': 'openai',
  'gpt-4o-mini': 'openai',
  'gpt-4-turbo': 'openai',
  'gpt-4': 'openai',
  'gpt-3.5-turbo': 'openai',
  // Anthropic
  'claude-3-5-sonnet-20241022': 'anthropic',
  'claude-3-5-sonnet': 'anthropic',
  'claude-3-opus-20240229': 'anthropic',
  'claude-3-opus': 'anthropic',
  'claude-3-haiku-20240307': 'anthropic',
  'claude-3-haiku': 'anthropic',
  // Groq
  'llama-3.1-70b-versatile': 'groq',
  'llama-3-70b': 'groq',
  'mixtral-8x7b-32768': 'groq',
  'mixtral-8x7b': 'groq',
  // Mistral
  'mistral-large-latest': 'mistral',
  'mistral-large': 'mistral',
  'mistral-medium': 'mistral',
};

export interface LLMResponse {
  content: string;
  provider: LLMProvider;
  model: string;
  toolCalls?: LLMToolCall[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Check if an error is a quota/rate-limit error that should trigger fallback.
 */
function isQuotaError(err: any): boolean {
  return (
    err?.status === 429 ||
    err?.statusText === 'Too Many Requests' ||
    err?.message?.includes('quota') ||
    err?.message?.includes('Too Many Requests') ||
    err?.message?.includes('rate limit') ||
    err?.message?.includes('Rate limit') ||
    err?.message?.includes('RESOURCE_EXHAUSTED')
  );
}

/**
 * True when the provider reports that the requested model is overloaded
 * (HTTP 503 / "high demand") or does not answer within the request timeout,
 * as opposed to a quota or configuration error.
 */
export function isOverloadError(err: any): boolean {
  const message = String(err?.message || '').toLowerCase();
  return (
    err?.status === 503 ||
    /\b503\b/.test(message) ||
    message.includes('service unavailable') ||
    message.includes('high demand') ||
    message.includes('overloaded') ||
    message.includes('aborted') ||
    message.includes('timed out')
  );
}

function geminiRequestTimeoutMs(): number {
  const parsed = Number.parseInt(process.env.GEMINI_REQUEST_TIMEOUT_MS || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20000;
}

// A Gemini model that was just overloaded is skipped for a while so that
// customers are not kept waiting on it for every message.
const OVERLOAD_COOLDOWN_MS = 10 * 60 * 1000;
const overloadedUntil = new Map<string, number>();

async function tryGeminiFallbacks(
  config: LLMConfig,
  messages: LLMMessage[],
  systemPrompt?: string,
  tools?: LLMTool[]
): Promise<LLMResponse | null> {
  for (const modelName of getGeminiFallbackModels(config.modelName)) {
    try {
      const result = await UniversalLLMAdapter.chatWithConfig({ ...config, modelName }, messages, systemPrompt, tools);
      console.warn(`[LLM Fallback] "${config.modelName}" is overloaded; answered with "${modelName}"`);
      return result;
    } catch (fallbackErr: any) {
      console.warn(`[LLM Fallback] "${modelName}" failed: ${String(fallbackErr?.message || fallbackErr).slice(0, 160)}`);
    }
  }
  return null;
}

const DEFAULT_GEMINI_FALLBACK_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite';

/**
 * Gemini models to try, in order, when the configured model is overloaded.
 * Override with GEMINI_FALLBACK_MODELS (comma-separated; empty disables fallback).
 */
export function getGeminiFallbackModels(currentModel: string): string[] {
  const raw = process.env.GEMINI_FALLBACK_MODELS ?? DEFAULT_GEMINI_FALLBACK_MODELS;
  return Array.from(new Set(
    raw.split(',').map((model) => model.trim()).filter((model) => model && model !== currentModel)
  ));
}

/**
 * Retry wrapper — calls the workspace's active LLM up to 3 attempts
 * with exponential backoff (1 s → 2 s) on transient errors. When a Gemini
 * model is overloaded, it switches to the Gemini fallback models instead of
 * retrying the same one.
 *
 * If fallbackChain is provided (ordered list of model IDs), quota/429 errors
 * cause automatic switching to the next model instead of retrying the same one.
 */
export async function chatWithRetry(
  workspaceId: string,
  messages: LLMMessage[],
  systemPrompt?: string,
  tools?: LLMTool[],
  fallbackChain?: string[]
): Promise<LLMResponse> {

  // ── Fallback-chain mode ───────────────────────────────────────────────────
  if (fallbackChain && fallbackChain.length > 0) {
    let lastErr: Error = new Error('LLM unavailable');
    for (const modelId of fallbackChain) {
      const provider = MODEL_PROVIDER_MAP[modelId];
      if (!provider) {
        console.warn(`[LLM Fallback] Unknown model "${modelId}" in fallback chain, skipping`);
        continue;
      }
      try {
        let config = await LLMKeyManager.getAPIKey(workspaceId, provider);
        // For google provider, fall back to system env key if no workspace key is stored
        if (!config && provider === 'google' && process.env.GEMINI_API_KEY) {
          config = { provider: 'google', modelName: modelId, apiKey: process.env.GEMINI_API_KEY };
        }
        if (!config) {
          console.warn(`[LLM Fallback] No API key for provider "${provider}", skipping model "${modelId}"`);
          continue;
        }
        const result = await UniversalLLMAdapter.chatWithConfig(
          { ...config, modelName: modelId },
          messages,
          systemPrompt,
          tools
        );
        return result;
      } catch (err: any) {
        if (isQuotaError(err)) {
          console.warn(`[LLM Fallback] Model "${modelId}" hit quota/rate-limit, switching to next in chain`);
          lastErr = err;
          continue; // try next model
        }
        throw err; // non-quota error — propagate immediately
      }
    }
    throw lastErr;
  }

  // ── Default mode: retry same provider up to 3×  ──────────────────────────
  const config = await LLMKeyManager.getActiveProvider(workspaceId);
  if (!config) {
    throw new Error('No LLM configured for this workspace. Please add your API key in Settings.');
  }

  if (config.provider === 'google' && (overloadedUntil.get(config.modelName) ?? 0) > Date.now()) {
    const fallbackResult = await tryGeminiFallbacks(config, messages, systemPrompt, tools);
    if (fallbackResult) return fallbackResult;
  }

  const maxAttempts = 3;
  let lastErr: Error = new Error('LLM unavailable');
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await UniversalLLMAdapter.chatWithConfig(config, messages, systemPrompt, tools);
    } catch (err: any) {
      lastErr = err;
      // Don't retry on clear config errors
      if (err.message?.includes('No LLM configured') || err.message?.includes('Invalid') || err.message?.includes('Unauthorized')) {
        throw err;
      }
      if (config.provider === 'google' && isOverloadError(err)) {
        overloadedUntil.set(config.modelName, Date.now() + OVERLOAD_COOLDOWN_MS);
        const fallbackResult = await tryGeminiFallbacks(config, messages, systemPrompt, tools);
        if (fallbackResult) return fallbackResult;
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise(r => setTimeout(r, 1000 * attempt));
      }
    }
  }
  throw lastErr;
}

/**
 * Universal LLM Adapter
 * Supports OpenAI, Google Gemini, Anthropic Claude, Groq, Mistral, OpenRouter
 * Uses user's own API keys (BYOK model)
 */
export class UniversalLLMAdapter {
  
  /**
   * Send a message using an explicit LLM config (bypasses DB lookup).
   * Used by the fallback chain to override the model/provider.
   */
  static async chatWithConfig(
    config: LLMConfig,
    messages: LLMMessage[],
    systemPrompt?: string,
    tools?: LLMTool[]
  ): Promise<LLMResponse> {
    const normalizedTools = normalizeTools(tools);
    switch (config.provider) {
      case 'openai':
        return this.chatOpenAI(config.apiKey, config.modelName, messages, systemPrompt, normalizedTools);
      case 'google':
        return this.chatGemini(config.apiKey, config.modelName, messages, systemPrompt, normalizedTools);
      case 'anthropic':
        return this.chatClaude(config.apiKey, config.modelName, messages, systemPrompt);
      case 'groq':
        return this.chatGroq(config.apiKey, config.modelName, messages, systemPrompt);
      case 'mistral':
        return this.chatMistral(config.apiKey, config.modelName, messages, systemPrompt);
      case 'openrouter':
        return this.chatOpenRouter(config.apiKey, config.modelName, messages, systemPrompt);
      default:
        throw new Error(`Unsupported provider: ${config.provider}`);
    }
  }

  /**
   * Send message to user's chosen LLM provider.
   * Pass optional tools[] to enable function/tool calling (OpenAI + Gemini).
   */
  static async chat(
    workspaceId: string,
    messages: LLMMessage[],
    systemPrompt?: string,
    tools?: LLMTool[]
  ): Promise<LLMResponse> {

    const normalizedTools = normalizeTools(tools);
    
    // Get workspace's active LLM configuration
    const config = await LLMKeyManager.getActiveProvider(workspaceId);
    
    if (!config) {
      throw new Error('No LLM configured for this workspace. Please add your API key in Settings.');
    }
    
    // Route to appropriate provider
    switch (config.provider) {
      case 'openai':
        return this.chatOpenAI(config.apiKey, config.modelName, messages, systemPrompt, normalizedTools);
      
      case 'google':
        return this.chatGemini(config.apiKey, config.modelName, messages, systemPrompt, normalizedTools);
      
      case 'anthropic':
        return this.chatClaude(config.apiKey, config.modelName, messages, systemPrompt);
      
      case 'groq':
        return this.chatGroq(config.apiKey, config.modelName, messages, systemPrompt);
      
      case 'mistral':
        return this.chatMistral(config.apiKey, config.modelName, messages, systemPrompt);
      
      case 'openrouter':
        return this.chatOpenRouter(config.apiKey, config.modelName, messages, systemPrompt);
      
      default:
        throw new Error(`Unsupported provider: ${config.provider}`);
    }
  }
  
  /**
   * OpenAI (ChatGPT, GPT-4, GPT-4o) — supports tool calling
   */
  private static async chatOpenAI(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string,
    tools?: LLMTool[]
  ): Promise<LLMResponse> {
    
    const body: Record<string, any> = {
      model: model || 'gpt-4o',
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ]
    };

    if (tools && tools.length > 0) {
      body.tools = tools.map(t => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
      body.tool_choice = 'auto';
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    
    if (!response.ok) {
      const error: any = await response.json();
      throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
    }
    
    const data: any = await response.json();
    const choice = data.choices[0];
    const toolCalls: LLMToolCall[] = (choice?.message?.tool_calls || []).map((tc: any) => ({
      id:   tc.id,
      name: tc.function?.name,
      args: JSON.parse(tc.function?.arguments || '{}'),
    }));

    return {
      content: choice?.message?.content || '',
      provider: 'openai',
      model: model,
      ...(toolCalls.length > 0 ? { toolCalls } : {}),
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0
      }
    };
  }
  
  /**
   * Google Gemini (Flash, Pro, Ultra) — supports tool calling
   */
  private static async chatGemini(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string,
    tools?: LLMTool[]
  ): Promise<LLMResponse> {
    
    // Google retires models regularly; map retired/audio-only IDs to a current text model.
    const textDefault = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';
    const retired = /^gemini-(1\.|2\.0)|native-audio|^gemini-pro$/;
    const resolvedModel = !model || retired.test(model) ? textDefault : model;

    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({ 
      model: resolvedModel,
      systemInstruction: systemPrompt,
      ...(tools && tools.length > 0 ? {
        tools: [{
          functionDeclarations: tools.map(t => ({
            name: t.name,
            description: t.description,
            parameters: {
              type: FunctionDeclarationSchemaType.OBJECT,
              properties: Object.fromEntries(
                Object.entries(t.parameters.properties).map(([k, v]) => [
                  k,
                  { type: (FunctionDeclarationSchemaType as any)[v.type.toUpperCase()] ?? v.type, description: v.description, ...(v.enum ? { enum: v.enum } : {}) }
                ])
              ),
              required: t.parameters.required,
            },
          })),
        }],
      } : {}),
    }, { timeout: geminiRequestTimeoutMs() });
    
    // Build Gemini-compatible history.
    // Rules enforced by the SDK:
    //   1. History must start with a 'user' turn (never 'model').
    //   2. Turns must strictly alternate user → model → user → …
    //      (no two consecutive turns with the same role).
    const rawHistory = messages.slice(0, -1).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    // Drop any leading model turns
    const firstUserIdx = rawHistory.findIndex(h => h.role === 'user');
    const trimmedHistory = firstUserIdx > 0 ? rawHistory.slice(firstUserIdx) : rawHistory;

    // Merge consecutive same-role turns into one (keeps alternating requirement)
    const geminiHistory: { role: string; parts: { text: string }[] }[] = [];
    for (const turn of trimmedHistory) {
      const last = geminiHistory[geminiHistory.length - 1];
      if (last && last.role === turn.role) {
        last.parts[0] = { text: last.parts[0].text + '\n' + turn.parts[0].text };
      } else {
        geminiHistory.push({ role: turn.role, parts: [{ text: turn.parts[0].text }] });
      }
    }

    const chat = geminiModel.startChat({ history: geminiHistory });
    
    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const candidate = result.response.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    // Extract tool calls if present
    const toolCalls: LLMToolCall[] = parts
      .filter((p: any) => p.functionCall)
      .map((p: any, i: number) => ({
        id:   `gemini-tc-${i}`,
        name: p.functionCall.name,
        args: p.functionCall.args || {},
      }));

    const textContent = parts.find((p: any) => p.text)?.text || '';

    return {
      content: textContent,
      provider: 'google',
      model: model,
      ...(toolCalls.length > 0 ? { toolCalls } : {}),
    };
  }
  
  /**
   * Anthropic Claude (Sonnet, Opus, Haiku)
   */
  private static async chatClaude(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string
  ): Promise<LLMResponse> {
    
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-20241022',
        max_tokens: 4096,
        system: systemPrompt,
        messages: messages.map(m => ({
          role: m.role === 'system' ? 'user' : m.role,
          content: m.content
        }))
      })
    });
    
    if (!response.ok) {
      const error: any = await response.json();
      throw new Error(`Claude API error: ${error.error?.message || 'Unknown error'}`);
    }
    
    const data: any = await response.json();
    const content = data.content[0];
    
    return {
      content: content.type === 'text' ? content.text : '',
      provider: 'anthropic',
      model: model,
      usage: {
        promptTokens: data.usage?.input_tokens || 0,
        completionTokens: data.usage?.output_tokens || 0,
        totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
      }
    };
  }
  
  /**
   * Groq (Ultra-fast Llama, Mixtral, Gemma)
   */
  private static async chatGroq(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string
  ): Promise<LLMResponse> {
    
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model || 'llama-3.1-70b-versatile',
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages
        ]
      })
    });
    
    if (!response.ok) {
      const error: any = await response.json();
      throw new Error(`Groq API error: ${error.error?.message || 'Unknown error'}`);
    }
    
    const responseData: any = await response.json();
    
    return {
      content: responseData.choices[0]?.message?.content || '',
      provider: 'groq',
      model: model,
      usage: {
        promptTokens: responseData.usage?.prompt_tokens || 0,
        completionTokens: responseData.usage?.completion_tokens || 0,
        totalTokens: responseData.usage?.total_tokens || 0
      }
    };
  }
  
  /**
   * Mistral AI (Mistral Large, Medium, Small)
   */
  private static async chatMistral(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string
  ): Promise<LLMResponse> {
    
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model || 'mistral-large-latest',
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages
        ]
      })
    });
    
    if (!response.ok) {
      const error: any = await response.json();
      throw new Error(`Mistral API error: ${error.message || 'Unknown error'}`);
    }
    
    const data: any = await response.json();
    
    return {
      content: data.choices[0]?.message?.content || '',
      provider: 'mistral',
      model: model,
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0
      }
    };
  }
  
  /**
   * OpenRouter (Access to 50+ models)
   */
  private static async chatOpenRouter(
    apiKey: string,
    model: string,
    messages: LLMMessage[],
    systemPrompt?: string
  ): Promise<LLMResponse> {
    
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.BASE_URL || 'http://localhost:3001',
        'X-Title': 'Coreply AI Agent'
      },
      body: JSON.stringify({
        model: model || 'openai/gpt-4o',
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages
        ]
      })
    });
    
    if (!response.ok) {
      const error: any = await response.json();
      throw new Error(`OpenRouter API error: ${error.error?.message || 'Unknown error'}`);
    }
    
    const data: any = await response.json();
    
    return {
      content: data.choices[0]?.message?.content || '',
      provider: 'openrouter',
      model: model,
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0
      }
    };
  }
}
