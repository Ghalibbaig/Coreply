import { LLMKeyManager, LLMProvider } from '../services/llmKeyManager.js';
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
    type: 'object';
    properties: Record<string, { type: string; description?: string; enum?: string[] }>;
    required?: string[];
  };
}

/** A tool call returned by the LLM */
export interface LLMToolCall {
  id: string;
  name: string;
  args: Record<string, any>;
}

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
 * Retry wrapper — calls UniversalLLMAdapter.chat() up to 3 attempts
 * with exponential backoff (1 s → 2 s) on transient errors.
 */
export async function chatWithRetry(
  workspaceId: string,
  messages: LLMMessage[],
  systemPrompt?: string,
  tools?: LLMTool[]
): Promise<LLMResponse> {
  const maxAttempts = 3;
  let lastErr: Error = new Error('LLM unavailable');
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await UniversalLLMAdapter.chat(workspaceId, messages, systemPrompt, tools);
    } catch (err: any) {
      lastErr = err;
      // Don't retry on clear config errors
      if (err.message?.includes('No LLM configured') || err.message?.includes('Invalid') || err.message?.includes('Unauthorized')) {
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
   * Send message to user's chosen LLM provider.
   * Pass optional tools[] to enable function/tool calling (OpenAI + Gemini).
   */
  static async chat(
    workspaceId: string,
    messages: LLMMessage[],
    systemPrompt?: string,
    tools?: LLMTool[]
  ): Promise<LLMResponse> {
    
    // Get workspace's active LLM configuration
    const config = await LLMKeyManager.getActiveProvider(workspaceId);
    
    if (!config) {
      throw new Error('No LLM configured for this workspace. Please add your API key in Settings.');
    }
    
    // Route to appropriate provider
    switch (config.provider) {
      case 'openai':
        return this.chatOpenAI(config.apiKey, config.modelName, messages, systemPrompt, tools);
      
      case 'google':
        return this.chatGemini(config.apiKey, config.modelName, messages, systemPrompt, tools);
      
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
    
    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({ 
      model: model || 'gemini-2.5-flash-native-audio-preview-12-2025',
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
    });
    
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
