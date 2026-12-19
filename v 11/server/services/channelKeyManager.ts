import crypto from 'crypto';
import { getSupabase } from '../lib/supabase.js';
import { validateTelegramBotToken } from './telegramBotApi.js';

// ============================================================================
// CHANNEL KEY MANAGER - BYOC (Bring Your Own Credentials)
// ============================================================================
// Securely manages user's messaging channel credentials with AES-256-GCM encryption
// Supports: WhatsApp, Facebook, Instagram, Twilio SMS/Voice
// Business Model: Users bring their own credentials → Platform pays $0 for messaging
// ============================================================================

let ENCRYPTION_KEY_BUFFER: Buffer | null = null;

function getEncryptionKeyBuffer(): Buffer {
  if (!ENCRYPTION_KEY_BUFFER) {
    const ENCRYPTION_KEY = process.env.CHANNEL_KEY_ENCRYPTION_SECRET;
    
    if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length !== 64) {
      throw new Error(
        'CHANNEL_KEY_ENCRYPTION_SECRET must be a 64-character hex string (32 bytes). ' +
        'Generate with: openssl rand -hex 32'
      );
    }
    
    ENCRYPTION_KEY_BUFFER = Buffer.from(ENCRYPTION_KEY, 'hex');
  }
  
  return ENCRYPTION_KEY_BUFFER;
}

export type ChannelType = 
  | 'whatsapp_business_api'
  | 'whatsapp_twilio'
  | 'whatsapp_360dialog'
  | 'whatsapp_messagebird'
  | 'facebook_messenger'
  | 'instagram_messaging'
  | 'twilio_sms'
  | 'twilio_voice'
  | 'telegram_bot'
  | 'google_sheets'
  | 'google_calendar'
  | 'slack_webhook'
  | 'shopify'
  | 'woocommerce';

export type VoiceProvider = 'twilio' | 'bland_ai' | 'vapi' | 'retell_ai';

// Channel credential types
export interface WhatsAppBusinessAPICredentials {
  access_token: string;
  phone_number_id: string;
  business_account_id: string;
  webhook_verify_token: string;
}

export interface WhatsAppTwilioCredentials {
  account_sid: string;
  auth_token: string;
  phone_number: string; // Format: whatsapp:+1234567890
}

export interface WhatsApp360DialogCredentials {
  api_key: string;
  client_id: string;
  phone_number: string;
}

export interface WhatsAppMessageBirdCredentials {
  access_key: string;
  channel_id: string;
  phone_number: string;
}

export interface FacebookMessengerCredentials {
  page_access_token: string;
  app_id: string;
  app_secret: string;
  page_id: string;
  verify_token: string;
}

export interface InstagramMessagingCredentials {
  page_access_token: string;
  instagram_account_id: string;
  page_id: string;
}

export interface TwilioSMSCredentials {
  account_sid: string;
  auth_token: string;
  phone_number: string;
}

export interface TwilioVoiceCredentials {
  account_sid: string;
  auth_token: string;
  twiml_app_sid: string;
  phone_numbers: string[];
}

export interface TelegramBotCredentials {
  bot_token: string;
  bot_username?: string;
  webhook_secret?: string;
}

export interface GoogleSheetsCredentials {
  webhookUrl?: string;
  serviceAccountJson?: Record<string, any>;
  spreadsheetId?: string;
  sheetName?: string;
}

export interface GoogleCalendarCredentials {
  webhookUrl?: string;
}

export interface SlackWebhookCredentials {
  webhookUrl: string;
}

export interface ShopifyCredentials {
  shopUrl: string;
  accessToken: string;
}

export interface WooCommerceCredentials {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
}

export interface BlandAICredentials {
  api_key: string;
  phone_number: string;
  voice_id?: string;
}

export interface VapiCredentials {
  api_key: string;
  assistant_id: string;
  phone_number: string;
}

export interface RetellAICredentials {
  api_key: string;
  agent_id: string;
  phone_number: string;
}

export interface GoogleWorkspaceCredentials {
  refresh_token: string;
  email?: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  calendarId?: string;
  webhookUrl?: string;
  serviceAccountJson?: string;
  sheetName?: string;
}

export type ChannelCredentials = 
  | WhatsAppBusinessAPICredentials
  | WhatsAppTwilioCredentials
  | WhatsApp360DialogCredentials
  | WhatsAppMessageBirdCredentials
  | FacebookMessengerCredentials
  | InstagramMessagingCredentials
  | TwilioSMSCredentials
  | TwilioVoiceCredentials
  | TelegramBotCredentials
  | GoogleWorkspaceCredentials;

export type VoiceCredentials =
  | TwilioVoiceCredentials
  | BlandAICredentials
  | VapiCredentials
  | RetellAICredentials;

export interface ChannelConfig {
  id: string;
  workspace_id: string;
  channel_type: ChannelType;
  display_name: string;
  phone_number?: string;
  webhook_url?: string;
  is_active: boolean;
  is_verified: boolean;
  credentials: ChannelCredentials;
  config_metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface VoiceSettings {
  id: string;
  workspace_id: string;
  voice_provider: VoiceProvider;
  credentials: VoiceCredentials;
  voice_settings: {
    voice_language?: string;
    voice_gender?: string;
    voice_speed?: number;
    voice_pitch?: number;
    enable_interrupt?: boolean;
    enable_transcription?: boolean;
    enable_recording?: boolean;
    silence_timeout_ms?: number;
    max_call_duration_minutes?: number;
  };
  greeting_message?: string;
  system_prompt?: string;
  forward_to_human_number?: string;
  business_hours?: Record<string, any>;
  is_active: boolean;
}

export class ChannelKeyManager {
  // ============================================================================
  // ENCRYPTION / DECRYPTION (AES-256-GCM)
  // ============================================================================

  private static encrypt(text: string): string {
    const keyBuffer = getEncryptionKeyBuffer();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      keyBuffer,
      iv
    );

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:encryptedData
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }

  private static decrypt(encryptedData: string): string {
    const keyBuffer = getEncryptionKeyBuffer();
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }

    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      keyBuffer,
      iv
    );
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  // ============================================================================
  // CHANNEL CONFIGURATION MANAGEMENT
  // ============================================================================

  static async saveChannelConfig(
    workspaceId: string,
    channelType: ChannelType,
    displayName: string,
    credentials: ChannelCredentials,
    phoneNumber?: string,
    configMetadata?: Record<string, any>,
    providedWebhookToken?: string
  ): Promise<{ success: boolean; error?: string; config?: ChannelConfig }> {
    try {
      const supabase = getSupabase();
      // Validate credentials first
      const validation = await this.validateChannelCredentials(channelType, credentials);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Encrypt credentials
      const credentialsEncrypted = this.encrypt(JSON.stringify(credentials));

      // Generate unique webhook URL
      const webhookToken = providedWebhookToken || crypto.randomBytes(32).toString('hex');
      const webhookUrl = `${process.env.BASE_URL}/api/webhooks/${workspaceId}/${channelType}/${webhookToken}`;

      // Save to database
      const { data, error } = await supabase
        .from('workspace_channel_configs')
        .upsert({
          workspace_id: workspaceId,
          channel_type: channelType,
          display_name: displayName,
          credentials_encrypted: credentialsEncrypted,
          phone_number: phoneNumber,
          webhook_url: webhookUrl,
          is_active: true,
          is_verified: false,
          config_metadata: configMetadata || {},
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'workspace_id,channel_type,phone_number'
        })
        .select()
        .single();

      if (error) {
        console.error('Error saving channel config:', error);
        return { success: false, error: error.message };
      }

      // Return config (with decrypted credentials for immediate use)
      return {
        success: true,
        config: {
          ...data,
          credentials
        }
      };
    } catch (error) {
      console.error('Error in saveChannelConfig:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async getChannelConfig(
    workspaceId: string,
    channelType: ChannelType
  ): Promise<ChannelConfig | null> {
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('workspace_channel_configs')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('channel_type', channelType)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        return null;
      }

      // Decrypt credentials (only in memory, never logged)
      const credentials = JSON.parse(this.decrypt(data.credentials_encrypted));

      return {
        ...data,
        credentials
      };
    } catch (error) {
      console.error('Error getting channel config:', error);
      return null;
    }
  }

  static async getChannelConfigByWebhook(webhookUrl: string): Promise<ChannelConfig | null> {
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('workspace_channel_configs')
        .select('*')
        .eq('webhook_url', webhookUrl)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        return null;
      }

      const credentials = JSON.parse(this.decrypt(data.credentials_encrypted));

      return {
        ...data,
        credentials
      };
    } catch (error) {
      console.error('Error getting channel config by webhook:', error);
      return null;
    }
  }

  static async listChannelConfigs(workspaceId: string): Promise<ChannelConfig[]> {
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('workspace_channel_configs')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (error || !data) {
        return [];
      }

      // Return configs with decrypted credentials
      return data.map((config: any) => ({
        ...config,
        credentials: JSON.parse(this.decrypt(config.credentials_encrypted))
      }));
    } catch (error) {
      console.error('Error listing channel configs:', error);
      return [];
    }
  }

  static async deleteChannelConfig(
    workspaceId: string,
    channelType: ChannelType
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const supabase = getSupabase();
      const { error } = await supabase
        .from('workspace_channel_configs')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('channel_type', channelType);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // ============================================================================
  // CREDENTIAL VALIDATION
  // ============================================================================

  static async validateChannelCredentials(
    channelType: ChannelType,
    credentials: ChannelCredentials
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      switch (channelType) {
        case 'whatsapp_business_api':
          return await this.validateWhatsAppBusinessAPI(credentials as WhatsAppBusinessAPICredentials);
        
        case 'whatsapp_twilio':
          return await this.validateTwilioWhatsApp(credentials as WhatsAppTwilioCredentials);
        
        case 'facebook_messenger':
          return await this.validateFacebookMessenger(credentials as FacebookMessengerCredentials);
        
        case 'instagram_messaging':
          return await this.validateInstagram(credentials as InstagramMessagingCredentials);
        
        case 'twilio_sms':
        case 'twilio_voice':
          return await this.validateTwilio(credentials as TwilioSMSCredentials);

        case 'telegram_bot':
          return await validateTelegramBotToken((credentials as TelegramBotCredentials).bot_token);
        
        default:
          return { valid: true }; // Skip validation for other providers
      }
    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : 'Validation failed'
      };
    }
  }

  private static async validateWhatsAppBusinessAPI(
    creds: WhatsAppBusinessAPICredentials
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      // Test with Meta Graph API - Get phone number details
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${creds.phone_number_id}`,
        {
          headers: {
            'Authorization': `Bearer ${creds.access_token}`
          }
        }
      );

      if (!response.ok) {
        const error: any = await response.json();
        return { valid: false, error: error.error?.message || 'Invalid WhatsApp credentials' };
      }

      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: 'Failed to validate WhatsApp Business API credentials' };
    }
  }

  private static async validateTwilioWhatsApp(
    creds: WhatsAppTwilioCredentials
  ): Promise<{ valid: boolean; error?: string }> {
    return this.validateTwilio(creds);
  }

  private static async validateTwilio(
    creds: TwilioSMSCredentials | WhatsAppTwilioCredentials
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      // Test with Twilio API - Fetch account details
      const auth = Buffer.from(`${creds.account_sid}:${creds.auth_token}`).toString('base64');
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${creds.account_sid}.json`,
        {
          headers: {
            'Authorization': `Basic ${auth}`
          }
        }
      );

      if (!response.ok) {
        return { valid: false, error: 'Invalid Twilio credentials' };
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, error: 'Failed to validate Twilio credentials' };
    }
  }

  private static async validateFacebookMessenger(
    creds: FacebookMessengerCredentials
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      // Test with Facebook Graph API
      const response = await fetch(
        `https://graph.facebook.com/v18.0/me?access_token=${creds.page_access_token}`
      );

      if (!response.ok) {
        const error: any = await response.json();
        return { valid: false, error: error.error?.message || 'Invalid Facebook credentials' };
      }

      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: 'Failed to validate Facebook Messenger credentials' };
    }
  }

  private static async validateInstagram(
    creds: InstagramMessagingCredentials
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      // Test with Instagram Graph API
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${creds.instagram_account_id}?fields=id,username&access_token=${creds.page_access_token}`
      );

      if (!response.ok) {
        const error: any = await response.json();
        return { valid: false, error: error.error?.message || 'Invalid Instagram credentials' };
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, error: 'Failed to validate Instagram credentials' };
    }
  }

  // ============================================================================
  // VOICE SETTINGS MANAGEMENT
  // ============================================================================

  static async saveVoiceSettings(
    workspaceId: string,
    voiceProvider: VoiceProvider,
    credentials?: VoiceCredentials,
    voiceSettings?: VoiceSettings['voice_settings'],
    greetingMessage?: string,
    systemPrompt?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const supabase = getSupabase();
      let credentialsEncrypted: string | null = null;

      if (credentials) {
        credentialsEncrypted = this.encrypt(JSON.stringify(credentials));
      } else {
        const { data: existingConfig } = await supabase
          .from('workspace_voice_settings')
          .select('voice_credentials_encrypted')
          .eq('workspace_id', workspaceId)
          .eq('voice_provider', voiceProvider)
          .single();

        credentialsEncrypted = existingConfig?.voice_credentials_encrypted || null;
      }

      if (!credentialsEncrypted) {
        return { success: false, error: 'Voice credentials are required for first-time setup' };
      }

      const { error } = await supabase
        .from('workspace_voice_settings')
        .upsert({
          workspace_id: workspaceId,
          voice_provider: voiceProvider,
          voice_credentials_encrypted: credentialsEncrypted,
          voice_settings: voiceSettings || {},
          greeting_message: greetingMessage,
          system_prompt: systemPrompt,
          is_active: true,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'workspace_id,voice_provider'
        });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async getVoiceSettings(
    workspaceId: string,
    voiceProvider?: VoiceProvider
  ): Promise<VoiceSettings | null> {
    try {
      const supabase = getSupabase();
      let query = supabase
        .from('workspace_voice_settings')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('is_active', true);

      if (voiceProvider) {
        query = query.eq('voice_provider', voiceProvider);
      }

      const { data, error } = await query.single();

      if (error || !data) {
        return null;
      }

      const credentials = JSON.parse(this.decrypt(data.voice_credentials_encrypted));

      return {
        ...data,
        credentials
      };
    } catch (error) {
      console.error('Error getting voice settings:', error);
      return null;
    }
  }
}
