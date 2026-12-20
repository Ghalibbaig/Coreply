import test from 'node:test';
import assert from 'node:assert/strict';
import adminRouter from '../routes/admin.js';

const stack = (adminRouter as any).stack || [];

function hasRoute(path: string, method: string): boolean {
  return stack.some((layer: any) =>
    layer.route?.path === path && Boolean(layer.route.methods?.[method])
  );
}

test('admin user management routes are registered', () => {
  assert.equal(hasRoute('/users', 'get'), true);
  assert.equal(hasRoute('/users/invite', 'post'), true);
  assert.equal(hasRoute('/users/:userId/block', 'post'), true);
  assert.equal(hasRoute('/users/:userId', 'delete'), true);
});

test('admin user management routes require a verified token and administrator role', () => {
  assert.equal(stack.some((layer: any) => layer.name === 'verifyAuthTokenOnly'), true);
  assert.equal(stack.some((layer: any) => layer.name === 'requireAdmin'), true);
});
