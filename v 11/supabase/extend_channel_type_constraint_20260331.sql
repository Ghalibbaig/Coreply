-- extend_channel_type_constraint_20260331.sql
-- ============================================================
-- Extends the channel_type CHECK constraint on
-- workspace_channel_configs to include new integration types:
--   google_sheets, google_calendar, slack_webhook, shopify, woocommerce
-- ============================================================

-- Drop the existing CHECK constraint (name may vary — update if different)
ALTER TABLE workspace_channel_configs
  DROP CONSTRAINT IF EXISTS workspace_channel_configs_channel_type_check;

-- Re-add the constraint with all current + new channel types
ALTER TABLE workspace_channel_configs
  ADD CONSTRAINT workspace_channel_configs_channel_type_check
  CHECK (channel_type IN (
    'whatsapp_business_api',
    'whatsapp_twilio',
    'whatsapp_360dialog',
    'whatsapp_messagebird',
    'facebook_messenger',
    'instagram_messaging',
    'twilio_sms',
    'twilio_voice',
    'telegram_bot',
    'google_sheets',
    'google_calendar',
    'slack_webhook',
    'shopify',
    'woocommerce'
  ));
