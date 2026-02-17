-- ============================================================================
-- PHASE 1: Multi-Channel & Webhook Support
-- ============================================================================

-- ============================================================================
-- CONTACTS TABLE (for CRM/lead tracking)
-- ============================================================================

CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  phone_or_id TEXT NOT NULL, -- Phone (WhatsApp) or User ID (Facebook/Instagram)
  provider TEXT NOT NULL, -- 'whatsapp', 'facebook', 'instagram'
  name TEXT,
  email TEXT,
  metadata JSONB, -- Store custom fields, tags, etc.
  last_message_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  UNIQUE(workspace_id, phone_or_id, provider),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_contacts_workspace ON contacts(workspace_id);
CREATE INDEX idx_contacts_provider ON contacts(provider);
CREATE INDEX idx_contacts_phone_or_id ON contacts(phone_or_id);

-- ============================================================================
-- CONVERSATIONS TABLE (message history across all channels)
-- ============================================================================

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  agent_id UUID NOT NULL,
  contact_id UUID,
  provider TEXT, -- 'whatsapp', 'facebook', 'instagram', 'web'
  role TEXT NOT NULL, -- 'user', 'assistant', 'system'
  message TEXT NOT NULL,
  metadata JSONB, -- media_url, sentiment, confidence, etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE,
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE SET NULL
);

CREATE INDEX idx_conversations_workspace ON conversations(workspace_id);
CREATE INDEX idx_conversations_agent ON conversations(agent_id);
CREATE INDEX idx_conversations_contact ON conversations(contact_id);
CREATE INDEX idx_conversations_provider ON conversations(provider);
CREATE INDEX idx_conversations_created ON conversations(created_at DESC);

-- ============================================================================
-- WEBHOOK QUEUE TABLE (for async processing)
-- ============================================================================

CREATE TABLE IF NOT EXISTS webhook_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  provider TEXT NOT NULL, -- 'whatsapp', 'facebook', 'instagram'
  sender_phone TEXT NOT NULL,
  message TEXT NOT NULL,
  media_url TEXT,
  status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'processed', 'failed'
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE,

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_webhook_queue_workspace ON webhook_queue(workspace_id);
CREATE INDEX idx_webhook_queue_status ON webhook_queue(status);
CREATE INDEX idx_webhook_queue_provider ON webhook_queue(provider);

-- ============================================================================
-- UPDATE AGENTS TABLE (add integration toggles)
-- ============================================================================

ALTER TABLE agents 
ADD COLUMN IF NOT EXISTS active_integrations JSONB DEFAULT '{"whatsapp": false, "facebook": false, "instagram": false}',
ADD COLUMN IF NOT EXISTS routing_rules JSONB; -- Complex routing logic

CREATE INDEX idx_agents_active_integrations ON agents USING GIN(active_integrations);

-- ============================================================================
-- UPDATE WORKSPACE PLANS TABLE (add more details)
-- ============================================================================

ALTER TABLE workspace_plans
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS payment_method_id TEXT;

-- ============================================================================
-- WEBHOOK EVENTS TABLE (audit trail for webhooks)
-- ============================================================================

CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'message_received', 'message_sent', 'delivery_receipt'
  event_data JSONB NOT NULL,
  processed BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_webhook_events_workspace ON webhook_events(workspace_id);
CREATE INDEX idx_webhook_events_provider ON webhook_events(provider);
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES FOR NEW TABLES
-- ============================================================================

-- Enable RLS
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Contacts: Only workspace members can view/edit
CREATE POLICY "contacts_workspace_access" ON contacts
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Conversations: Only workspace members can view
CREATE POLICY "conversations_workspace_access" ON conversations
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Webhook events: Only workspace admins can view
CREATE POLICY "webhook_events_admin_access" ON webhook_events
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to get total conversation count for a contact
CREATE OR REPLACE FUNCTION get_contact_message_count(contact_id UUID)
RETURNS INTEGER AS $$
  SELECT COUNT(*) FROM conversations WHERE id = contact_id;
$$ LANGUAGE SQL;

-- Function to update contact's last_message_at before insert/update
CREATE OR REPLACE FUNCTION update_contact_last_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE contacts SET last_message_at = NEW.created_at WHERE id = NEW.contact_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_contact_on_message
AFTER INSERT ON conversations
FOR EACH ROW
EXECUTE FUNCTION update_contact_last_message();

-- ============================================================================
-- VIEWS FOR REPORTING
-- ============================================================================

-- Message volume by provider, last 30 days
CREATE OR REPLACE VIEW message_volume_by_provider AS
SELECT 
  workspace_id,
  provider,
  COUNT(*) as message_count,
  DATE(created_at) as date
FROM conversations
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY workspace_id, provider, DATE(created_at);

-- Active conversations by workspace
CREATE OR REPLACE VIEW active_conversations AS
SELECT 
  workspace_id,
  COUNT(DISTINCT contact_id) as unique_contacts,
  COUNT(*) as total_messages,
  MAX(created_at) as last_activity
FROM conversations
WHERE created_at >= NOW() - INTERVAL '7 days'
GROUP BY workspace_id;
