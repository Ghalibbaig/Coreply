/**
 * agentPrompt.ts — builds the system prompt an agent answers with.
 *
 * The builder stores knowledge sources and FAQs inside agents.config. There is
 * no vector store, so the knowledge that fits a fixed character budget is
 * placed directly in the prompt. When the knowledge is larger than the budget,
 * the passages that share the most words with the customer's message are kept.
 */

// Read lazily: the server loads its .env file after modules are imported.
const knowledgeBudgetChars = () => positiveInt(process.env.AGENT_KNOWLEDGE_MAX_CHARS, 12000);
const faqBudgetChars = () => positiveInt(process.env.AGENT_FAQ_MAX_CHARS, 4000);
const CHUNK_CHARS = 1000;
const MAX_QUERY_TERMS = 30;

interface KnowledgeChunk {
  sourceIndex: number;
  sourceName: string;
  order: number;
  text: string;
  score: number;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function queryTerms(query: string): string[] {
  const words = String(query || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  return Array.from(new Set(words)).slice(0, MAX_QUERY_TERMS);
}

function relevance(text: string, terms: string[]): number {
  if (terms.length === 0) return 0;
  const haystack = text.toLowerCase();
  return terms.reduce((score, term) => (haystack.includes(term) ? score + 1 : score), 0);
}

function splitIntoChunks(content: string): string[] {
  const paragraphs = content.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current) chunks.push(current);
    current = '';
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length > CHUNK_CHARS) {
      flush();
      for (let start = 0; start < paragraph.length; start += CHUNK_CHARS) {
        chunks.push(paragraph.slice(start, start + CHUNK_CHARS));
      }
      continue;
    }
    if (current && current.length + paragraph.length + 2 > CHUNK_CHARS) flush();
    current = current ? `${current}\n\n${paragraph}` : paragraph;
  }
  flush();
  return chunks;
}

function buildFaqBlock(faqs: unknown, terms: string[]): string {
  if (!Array.isArray(faqs)) return '';

  const entries = faqs
    .map((faq: any, order) => ({
      order,
      question: typeof faq?.question === 'string' ? faq.question.trim() : '',
      answer: typeof faq?.answer === 'string' ? faq.answer.trim() : '',
    }))
    .filter((faq) => faq.question && faq.answer)
    .map((faq) => ({ ...faq, text: `Q: ${faq.question}\nA: ${faq.answer}`, score: relevance(`${faq.question} ${faq.answer}`, terms) }));

  const budget = faqBudgetChars();
  const total = entries.reduce((sum, faq) => sum + faq.text.length + 2, 0);
  const ranked = total <= budget
    ? entries
    : [...entries].sort((a, b) => b.score - a.score || a.order - b.order);

  const selected: typeof entries = [];
  let used = 0;
  for (const faq of ranked) {
    if (used + faq.text.length + 2 > budget) continue;
    selected.push(faq);
    used += faq.text.length + 2;
  }

  return selected.sort((a, b) => a.order - b.order).map((faq) => faq.text).join('\n\n');
}

function buildKnowledgeBlock(sources: unknown, terms: string[]): string {
  if (!Array.isArray(sources)) return '';

  const chunks: KnowledgeChunk[] = [];
  sources.forEach((source: any, sourceIndex) => {
    const status = typeof source?.status === 'string' ? source.status : 'ready';
    const content = typeof source?.content === 'string' ? source.content.replace(/\r\n/g, '\n').trim() : '';
    if (status !== 'ready' || !content) return;

    const sourceName = typeof source?.name === 'string' && source.name.trim() ? source.name.trim() : `Source ${sourceIndex + 1}`;
    splitIntoChunks(content).forEach((text, order) => {
      chunks.push({ sourceIndex, sourceName, order, text, score: relevance(text, terms) });
    });
  });

  const budget = knowledgeBudgetChars();
  const total = chunks.reduce((sum, chunk) => sum + chunk.text.length, 0);
  let selected = chunks;
  if (total > budget) {
    const ranked = [...chunks].sort(
      (a, b) => b.score - a.score || a.sourceIndex - b.sourceIndex || a.order - b.order
    );
    selected = [];
    let used = 0;
    for (const chunk of ranked) {
      if (used + chunk.text.length > budget) continue;
      selected.push(chunk);
      used += chunk.text.length;
    }
    selected.sort((a, b) => a.sourceIndex - b.sourceIndex || a.order - b.order);
  }

  const sections: string[] = [];
  let currentSource = -1;
  for (const chunk of selected) {
    if (chunk.sourceIndex !== currentSource) {
      sections.push(`### ${chunk.sourceName}`);
      currentSource = chunk.sourceIndex;
    }
    sections.push(chunk.text);
  }
  return sections.join('\n\n');
}

export function widgetInstructions(tools: unknown, legacyRules: string) {
  const review = Array.isArray(tools) && tools.some(tool => tool?.name === 'review_booking');
  return '\n\nKeep simple replies brief. For longer replies use **short headings**, short paragraphs and bullets. Suggest one useful next step when appropriate.' +
    (review ? '\nWhen the visitor wants to book, call review_booking immediately with only known details. The interactive card collects missing details and confirms. Never invent availability or claim a booking was made. For changes to existing appointments use reschedule_appointment only after confirmation.' : legacyRules);
}

/**
 * Returns the agent's system prompt followed by its FAQs and knowledge.
 * `query` only matters when the stored knowledge is larger than the budget.
 */
export function buildAgentSystemPrompt(
  config: Record<string, any> | null | undefined,
  options: { fallbackPrompt?: string; query?: string } = {}
): string {
  const basePrompt =
    (typeof config?.systemPrompt === 'string' && config.systemPrompt.trim()) ||
    options.fallbackPrompt ||
    'You are a helpful assistant.';
  const responseStyle =
  'RESPONSE STYLE\n' +
  'Use the same clear structure for every answer, regardless of topic.\n' +
  '- Start with one short, direct heading when the answer has multiple points.\n' +
  '- Use short paragraphs and concise bullets for explanations.\n' +
  '- Use numbered steps only for an actual process or sequence.\n' +
  '- Bold important labels and service names sparingly.\n' +
  '- Keep answers readable in a mobile chat bubble; avoid large blocks and repetitive text.\n' +
  '- End with one useful next-step question or action when appropriate.';

  const terms = queryTerms(options.query || '');
  const faqBlock = buildFaqBlock(config?.faqs, terms);
  const knowledgeBlock = buildKnowledgeBlock(config?.knowledgeSources, terms);
  const styledPrompt = `${basePrompt}\n\n${responseStyle}`;

  if (!faqBlock && !knowledgeBlock) return styledPrompt;

  const parts = [
    styledPrompt,
    'BUSINESS KNOWLEDGE\nUse the information below to answer questions about the business. If the answer is not covered here, say you are not sure instead of guessing.',
  ];
  if (faqBlock) parts.push(`FREQUENTLY ASKED QUESTIONS\n${faqBlock}`);
  if (knowledgeBlock) parts.push(`REFERENCE MATERIAL\n${knowledgeBlock}`);
  return parts.join('\n\n');
}

/** The customer's current message plus their previous one, used to pick relevant knowledge. */
export function buildKnowledgeQuery(message: string, history: unknown = []): string {
  const turns: Array<{ role?: string; content?: string }> = Array.isArray(history) ? history : [];
  const previous = [...turns].reverse().find((entry) => entry?.role === 'user' && typeof entry.content === 'string');
  return [message, previous?.content].filter(Boolean).join(' ');
}
