-- ============================================================================
-- Production-Ready Database Schema for Coreply SaaS
-- ============================================================================

-- ============================================================================
-- USAGE TRACKING & AUDIT TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  user_id UUID NOT NULL,
  agent_id UUID NOT NULL,
  action TEXT NOT NULL, -- 'gemini_chat', 'gemini_session', 'whatsapp_send', etc.
  status TEXT NOT NULL, -- 'success', 'failed', 'rate_limited'
  cost_credits INTEGER DEFAULT 1,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_date DATE DEFAULT CURRENT_DATE,

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
);

CREATE INDEX idx_usage_logs_workspace ON usage_logs(workspace_id);
CREATE INDEX idx_usage_logs_user ON usage_logs(user_id);
CREATE INDEX idx_usage_logs_date ON usage_logs(created_date);

-- Audit logs for sensitive operations
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  user_id UUID NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  changes JSONB,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX idx_audit_logs_workspace ON audit_logs(workspace_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- ============================================================================
-- GEMINI SESSION & MESSAGE HISTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS gemini_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  agent_id UUID NOT NULL,
  user_id UUID NOT NULL,
  model TEXT NOT NULL,
  config JSONB,
  status TEXT DEFAULT 'active', -- 'active', 'closed', 'expired'
  token_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '24 hours'),
  closed_at TIMESTAMP WITH TIME ZONE,

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX idx_gemini_sessions_workspace ON gemini_sessions(workspace_id);
CREATE INDEX idx_gemini_sessions_agent ON gemini_sessions(agent_id);
CREATE INDEX idx_gemini_sessions_user ON gemini_sessions(user_id);

-- Gemini conversation message history
CREATE TABLE IF NOT EXISTS gemini_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  user_message TEXT NOT NULL,
  assistant_message TEXT,
  tokens_used INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (session_id) REFERENCES gemini_sessions(id) ON DELETE CASCADE
);

CREATE INDEX idx_gemini_messages_session ON gemini_messages(session_id);

-- ============================================================================
-- INTEGRATION CONFIGURATION & INCOMING MESSAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS workspace_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  provider TEXT NOT NULL, -- 'whatsapp', 'facebook', 'instagram', 'google_sheets', etc.
  status TEXT DEFAULT 'active', -- 'active', 'inactive', 'error'
  config JSONB NOT NULL, -- Encrypted in production
  last_sync TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  UNIQUE(workspace_id, provider),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_workspace_integrations_workspace ON workspace_integrations(workspace_id);
CREATE INDEX idx_workspace_integrations_provider ON workspace_integrations(provider);

-- Incoming messages from integrated channels
CREATE TABLE IF NOT EXISTS incoming_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  provider TEXT NOT NULL, -- 'whatsapp', 'facebook', 'instagram'
  from TEXT NOT NULL, -- Phone number or user ID
  body TEXT NOT NULL,
  media_url TEXT,
  provider_message_id TEXT,
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_incoming_messages_workspace ON incoming_messages(workspace_id);
CREATE INDEX idx_incoming_messages_provider ON incoming_messages(provider);
CREATE INDEX idx_incoming_messages_processed ON incoming_messages(processed);

-- ============================================================================
-- WORKSPACE SUBSCRIPTION & BILLING
-- ============================================================================

CREATE TABLE IF NOT EXISTS workspace_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE,
  plan TEXT DEFAULT 'free', -- 'free', 'starter', 'pro', 'enterprise'
  plan_expiry TIMESTAMP WITH TIME ZONE,
  stripe_subscription_id TEXT,
  status TEXT DEFAULT 'active', -- 'active', 'expired', 'cancelled'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_workspace_plans_workspace ON workspace_plans(workspace_id);
CREATE INDEX idx_workspace_plans_plan ON workspace_plans(plan);

-- ============================================================================
-- WORKSPACE MEMBERS & ROLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'member', -- 'owner', 'admin', 'member', 'viewer'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  UNIQUE(workspace_id, user_id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user ON workspace_members(user_id);

-- ============================================================================
-- ROW-LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE gemini_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gemini_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE incoming_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;

-- Usage logs: Users can view their workspace's usage
CREATE POLICY "usage_logs_workspace_access" ON usage_logs
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Audit logs: Only workspace members can view
CREATE POLICY "audit_logs_workspace_access" ON audit_logs
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Gemini sessions: Only workspace members can access
CREATE POLICY "gemini_sessions_workspace_access" ON gemini_sessions
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Gemini messages: Only via session
CREATE POLICY "gemini_messages_session_access" ON gemini_messages
  FOR SELECT USING (
    session_id IN (
      SELECT id FROM gemini_sessions WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

-- Workspace integrations: Only workspace admins and owners
CREATE POLICY "workspace_integrations_admin_access" ON workspace_integrations
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Incoming messages: Only workspace members
CREATE POLICY "incoming_messages_workspace_access" ON incoming_messages
  FOR SELECT USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- Workspace members: Can view their own membership
CREATE POLICY "workspace_members_view" ON workspace_members
  FOR SELECT USING (
    user_id = auth.uid() OR
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );
