
export enum PrebuiltVoiceName {
  ZEPHYR = 'Zephyr',
  PUCK = 'Puck',
  CHARON = 'Charon',
  KORE = 'Kore',
  FENRIR = 'Fenrir',
  LEDA = 'Leda',
  ORUS = 'Orus',
  AOEDE = 'Aoede',
  CALLIRRHOE = 'Callirrhoe',
  AUTONOE = 'Autonoe',
  ENCELADUS = 'Enceladus',
  IAPETUS = 'Iapetus',
  UMBRIEL = 'Umbriel',
  ALGIEBA = 'Algieba',
  DESPINA = 'Despina',
  ERINOME = 'Erinome',
  ALGENIB = 'Algenib',
  RASALGETHI = 'Rasalgethi',
  LAOMEDEIA = 'Laomedeia',
  ACHERNAR = 'Achernar',
  ALNILAM = 'Alnilam',
  SCHEDAR = 'Schedar',
  GACRUX = 'Gacrux',
  PULCHERRIMA = 'Pulcherrima',
  ACHIRD = 'Achird',
  ZUBENELGENUBI = 'Zubenelgenubi',
  VINDEMIATRIX = 'Vindemiatrix',
  SADACHBIA = 'Sadachbia',
  SADALTAGER = 'Sadaltager',
  SULAFAT = 'Sulafat',
}

export interface KnowledgeSource {
  id: string;
  type: 'url' | 'file' | 'text';
  name: string; // URL or filename
  status: 'ready' | 'loading' | 'error';
  content: string;
  error?: string;
}

export interface FAQItem {
    id: string;
    question: string;
    answer: string;
}

export type PreviewTheme = 'coreply' | 'style2' | 'style3' | 'jotform';

export interface ChatbotConfig {
  assistantName: string;
  role?: string; // Agent Role/Subtitle
  systemPrompt: string;
  welcomeMessage: string;
  headerColor: string;
  avatarUrl: string;
  launcherIconUrl?: string; // New: Specific icon for the launcher button
  voice: PrebuiltVoiceName;
  language: string;
  knowledgeSources: KnowledgeSource[];
  faqs: FAQItem[];
  autoPlayAudio: boolean;
  showPlayAudioButton: boolean;
  
  // Model Selection
  llmModel: string;
  llmFallbackChain?: string[];

  // Visual Builder Settings
  websiteUrl?: string;
  previewTheme: PreviewTheme;
  layout: 'Minimal' | 'Compact' | 'Full';
  mobileSize: 'Small' | 'Standard' | 'Large';
  launcherSize: 'Small' | 'Medium' | 'Large'; // New: Control over the launcher bubble size
  launcherPosition: 'Left' | 'Right';
  showGreeting: boolean;
  showButtons: boolean;
  greetingButtons: { id: string; text: string }[];
  useBluePulse: boolean;
  useLargeLauncher: boolean;
  
  // Pre-Chat Form Settings
  enablePreChat: boolean;
  preChatTitle: string;
  preChatDisclaimer: string;
  requireName: boolean;
  requireEmail: boolean;
  requirePhone: boolean;
  requireAddress?: boolean;
  
  // Navigation Toggles
  enableChat: boolean;
  bookingSchedule?: import('./server/services/widgetSchedule').WidgetSchedule;
  showSuggestedActions?: boolean;
  showProductCards?: boolean;
  enableVoice: boolean;
  enableHistory: boolean;

  // Workspace Apps Toggles
  enableCalendar: boolean;
  enableForms: boolean;
  enableTasks: boolean; 
  enableContacts: boolean; 
  enableAutomations: boolean; 
  
  // Integrations Persistence
  activeIntegrations: string[];
  integrationConfig: Record<string, any>; // Stores API Keys / Webhooks

  // Visual Flow Builder
  flowNodes?: any[];
  flowEdges?: any[];
}

export interface TranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp?: number;
}

export interface Conversation {
  id: string;
  name: string;
  lastUpdated: number;
  messages: TranscriptEntry[];
}

export type AgentChannel =
  | 'web'
  | 'web_chat'
  | 'whatsapp'
  | 'instagram'
  | 'instagram_dm'
  | 'facebook'
  | 'facebook_messenger'
  | 'facebook_comments'
  | 'messenger'
  | 'gmail'
  | 'voice'
  | 'voice_call'
  | 'sms'
  | 'telegram'
  | 'tiktok'
  | 'email'
  | 'chat'
  | 'flows'
  | 'integrations';

export type TemplateIcon = 'support' | 'sales' | 'internal';

export interface AgentTemplate {
    id: string;
    name: string;
    emoji?: string;
    industry?: string;
    description: string;
    channels?: AgentChannel[];
    tools?: string[];
    role?: string;
    personality?: string;
    instructions?: string;
    color?: string;
    category?: 'Customer Support' | 'Sales & Marketing' | 'Internal Tools' | 'Custom' | string;
    icon?: TemplateIcon;
}

export interface McpConnection {
  id: string;
  name: string;
  url: string;
  transport: 'http' | 'sse' | 'websocket';
  auth?: { type: 'none' | 'basic' | 'bearer' | 'apiKey'; value?: string };
  status: 'ready' | 'authenticating' | 'failed' | 'disabled';
  toolCount?: number;
  enabled?: boolean;
}

export interface Agent {
    id: string;
    workspace_id?: string;
    name: string;
    category: 'Customer Support' | 'Sales Bot' | 'WhatsApp Bot' | 'Website Bot' | 'Custom Bot';
    status: 'Live' | 'Draft' | 'Training';
    channels: AgentChannel[];
    config: ChatbotConfig;
    updated_at?: string;
}

export interface Workspace {
    id: string;
    name: string;
    role: 'Admin' | 'Editor' | 'Viewer';
    agents?: Agent[];
    channelsConnected: number;
    currentPlanId: string;
    logo?: string;
    color?: string;
    // Phase 4 branding fields
    logo_url?: string;
    accent_color?: string;
    custom_domain?: string;
    domain_verified?: boolean;
    widget_theme?: 'light' | 'dark' | 'auto';
    chatbot_header?: string;
    chatbot_greeting?: string;
}

export interface InboxMessage {
    id: string;
    role: 'user' | 'agent' | 'system';
    type?: 'text' | 'note' | 'file';
    text: string;
    timestamp: string;
    pending?: boolean;
}

export type TicketPriority = 'High' | 'Medium' | 'Low';
export type TicketStatus = 'New' | 'Open' | 'Pending' | 'Needs Reply' | 'Resolved';

export interface InboxConversation {
    id: string;
    workspaceId?: string;
    contactName: string;
    contactAvatar: string;
    lastMessagePreview: string;
    lastMessageTimestamp: string;
    unread: boolean;
    channel: AgentChannel;
    agentId: string;
    messages: InboxMessage[];
    status: TicketStatus;
    priority: TicketPriority;
    assigneeId?: string;
    slaDue?: number;
    email?: string;
    phone?: string;
    location?: string;
    tags: string[];
    notes: string;
    ai_enabled: boolean;
}

export interface Contact {
    id: string;
    name: string;
    email: string;
    phone: string;
    avatar: string;
    tags: string[];
    company: string;
    location: string;
    lastContacted: string;
    status: 'New' | 'Contacted' | 'Qualified' | 'Customer';
    assignedAgentId?: string;
}

export interface AutomationRule {
    id: string;
    name: string;
    trigger: string;
    action: string;
    active: boolean;
  triggerType?: string;
  conditions?: Array<{ id: string; field: string; operator: string; value: string }>;
  actions?: Array<{ id: string; type: string; config: Record<string, any> }>;
  flowNodes?: any[];
  flowEdges?: any[];
  flowVersion?: string;
}

export interface BillingPlan {
    id: string;
    name: string;
    price: string;
    features: string[];
    isCurrent: boolean;
    cta: string;
}

export interface TeamMember {
    id: string;
    name: string;
    email: string;
    avatar: string;
    role: 'Admin' | 'Editor' | 'Viewer';
}

export type UserRole = 'admin' | 'user' | 'influencer' | 'agency';

export interface User {
    id: string;
    name: string;
    email: string;
    avatar: string;
    role: UserRole;
    planId: string | null;
    joinDate: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  active: boolean;
  date: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  date: string;
}

export interface CannedResponse {
    id: string;
    title: string;
    content: string;
}
