interface TelegramApiResponse {
  ok?: boolean;
  result?: {
    is_bot?: boolean;
  };
}

const TELEGRAM_API_BASE = 'https://api.telegram.org/bot';

async function callTelegramApi(
  botToken: string,
  method: string,
  payload?: Record<string, unknown>
): Promise<boolean> {
  try {
    const response = await fetch(`${TELEGRAM_API_BASE}${botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    const result = await response.json() as TelegramApiResponse;
    return response.ok && result.ok === true;
  } catch {
    return false;
  }
}

export async function validateTelegramBotToken(botToken: string): Promise<{ valid: boolean; error?: string }> {
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(botToken)) {
    return { valid: false, error: 'Invalid Telegram bot token format.' };
  }

  try {
    const response = await fetch(`${TELEGRAM_API_BASE}${botToken}/getMe`);
    const result = await response.json() as TelegramApiResponse;
    if (response.ok && result.ok === true && result.result?.is_bot === true) {
      return { valid: true };
    }
  } catch {
    return { valid: false, error: 'Could not reach Telegram to verify the bot token.' };
  }

  return { valid: false, error: 'Telegram did not accept this bot token.' };
}

export async function setTelegramWebhook(
  botToken: string,
  webhookUrl: string,
  secretToken: string
): Promise<{ success: boolean; error?: string }> {
  let url: URL;
  try {
    url = new URL(webhookUrl);
  } catch {
    return { success: false, error: 'The Telegram webhook URL is invalid.' };
  }

  if (url.protocol !== 'https:') {
    return { success: false, error: 'Telegram webhooks require a public HTTPS URL.' };
  }
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(secretToken)) {
    return { success: false, error: 'The Telegram webhook secret is invalid.' };
  }

  const success = await callTelegramApi(botToken, 'setWebhook', {
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ['message', 'edited_message', 'channel_post'],
  });
  return success
    ? { success: true }
    : { success: false, error: 'Telegram could not register the webhook. Verify the bot token and public HTTPS URL, then retry.' };
}

export async function deleteTelegramWebhook(botToken: string): Promise<{ success: boolean; error?: string }> {
  const success = await callTelegramApi(botToken, 'deleteWebhook', { drop_pending_updates: false });
  return success
    ? { success: true }
    : { success: false, error: 'Telegram could not remove the webhook. The channel was left connected.' };
}
