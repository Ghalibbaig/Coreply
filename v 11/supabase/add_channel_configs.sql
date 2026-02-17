-- ============================================================================
-- BYOC (Bring Your Own Credentials) - Multi-Channel Configuration
-- ============================================================================
-- This schema allows users to configure their own messaging channel credentials:
-- - WhatsApp Business API (Meta Direct, Twilio, 360Dialog, MessageBird, etc.)
-- - Facebook Messenger (Page Access Token, App credentials)
-- - Instagram Messaging (Business Account Token)
-- - Twilio SMS/Voice
-- 
-- SECURITY: All credentials are encrypted with AES-256-GCM before storage
-- BUSINESS MODEL: Platform pays $0 for messaging infrastructure
-- ============================================================================

-- Drop existing table if exists (for clean migration)
DROP TABLE IF EXISTS workspace_channel_configs CASCADE;

-- Create channel configurations table
CREATE TABLE workspace_channel_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Channel type: whatsapp, facebook, instagram, twilio_sms, twilio_voice
  channel_type TEXT NOT NULL CHECK (channel_type IN (
    'whatsapp_business_api',    -- Meta WhatsApp Business API (Direct)
    'whatsapp_twilio',          -- Twilio WhatsApp
    'whatsapp_360dialog',       -- 360Dialog WhatsApp
    'whatsapp_messagebird',     -- MessageBird WhatsApp
    'facebook_messenger',       -- Facebook Messenger
    'instagram_messaging',      -- Instagram Direct Messaging
    'twilio_sms',              -- Twilio SMS
    'twilio_voice'             -- Twilio Voice Calling
  )),
  
  -- Provider-specific configuration (ENCRYPTED)
  -- For WhatsApp Business API: {access_token, phone_number_id, business_account_id, webhook_verify_token}
  -- For Twilio: {account_sid, auth_token, phone_number}
  -- For Facebook: {page_access_token, app_id, app_secret, page_id, verify_token}
  -- For Instagram: {page_access_token, instagram_account_id, page_id}
  credentials_encrypted TEXT NOT NULL,
  
  -- Channel display name (e.g., "Customer Support WhatsApp", "Sales Messenger")
  display_name TEXT NOT NULL,
  
  -- Channel phone number or identifier (plain text for display purposes)
  phone_number TEXT,
  
  -- Webhook URL for this specific channel (unique per workspace + channel)
  webhook_url TEXT,
  
  -- Channel status
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false, -- Set to true after successful webhook verification
  
  -- Configuration metadata
  config_metadata JSONB DEFAULT '{}', -- Store non-sensitive settings like default message templates
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ, -- Last successful webhook verification or message send
  
  -- Ensure one config per channel type per workspace
  UNIQUE(workspace_id, channel_type, phone_number)
);

-- Create indexes for performance
CREATE INDEX idx_channel_configs_workspace ON workspace_channel_configs(workspace_id);
CREATE INDEX idx_channel_configs_type ON workspace_channel_configs(channel_type);
CREATE INDEX idx_channel_configs_active ON workspace_channel_configs(workspace_id, is_active) WHERE is_active = true;
CREATE INDEX idx_channel_configs_webhook ON workspace_channel_configs(webhook_url) WHERE webhook_url IS NOT NULL;

-- Add comments for documentation
COMMENT ON TABLE workspace_channel_configs IS 'SECURITY CRITICAL: Stores encrypted messaging channel credentials. Users bring their own WhatsApp/Facebook/Instagram/Twilio credentials. Platform pays $0 for messaging infrastructure.';
COMMENT ON COLUMN workspace_channel_configs.credentials_encrypted IS 'AES-256-GCM encrypted JSON string. NEVER store in plain text! Decrypted only in memory during API calls.';
COMMENT ON COLUMN workspace_channel_configs.webhook_url IS 'Unique webhook URL for this channel. Format: https://yourapp.com/api/webhooks/{workspace_id}/{channel_type}/{random_token}';

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE workspace_channel_configs ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their workspace channel configs
CREATE POLICY "Users see own workspace channel configs"
  ON workspace_channel_configs
  FOR SELECT
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Only workspace admins can insert channel configs
CREATE POLICY "Workspace admins can create channel configs"
  ON workspace_channel_configs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid() 
        AND role IN ('admin', 'owner')
    )
  );

-- Policy: Only workspace admins can update channel configs
CREATE POLICY "Workspace admins can update channel configs"
  ON workspace_channel_configs
  FOR UPDATE
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid() 
        AND role IN ('admin', 'owner')
    )
  );

-- Policy: Only workspace admins can delete channel configs
CREATE POLICY "Workspace admins can delete channel configs"
  ON workspace_channel_configs
  FOR DELETE
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid() 
        AND role IN ('admin', 'owner')
    )
  );

