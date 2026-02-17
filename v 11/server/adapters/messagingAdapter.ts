import { ChannelKeyManager, ChannelType, ChannelCredentials } from '../services/channelKeyManager.js';
import type {
  WhatsAppBusinessAPICredentials,
  WhatsAppTwilioCredentials,
  FacebookMessengerCredentials,
  InstagramMessagingCredentials,
  TwilioSMSCredentials
} from '../services/channelKeyManager.js';

// ============================================================================
// UNIFIED MESSAGING ADAPTER - BYOC (Bring Your Own Credentials)
// ============================================================================
// Send/receive messages across all channels using user's own credentials
// Platform pays $0 for messaging infrastructure
// ============================================================================

export interface MessagePayload {
  to: string;
  text?: string;
  media?: {
    url: string;
    type: 'image' | 'video' | 'audio' | 'document';
    caption?: string;
  };
  buttons?: Array<{
    id: string;
    title: string;
  }>;
  template?: {
    name: string;
    language: string;
    components: any[];
  };
}

export interface MessageResponse {
  success: boolean;
  message_id?: string;
  error?: string;
  channel: ChannelType;
  timestamp: string;
}

export interface IncomingMessage {
  from: string;
  to: string;
  text?: string;
  media?: {
    url: string;
    type: string;
    mime_type?: string;
  };
  timestamp: string;
  message_id: string;
  channel: ChannelType;
  workspace_id: string;
}

export class MessagingAdapter {
  // ============================================================================
  // UNIFIED SEND MESSAGE
  // ============================================================================

  static async sendMessage(
    workspaceId: string,
    channelType: ChannelType,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      // Get channel configuration
      const config = await ChannelKeyManager.getChannelConfig(workspaceId, channelType);
      if (!config) {
        return {
          success: false,
          error: `Channel ${channelType} not configured for workspace`,
          channel: channelType,
          timestamp: new Date().toISOString()
        };
      }

      // Route to appropriate channel
      switch (channelType) {
        case 'whatsapp_business_api':
          return await this.sendWhatsAppBusinessAPI(
            config.credentials as WhatsAppBusinessAPICredentials,
            payload
          );
        
        case 'whatsapp_twilio':
          return await this.sendWhatsAppTwilio(
            config.credentials as WhatsAppTwilioCredentials,
            payload
          );
        
        case 'facebook_messenger':
          return await this.sendFacebookMessenger(
            config.credentials as FacebookMessengerCredentials,
            payload
          );
        
        case 'instagram_messaging':
          return await this.sendInstagram(
            config.credentials as InstagramMessagingCredentials,
            payload
          );
        
        case 'twilio_sms':
          return await this.sendTwilioSMS(
            config.credentials as TwilioSMSCredentials,
            payload
          );
        
        default:
          return {
            success: false,
            error: `Unsupported channel type: ${channelType}`,
            channel: channelType,
            timestamp: new Date().toISOString()
          };
      }
    } catch (error) {
      console.error(`Error sending message via ${channelType}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: channelType,
        timestamp: new Date().toISOString()
      };
    }
  }

  // ============================================================================
  // WHATSAPP BUSINESS API (Meta Direct)
  // ============================================================================

  private static async sendWhatsAppBusinessAPI(
    credentials: WhatsAppBusinessAPICredentials,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      const url = `https://graph.facebook.com/v18.0/${credentials.phone_number_id}/messages`;
      
      // Build message object
      const messageBody: any = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: payload.to
      };

      // Text message
      if (payload.text && !payload.media && !payload.template) {
        messageBody.type = 'text';
        messageBody.text = { body: payload.text };
      }

      // Media message
      if (payload.media) {
        messageBody.type = payload.media.type;
        messageBody[payload.media.type] = {
          link: payload.media.url,
          caption: payload.media.caption
        };
      }

      // Template message
      if (payload.template) {
        messageBody.type = 'template';
        messageBody.template = payload.template;
      }

      // Interactive buttons
      if (payload.buttons && payload.text) {
        messageBody.type = 'interactive';
        messageBody.interactive = {
          type: 'button',
          body: { text: payload.text },
          action: {
            buttons: payload.buttons.map((btn, idx) => ({
              type: 'reply',
              reply: {
                id: btn.id,
                title: btn.title.substring(0, 20) // Max 20 chars
              }
            }))
          }
        };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${credentials.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messageBody)
      });

