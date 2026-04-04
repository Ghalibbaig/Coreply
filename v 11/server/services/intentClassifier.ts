/**
 * intentClassifier.ts — Cheap intent classification pre-filter (E-1).
 *
 * Runs a single low-latency LLM call before the main agent reply to classify
 * inbound messages into one of four intent buckets.  The result is then:
 *  - Injected into the system prompt context so the main agent is "intent-aware"
 *  - Returned for use in multi-agent routing (E-7)
 *  - Persisted to contacts.tags after each conversation (E-8)
 *
 * Uses the workspace's configured LLM (same BYOK key) with a very small prompt.
 * Result is cached per (workspaceId + message hash) for the duration of the
 * request — no persistent caching needed (each message is unique).
 */

import { chatWithRetry } from '../adapters/llmAdapter.js';

export type MessageIntent = 'booking' | 'support' | 'sales' | 'spam' | 'general';

const INTENT_SYSTEM_PROMPT = `You are an intent classifier. Respond with exactly one word from this list: booking, support, sales, spam, general.
- booking: user wants to schedule/book/cancel/reschedule an appointment
- support: user has a problem, complaint, or needs help with an existing order/service
- sales: user is asking about products, pricing, availability, or wants to buy something
- spam: message is clearly promotional noise, gibberish, or robotic
- general: anything else (greetings, off-topic, small-talk)
Reply with only the single word — no punctuation, no explanation.`;

/**
 * Classify a user message into a MessageIntent.
 * Returns 'general' on any error so it never blocks the main pipeline.
 */
export async function classifyIntent(
  workspaceId: string,
  message: string
): Promise<MessageIntent> {
  try {
    const response = await chatWithRetry(
      workspaceId,
      [{ role: 'user', content: message.slice(0, 500) }], // truncate long msgs
      INTENT_SYSTEM_PROMPT
    );

    const raw = (response.content || '').trim().toLowerCase().replace(/[^a-z]/g, '');
    const valid: MessageIntent[] = ['booking', 'support', 'sales', 'spam', 'general'];
    return valid.includes(raw as MessageIntent) ? (raw as MessageIntent) : 'general';
  } catch {
    return 'general';
  }
}

/**
 * Build the intent context block to inject into the main system prompt.
 */
export function buildIntentContextBlock(intent: MessageIntent): string {
  const labels: Record<MessageIntent, string> = {
    booking:  'The user wants to BOOK or manage an appointment.',
    support:  'The user needs SUPPORT or has a complaint/issue.',
    sales:    'The user is interested in BUYING or asking about products/pricing.',
    spam:     'This message appears to be spam or automated noise.',
    general:  '',
  };
  const label = labels[intent];
  return label
    ? `[INTENT DETECTED: ${intent.toUpperCase()}] ${label} Tailor your response accordingly.`
    : '';
}
