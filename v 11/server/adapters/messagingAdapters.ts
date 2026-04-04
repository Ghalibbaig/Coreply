import twilio from 'twilio';

/**
 * Twilio WhatsApp Integration Adapter
 * Handles sending/receiving WhatsApp messages via Twilio
 */

interface TwilioConfig {
  accountSid: string;
  authToken: string;
  phoneNumber: string; // Twilio-provided WhatsApp sender number
}

interface WhatsAppMessage {
  to: string; // Recipient phone number (E.164 format: +1234567890)
  body: string;
  mediaUrl?: string;
}

export class TwilioWhatsAppAdapter {
  private config: TwilioConfig;

  constructor(config: TwilioConfig) {
    this.config = config;
    if (!config.accountSid || !config.authToken || !config.phoneNumber) {
      throw new Error('Missing Twilio configuration');
    }
  }

  /**
   * Send WhatsApp message via Twilio
   */
  async sendMessage(message: WhatsAppMessage): Promise<{ 
    success: boolean; 
    messageSid?: string; 
    error?: string 
  }> {
    try {
      // Using Twilio SDK (requires: npm install twilio)
      const client = twilio(this.config.accountSid, this.config.authToken);

      const body = message.mediaUrl
        ? {
            from: `whatsapp:${this.config.phoneNumber}`,
            to: `whatsapp:${message.to}`,
            body: message.body,
            mediaUrl: [message.mediaUrl],
          }
        : {
            from: `whatsapp:${this.config.phoneNumber}`,
            to: `whatsapp:${message.to}`,
            body: message.body,
          };

      const result = await client.messages.create(body);

      return {
        success: true,
        messageSid: result.sid,
      };
    } catch (error: any) {
      console.error('Twilio send error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Verify webhook signature (security)
   */
  verifyWebhookSignature(
    body: string,
    signature: string,
    url: string
  ): boolean {
    try {
      return twilio.validateRequest(
        this.config.authToken,
        signature,
        url,
        body as any
      );
    } catch (error) {
      console.error('Signature verification failed:', error);
      return false;
    }
  }

  /**
   * Parse incoming WhatsApp webhook message
   */
  parseIncomingMessage(data: any): {
    from: string;
    body: string;
    mediaUrl?: string;
  } | null {
    try {
      return {
        from: data.From?.replace('whatsapp:', ''),
        body: data.Body,
        mediaUrl: data.MediaUrl0,
      };
    } catch (error) {
      console.error('Parse error:', error);
      return null;
    }
  }
}

/**
 * Facebook Messenger Adapter
 */
export class FacebookMessengerAdapter {
  private pageAccessToken: string;
  private verifyToken: string;

  constructor(pageAccessToken: string, verifyToken: string) {
    this.pageAccessToken = pageAccessToken;
    this.verifyToken = verifyToken;
  }

  /**
   * Send Facebook message
   */
  async sendMessage(
    recipientId: string,
    message: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('https://graph.facebook.com/v18.0/me/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: message },
          access_token: this.pageAccessToken,
        }),
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Verify webhook URL
   */
  verifyWebhook(mode: string, token: string, challenge: string): string | null {
    if (mode === 'subscribe' && token === this.verifyToken) {
      return challenge;
    }
    return null;
  }

  /**
   * Parse incoming Facebook webhook
   */
  parseIncomingMessage(data: any): {
    from: string;
    body: string;
  } | null {
    try {
      const entry = data.entry?.[0];
      const message = entry?.messaging?.[0];

      if (message?.message?.text) {
        return {
          from: message.sender.id,
          body: message.message.text,
        };
      }
      return null;
    } catch (error) {
      console.error('Parse error:', error);
      return null;
    }
  }
}

/**
 * Instagram Messaging Adapter
 */
export class InstagramMessagingAdapter {
  private pageAccessToken: string;

  constructor(pageAccessToken: string) {
    this.pageAccessToken = pageAccessToken;
  }

  /**
   * Send Instagram message
   */
  async sendMessage(
    recipientId: string,
    message: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(
        `https://graph.instagram.com/v18.0/me/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient: { id: recipientId },
            message: { text: message },
            access_token: this.pageAccessToken,
          }),
        }
      );

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// TwilioSMSAdapter
// ─────────────────────────────────────────────────────────────────────────────
export class TwilioSMSAdapter {
  private accountSid: string;
  private authToken: string;
  private fromNumber: string;

  constructor(credentials: { accountSid: string; authToken: string; phoneNumber: string }) {
    this.accountSid = credentials.accountSid;
    this.authToken  = credentials.authToken;
    this.fromNumber = credentials.phoneNumber;
  }

  async sendMessage(to: string, body: string): Promise<{ success: boolean; error?: string }> {
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`;
      const params = new URLSearchParams({
        To:   to,
        From: this.fromNumber,
        Body: body,
      });

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const err: any = await response.json();
        return { success: false, error: err.message || `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// TelegramBotAdapter
// ─────────────────────────────────────────────────────────────────────────────
export class TelegramBotAdapter {
  private botToken: string;
  private static BASE = 'https://api.telegram.org/bot';

  constructor(credentials: { bot_token: string }) {
    this.botToken = credentials.bot_token;
  }

  async sendMessage(chatId: string | number, text: string): Promise<{ success: boolean; error?: string }> {
    try {
      const url = `${TelegramBotAdapter.BASE}${this.botToken}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
      });

      if (!response.ok) {
        const err: any = await response.json();
        return { success: false, error: err.description || `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}
