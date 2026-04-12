
import { Workspace, Agent, ChatbotConfig, PrebuiltVoiceName, InboxConversation, BillingPlan, TeamMember, InboxMessage, AgentChannel, AgentTemplate, User, UserRole, Announcement, AuditLog, SupportTicket, CannedResponse, Contact, AutomationRule } from '../types';

export const DEFAULT_CONFIG: ChatbotConfig = {
  assistantName: 'AI Assistant',
  role: 'Support Agent',
  systemPrompt: 'You are a professional AI assistant. Your goal is to provide helpful and accurate information to users. Be polite and professional.',
  welcomeMessage: 'Hi! How can I help you today?',
  headerColor: '#1f2937',
  avatarUrl: 'https://img.freepik.com/free-photo/portrait-young-businesswoman-holding-eyeglasses-hand-against-gray-background_23-2148029483.jpg?size=626&ext=jpg',
  voice: PrebuiltVoiceName.KORE,
  language: 'English',
  knowledgeSources: [],
  faqs: [],
  autoPlayAudio: true,
  showPlayAudioButton: true,
  llmModel: 'gemini-3-flash-preview',
  websiteUrl: '',
    previewTheme: 'coreply',
  layout: 'Compact',
  mobileSize: 'Small',
  /* Add missing required launcherSize property */
  launcherSize: 'Medium',
  launcherPosition: 'Right',
  showGreeting: true,
  showButtons: true,
  greetingButtons: [
    { id: `btn-1`, text: 'Product Tour' },
    { id: `btn-2`, text: 'Pricing' },
  ],
  useBluePulse: true,
  useLargeLauncher: true,
  
  // Pre-Chat Form Settings
  enablePreChat: true,
  preChatTitle: 'Chat with a client advisor',
  preChatDisclaimer: 'Your personal data is collected in the course of providing remote chat assistance.',
  requireName: true,
  requireEmail: true,
  requirePhone: false,
    requireAddress: false,

  enableChat: true,
  enableVoice: true,
  enableHistory: true,
  enableCalendar: true,
  enableForms: true,
  enableTasks: true,
  enableContacts: true,
  enableAutomations: true,
  activeIntegrations: [],
  integrationConfig: {},
};

const AGENTS: Agent[] = [
    {
        id: 'agent1',
        name: 'NexusBot',
        category: 'Customer Support',
        status: 'Live',
        channels: ['web', 'voice'],
        config: {
            ...DEFAULT_CONFIG,
            assistantName: 'NexusBot',
            role: 'Senior Support',
            systemPrompt: `You are a helpful website support agent.`,
            headerColor: '#6366f1',
            avatarUrl: 'https://img.freepik.com/free-photo/confident-business-woman-portrait-smiling-face_53876-137693.jpg?size=626&ext=jpg',
        }
    },
];

export const WORKSPACES: Workspace[] = [
    {
        id: 'ws1',
        name: 'Main Workspace',
        role: 'Admin',
        agents: AGENTS,
        channelsConnected: 1,
        currentPlanId: 'pro',
        color: '#6366f1',
    },
];

export const MOCK_CANNED_RESPONSES: CannedResponse[] = [
    { id: 'cr1', title: 'Greeting', content: 'Hi there! Thanks for reaching out. How can I help you today?' },
];

export const MOCK_AGENT_TEMPLATES: AgentTemplate[] = [
    {
        id: 'template-support',
        name: 'Customer Support',
        description: 'Resolve customer issues, answer FAQs, and provide assistance.',
        category: 'Customer Support',
        icon: 'support'
    }
];

export const MOCK_USERS: Record<UserRole | 'new', User> = {
    admin: { id: 'user-admin', name: 'Admin', email: 'admin@coreply.ai', avatar: 'https://randomuser.me/api/portraits/men/75.jpg', role: 'admin', planId: 'enterprise', joinDate: '2023-01-15' },
    user: { id: 'user-standard', name: 'Operator', email: 'user@coreply.ai', avatar: 'https://randomuser.me/api/portraits/men/75.jpg', role: 'user', planId: 'pro', joinDate: '2023-03-20' },
    influencer: { id: 'user-influencer', name: 'Creator', email: 'influencer@coreply.ai', avatar: 'https://randomuser.me/api/portraits/women/75.jpg', role: 'influencer', planId: 'pro', joinDate: '2023-05-10' },
    agency: { id: 'user-agency', name: 'Studio', email: 'agency@coreply.ai', avatar: 'https://randomuser.me/api/portraits/men/55.jpg', role: 'agency', planId: 'agency', joinDate: '2023-02-01' },
    new: { id: 'user-new', name: 'New User', email: 'new@coreply.ai', avatar: 'https://avatar.iran.liara.run/public', role: 'user', planId: null, joinDate: new Date().toISOString().split('T')[0] }
};

export const MOCK_BILLING_PLANS: BillingPlan[] = [
    { id: 'starter', name: 'Starter', price: '$29', features: ['1 Workspace', '2 Agents', 'Basic Support'], isCurrent: false, cta: 'Choose Plan' },
    { id: 'pro', name: 'Pro', price: '$99', features: ['5 Workspaces', '10 Agents', 'Priority Support'], isCurrent: false, cta: 'Choose Plan' },
];