-- Policy: Service role (backend) has full access for webhook processing
CREATE POLICY "Service role full access to channel configs"
  ON workspace_channel_configs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- AI VOICE CALLING CONFIGURATION
-- ============================================================================

-- Create AI voice settings table
CREATE TABLE workspace_voice_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Voice provider: twilio, bland_ai, vapi, retell_ai
  voice_provider TEXT NOT NULL CHECK (voice_provider IN (
    'twilio',      -- Twilio Voice + Programmable Voice
    'bland_ai',    -- Bland AI (conversational AI calling)
    'vapi',        -- Vapi.ai (voice AI platform)
    'retell_ai'    -- Retell AI (voice agents)
  )),
  
  -- Voice configuration (ENCRYPTED)
  -- Twilio: {account_sid, auth_token, twiml_app_sid, phone_numbers[]}
  -- Bland AI: {api_key, phone_number, voice_id}
  -- Vapi: {api_key, assistant_id, phone_number}
  -- Retell AI: {api_key, agent_id, phone_number}
  voice_credentials_encrypted TEXT NOT NULL,
  
  -- Voice AI settings
  voice_settings JSONB DEFAULT '{
    "voice_language": "en-US",
    "voice_gender": "female",
    "voice_speed": 1.0,
    "voice_pitch": 1.0,
    "enable_interrupt": true,
    "enable_transcription": true,
    "enable_recording": true,
    "silence_timeout_ms": 3000,
    "max_call_duration_minutes": 30
  }',
  
  -- Call greeting and system prompt
  greeting_message TEXT DEFAULT 'Hello! How can I help you today?',
  system_prompt TEXT,
  
  -- Call routing
  forward_to_human_number TEXT, -- Phone number to transfer when AI can't handle
  business_hours JSONB, -- {"monday": {"start": "09:00", "end": "17:00"}, ...}
  
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(workspace_id, voice_provider)
);

-- Create indexes
CREATE INDEX idx_voice_settings_workspace ON workspace_voice_settings(workspace_id);
CREATE INDEX idx_voice_settings_active ON workspace_voice_settings(workspace_id, is_active) WHERE is_active = true;

-- RLS for voice settings
ALTER TABLE workspace_voice_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own workspace voice settings"
  ON workspace_voice_settings
  FOR SELECT
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Workspace admins manage voice settings"
  ON workspace_voice_settings
  FOR ALL
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid() 
        AND role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Service role full access to voice settings"
  ON workspace_voice_settings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- CALL LOGS TABLE
-- ============================================================================

CREATE TABLE voice_call_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Call metadata
  call_sid TEXT UNIQUE NOT NULL, -- Twilio Call SID or provider's call ID
  from_number TEXT NOT NULL,
  to_number TEXT NOT NULL,
  direction TEXT CHECK (direction IN ('inbound', 'outbound')),
  
  -- Call status: queued, ringing, in-progress, completed, busy, no-answer, failed, canceled
  status TEXT NOT NULL,
  
  -- Call duration in seconds
  duration_seconds INTEGER DEFAULT 0,
  
  -- AI transcript
  transcript TEXT,
  recording_url TEXT,
  
  -- Call outcome
  call_summary TEXT, -- AI-generated summary of the call
  sentiment_score DECIMAL(3, 2), -- -1.00 to 1.00 (negative to positive)
  
  -- Was call transferred to human?
  transferred_to_human BOOLEAN DEFAULT false,
  transfer_reason TEXT,
  
  -- Cost tracking (user pays directly to Twilio/provider)
  estimated_cost_usd DECIMAL(10, 4),
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  
  -- Link to conversation if call leads to chat
  conversation_id UUID REFERENCES conversations(id)
);

-- Indexes for call logs
CREATE INDEX idx_call_logs_workspace ON voice_call_logs(workspace_id);
CREATE INDEX idx_call_logs_status ON voice_call_logs(status);
CREATE INDEX idx_call_logs_created ON voice_call_logs(created_at DESC);
CREATE INDEX idx_call_logs_from ON voice_call_logs(from_number);

-- RLS for call logs
ALTER TABLE voice_call_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own workspace call logs"
  ON voice_call_logs
  FOR SELECT
  TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id 
      FROM workspace_members 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Service role full access to call logs"
  ON voice_call_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT ALL ON workspace_channel_configs TO service_role;
GRANT SELECT ON workspace_channel_configs TO authenticated;

GRANT ALL ON workspace_voice_settings TO service_role;
GRANT SELECT ON workspace_voice_settings TO authenticated;

GRANT ALL ON voice_call_logs TO service_role;
GRANT SELECT ON voice_call_logs TO authenticated;
