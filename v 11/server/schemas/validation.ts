import { z } from 'zod';

// ============================================================================
// GEMINI AI SCHEMAS
// ============================================================================

export const createGeminiSessionSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  agent_id: z.string().uuid('Invalid agent ID'),
  modelName: z.string().optional().default('gemini-2.5-flash-native-audio-preview-12-2025'),
  config: z.record(z.any()).optional().default({}),
});

export const sendGeminiChatSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  agent_id: z.string().uuid('Invalid agent ID'),
  message: z.string()
    .min(1, 'Message cannot be empty')
    .max(5000, 'Message too long (max 5000 chars)'),
  session_id: z.string().uuid('Invalid session ID').optional(),
  conversationHistory: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string(),
  })).optional().default([]),
});

export const statusQuerySchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID').optional(),
  agent_id: z.string().uuid('Invalid agent ID').optional(),
});

export const usageQuerySchema = z.object({
  period: z.enum(['day', 'month', 'year']).optional().default('month'),
});

// ============================================================================
// INTEGRATION SCHEMAS
// ============================================================================

export const sendWhatsAppSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  agent_id: z.string().uuid('Invalid agent ID'),
  to: z.string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number (E.164 format)'),
  message: z.string()
    .min(1, 'Message cannot be empty')
    .max(4096, 'Message too long'),
  mediaUrl: z.string().url('Invalid media URL').optional(),
});

export const sendFacebookSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  agent_id: z.string().uuid('Invalid agent ID'),
  recipientId: z.string().min(1, 'Recipient ID required'),
  message: z.string()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message too long'),
});

export const sendInstagramSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  agent_id: z.string().uuid('Invalid agent ID'),
  recipientId: z.string().min(1, 'Recipient ID required'),
  message: z.string()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message too long'),
});

export const webhookWhatsAppSchema = z.object({
  SmsMessageSid: z.string().optional(),
  From: z.string(),
  Body: z.string().optional(),
  MediaUrl0: z.string().optional(),
});

export const webhookFacebookSchema = z.object({
  entry: z.array(z.object({
    messaging: z.array(z.object({
      sender: z.object({ id: z.string() }),
      message: z.object({
        text: z.string().optional(),
        attachments: z.array(z.any()).optional(),
      }),
    })).optional(),
  })).optional(),
});

// ============================================================================
// BILLING & SUBSCRIPTION SCHEMAS
// ============================================================================

export const createSubscriptionSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  plan: z.enum(['free', 'starter', 'pro', 'enterprise']),
  stripe_price_id: z.string().optional(),
});

export const updateSubscriptionSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  plan: z.enum(['free', 'starter', 'pro', 'enterprise']).optional(),
  stripe_subscription_id: z.string().optional(),
});

// ============================================================================
// WORKSPACE & AGENT SCHEMAS
// ============================================================================

export const createWorkspaceSchema = z.object({
  name: z.string()
    .min(1, 'Workspace name required')
    .max(100, 'Workspace name too long'),
  description: z.string().max(500).optional(),
});

export const createAgentSchema = z.object({
  workspace_id: z.string().uuid('Invalid workspace ID'),
  name: z.string()
    .min(1, 'Agent name required')
    .max(100, 'Agent name too long'),
  description: z.string().max(500).optional(),
  config: z.object({
    systemPrompt: z.string().optional(),
    model: z.string().optional(),
    temperature: z.number().min(0).max(2).optional(),
  }).optional(),
});

// ============================================================================
// GENERIC REQUEST VALIDATION HELPER
// ============================================================================

export function validateRequest<T>(schema: z.ZodSchema<T>, data: any): { valid: boolean; data?: T; errors?: string[] } {
  const result = schema.safeParse(data);
  
  if (result.success) {
    return { valid: true, data: result.data };
  }

  const errors = result.error.errors.map(e => {
    const path = e.path.join('.');
    return `${path}: ${e.message}`;
  });

  return { valid: false, errors };
}
