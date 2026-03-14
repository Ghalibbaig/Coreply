import test from 'node:test';
import assert from 'node:assert/strict';
import outboundRouter from '../routes/outbound.js';

function hasRoute(path: string, method: string): boolean {
  const stack = (outboundRouter as any).stack || [];
  return stack.some((layer: any) => {
    if (!layer.route) return false;
    return layer.route.path === path && Boolean(layer.route.methods?.[method]);
  });
}

test('outbound router exposes campaign CRUD and call actions', () => {
  assert.equal(hasRoute('/campaigns', 'get'), true);
  assert.equal(hasRoute('/campaigns', 'post'), true);
  assert.equal(hasRoute('/campaigns/:id', 'patch'), true);
  assert.equal(hasRoute('/campaigns/:id/status', 'post'), true);
  assert.equal(hasRoute('/campaigns/:id/leads/import', 'post'), true);
  assert.equal(hasRoute('/campaigns/:id/leads', 'get'), true);
  assert.equal(hasRoute('/campaigns/:id/leads/export', 'get'), true);
  assert.equal(hasRoute('/campaigns/:id/call-next', 'post'), true);
  assert.equal(hasRoute('/campaigns/:id/call-batch', 'post'), true);
  assert.equal(hasRoute('/campaigns/:id/stats', 'get'), true);
});
