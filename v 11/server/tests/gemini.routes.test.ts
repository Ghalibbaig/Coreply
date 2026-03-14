import test from 'node:test';
import assert from 'node:assert/strict';
import geminiRouter from '../routes/gemini.js';

function hasRoute(path: string, method: string): boolean {
  const stack = (geminiRouter as any).stack || [];
  return stack.some((layer: any) => {
    if (!layer.route) return false;
    return layer.route.path === path && Boolean(layer.route.methods?.[method]);
  });
}

test('gemini router exposes voice-turn endpoint', () => {
  assert.equal(hasRoute('/voice-turn', 'post'), true);
});
