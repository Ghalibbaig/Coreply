import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProviderAlias, resolveChannelConfigType } from '../services/messageRouting.js';

test('normalizeProviderAlias maps channel variants to canonical providers', () => {
  assert.equal(normalizeProviderAlias('whatsapp_twilio'), 'whatsapp');
  assert.equal(normalizeProviderAlias('facebook_messenger'), 'facebook');
  assert.equal(normalizeProviderAlias('instagram_messaging'), 'instagram');
  assert.equal(normalizeProviderAlias('telegram_bot'), 'telegram_bot');
});

test('resolveChannelConfigType returns expected modern config preference order', () => {
  assert.deepEqual(resolveChannelConfigType('whatsapp'), ['whatsapp_twilio', 'whatsapp_business_api']);
  assert.deepEqual(resolveChannelConfigType('facebook'), ['facebook_messenger']);
  assert.deepEqual(resolveChannelConfigType('instagram'), ['instagram_messaging']);
  assert.deepEqual(resolveChannelConfigType('telegram_bot'), ['telegram_bot']);
  assert.deepEqual(resolveChannelConfigType('tiktok'), []);
});
