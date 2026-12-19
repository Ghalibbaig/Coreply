import test from 'node:test';
import assert from 'node:assert/strict';
import channelsRouter from '../routes/channels.js';

function hasRoute(path: string, method: string): boolean {
  const stack = (channelsRouter as any).stack || [];
  return stack.some((layer: any) => {
    if (!layer.route) return false;
    return layer.route.path === path && Boolean(layer.route.methods?.[method]);
  });
}

test('channels router exposes POST bootstrap for Meta OAuth and removes insecure GET bootstrap', () => {
  assert.equal(hasRoute('/oauth/meta/start', 'post'), true);
  assert.equal(hasRoute('/oauth/meta/start', 'get'), false);
  assert.equal(hasRoute('/oauth/meta/callback', 'get'), true);
  assert.equal(hasRoute('/oauth/google/start', 'post'), true);
  assert.equal(hasRoute('/oauth/google/callback', 'get'), true);
});