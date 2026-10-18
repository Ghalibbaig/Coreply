import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteTelegramWebhook, setTelegramWebhook, validateTelegramBotToken } from '../services/telegramBotApi.js';

test('validateTelegramBotToken verifies bot tokens without returning upstream details', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({ ok: true, result: { is_bot: true } }), { status: 200 });
  }) as typeof fetch;

  try {
    assert.deepEqual(await validateTelegramBotToken('123456:abcdefghijklmnop'), { valid: true });
    assert.equal(requestUrl, 'https://api.telegram.org/bot123456:abcdefghijklmnop/getMe');
    assert.deepEqual(await validateTelegramBotToken('not-a-token'), {
      valid: false,
      error: 'Invalid Telegram bot token format.',
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('setTelegramWebhook and deleteTelegramWebhook use Telegram protected webhook APIs', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; body?: Record<string, unknown> }> = [];
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    requests.push({
      url: String(input),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) as Record<string, unknown> : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const token = '123456:abcdefghijklmnop';
    const secret = 'a'.repeat(64);
    assert.deepEqual(
      await setTelegramWebhook(token, 'https://api.coreply.my/api/webhooks/workspace/telegram_bot/path-token', secret),
      { success: true }
    );
    assert.deepEqual(await deleteTelegramWebhook(token), { success: true });
    assert.equal(requests[0].url, `https://api.telegram.org/bot${token}/setWebhook`);
    assert.equal(requests[0].body?.secret_token, secret);
    assert.deepEqual(requests[0].body?.allowed_updates, ['message', 'edited_message', 'channel_post']);
    assert.equal(requests[1].url, `https://api.telegram.org/bot${token}/deleteWebhook`);
    assert.equal(requests[1].body?.drop_pending_updates, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('setTelegramWebhook rejects non-HTTPS URLs and malformed secrets before making requests', async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async () => {
    requestCount += 1;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    assert.equal((await setTelegramWebhook('123456:abcdefghijklmnop', 'http://coreply.my/hook', 'secret')).success, false);
    assert.equal((await setTelegramWebhook('123456:abcdefghijklmnop', 'https://coreply.my/hook', 'invalid secret')).success, false);
    assert.equal(requestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
