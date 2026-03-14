import test from 'node:test';
import assert from 'node:assert/strict';
import webhooksRouter from '../routes/webhooks.js';

function hasRoute(path: string, method: string): boolean {
  const stack = (webhooksRouter as any).stack || [];
  return stack.some((layer: any) => {
    if (!layer.route) return false;
    return layer.route.path === path && Boolean(layer.route.methods?.[method]);
  });
}

test('webhooks router exposes signed verification and callback endpoints', () => {
  assert.equal(hasRoute('/:workspace_id/:channel_type/:token', 'get'), true);
  assert.equal(hasRoute('/:workspace_id/:channel_type/:token', 'post'), true);
});