      const result: any = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: result.error?.message || 'Failed to send WhatsApp message',
          channel: 'whatsapp_business_api',
          timestamp: new Date().toISOString()
        };
      }

      return {
        success: true,
        message_id: result.messages[0].id,
        channel: 'whatsapp_business_api',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: 'whatsapp_business_api',
        timestamp: new Date().toISOString()
      };
    }
  }

  // ============================================================================
  // WHATSAPP VIA TWILIO
  // ============================================================================

  private static async sendWhatsAppTwilio(
    credentials: WhatsAppTwilioCredentials,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      const auth = Buffer.from(`${credentials.account_sid}:${credentials.auth_token}`).toString('base64');
      const url = `https://api.twilio.com/2010-04-01/Accounts/${credentials.account_sid}/Messages.json`;

      const formData = new URLSearchParams();
      formData.append('From', credentials.phone_number); // whatsapp:+1234567890
      formData.append('To', `whatsapp:${payload.to}`);
      
      if (payload.text) {
        formData.append('Body', payload.text);
      }

      if (payload.media) {
        formData.append('MediaUrl', payload.media.url);
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData
      });

      const result: any = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: result.message || 'Failed to send Twilio WhatsApp message',
          channel: 'whatsapp_twilio',
          timestamp: new Date().toISOString()
        };
      }

      return {
        success: true,
        message_id: result.sid,
        channel: 'whatsapp_twilio',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: 'whatsapp_twilio',
        timestamp: new Date().toISOString()
      };
    }
  }

  // ============================================================================
  // FACEBOOK MESSENGER
  // ============================================================================

  private static async sendFacebookMessenger(
    credentials: FacebookMessengerCredentials,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      const url = `https://graph.facebook.com/v18.0/me/messages?access_token=${credentials.page_access_token}`;

      const messageBody: any = {
        recipient: { id: payload.to },
        messaging_type: 'RESPONSE'
      };

      // Text message
      if (payload.text && !payload.media) {
        messageBody.message = { text: payload.text };
      }

      // Media message
      if (payload.media) {
        messageBody.message = {
          attachment: {
            type: payload.media.type,
            payload: {
              url: payload.media.url,
              is_reusable: true
            }
          }
        };
      }

      // Quick replies (buttons)
      if (payload.buttons && payload.text) {
        messageBody.message = {
          text: payload.text,
          quick_replies: payload.buttons.map(btn => ({
            content_type: 'text',
            title: btn.title,
            payload: btn.id
          }))
        };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messageBody)
      });

      const result: any = await response.json();

      if (!response.ok || result.error) {
        return {
          success: false,
          error: result.error?.message || 'Failed to send Facebook Messenger message',
          channel: 'facebook_messenger',
          timestamp: new Date().toISOString()
        };
      }

      return {
        success: true,
        message_id: result.message_id,
        channel: 'facebook_messenger',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: 'facebook_messenger',
        timestamp: new Date().toISOString()
      };
    }
  }

  // ============================================================================
  // INSTAGRAM MESSAGING
  // ============================================================================

  private static async sendInstagram(
    credentials: InstagramMessagingCredentials,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      const url = `https://graph.facebook.com/v18.0/me/messages?access_token=${credentials.page_access_token}`;

      const messageBody: any = {
        recipient: { id: payload.to }
      };

      // Text message
      if (payload.text && !payload.media) {
        messageBody.message = { text: payload.text };
      }

      // Media message
      if (payload.media) {
        messageBody.message = {
          attachment: {
            type: payload.media.type,
            payload: {
              url: payload.media.url,
              is_reusable: true
            }
          }
        };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messageBody)
      });

      const result: any = await response.json();

      if (!response.ok || result.error) {
        return {
          success: false,
          error: result.error?.message || 'Failed to send Instagram message',
          channel: 'instagram_messaging',
          timestamp: new Date().toISOString()
        };
      }

      return {
        success: true,
        message_id: result.message_id,
        channel: 'instagram_messaging',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: 'instagram_messaging',
        timestamp: new Date().toISOString()
      };
    }
  }

  // ============================================================================
  // TWILIO SMS
  // ============================================================================

  private static async sendTwilioSMS(
    credentials: TwilioSMSCredentials,
    payload: MessagePayload
  ): Promise<MessageResponse> {
    try {
      const auth = Buffer.from(`${credentials.account_sid}:${credentials.auth_token}`).toString('base64');
      const url = `https://api.twilio.com/2010-04-01/Accounts/${credentials.account_sid}/Messages.json`;

      const formData = new URLSearchParams();
      formData.append('From', credentials.phone_number);
      formData.append('To', payload.to);
      
      if (payload.text) {
        formData.append('Body', payload.text);
      }

      if (payload.media) {
        formData.append('MediaUrl', payload.media.url);
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData
      });

      const result: any = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: result.message || 'Failed to send SMS',
          channel: 'twilio_sms',
          timestamp: new Date().toISOString()
        };
      }

      return {
        success: true,
        message_id: result.sid,
        channel: 'twilio_sms',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        channel: 'twilio_sms',
        timestamp: new Date().toISOString()
      };
    }
  }
}
