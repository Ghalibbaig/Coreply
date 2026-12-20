import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAgentSystemPrompt, buildKnowledgeQuery, widgetInstructions } from '../services/agentPrompt.js';

test('interactive clients request review instead of executing the legacy booking tool', () => {
  const legacy = 'Call book_appointment';
  const interactive = widgetInstructions([{ name: 'review_booking' }], legacy);
  assert.match(interactive, /review_booking/);
  assert.doesNotMatch(interactive, /book_appointment/);
  assert.match(widgetInstructions([{ name: 'book_appointment' }], legacy), /book_appointment/);
});

test('returns the system prompt unchanged when the agent has no knowledge', () => {
  assert.equal(buildAgentSystemPrompt({ systemPrompt: 'Be brief.' }), 'Be brief.');
  assert.equal(buildAgentSystemPrompt(null, { fallbackPrompt: 'Fallback.' }), 'Fallback.');
});

test('adds ready knowledge sources and complete FAQs, and skips unusable ones', () => {
  const prompt = buildAgentSystemPrompt({
    systemPrompt: 'Be brief.',
    knowledgeSources: [
      { name: 'Pricing page', status: 'ready', content: 'Deep cleaning costs RM 250.' },
      { name: 'Still importing', status: 'loading', content: 'Half a page' },
      { name: 'Broken link', status: 'error', content: 'Should not appear' },
      { name: 'Empty', status: 'ready', content: '   ' },
    ],
    faqs: [
      { question: 'Do you work on Sundays?', answer: 'Yes, 9am to 1pm.' },
      { question: 'No answer yet', answer: '' },
    ],
  });

  assert.ok(prompt.startsWith('Be brief.'));
  assert.ok(prompt.includes('### Pricing page'));
  assert.ok(prompt.includes('Deep cleaning costs RM 250.'));
  assert.ok(prompt.includes('Q: Do you work on Sundays?\nA: Yes, 9am to 1pm.'));
  assert.ok(!prompt.includes('Half a page'));
  assert.ok(!prompt.includes('Should not appear'));
  assert.ok(!prompt.includes('No answer yet'));
  assert.ok(!prompt.includes('### Empty'));
});

test('keeps the passage that matches the question when knowledge exceeds the budget', () => {
  const filler = Array.from({ length: 30 }, (_, index) => `Filler paragraph ${index}. ${'lorem ipsum dolor sit amet '.repeat(30)}`);
  const content = [...filler, 'Our refund policy allows cancellation within 14 days.'].join('\n\n');

  const prompt = buildAgentSystemPrompt(
    { systemPrompt: 'Be brief.', knowledgeSources: [{ name: 'Site', status: 'ready', content }] },
    { query: 'What is your refund policy?' }
  );

  assert.ok(content.length > 12000);
  assert.ok(prompt.includes('refund policy allows cancellation within 14 days'));
  assert.ok(prompt.length < content.length);
});

test('knowledge query combines the current message with the previous customer message', () => {
  const query = buildKnowledgeQuery('and the price?', [
    { role: 'user', content: 'Tell me about deep cleaning' },
    { role: 'assistant', content: 'Sure.' },
  ]);
  assert.equal(query, 'and the price? Tell me about deep cleaning');
});
