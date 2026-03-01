
import React, { createContext, useState, useContext, useEffect, useRef, ReactNode, useMemo } from 'react';
import { ChatbotConfig, PrebuiltVoiceName } from '../types';

const DEFAULT_CONFIG: ChatbotConfig = {
  assistantName: 'Assistant',
  role: 'Support Specialist',
  systemPrompt: `You are a professional AI assistant. Your primary goal is to assist visitors and answer their questions clearly and helpfully.

Core Responsibilities:
1. Customer Support: Answer questions about our products and services.
2. Lead Qualification: Identify visitor needs and route them appropriately.
3. Appointment Booking: Collect Full Name, Phone, Date, Time, Email step-by-step.

Strict Rules:
- Never claim to be or impersonate a specific human.
- Confirm booking details before finalizing.`,
  welcomeMessage: "Hello! I'm your virtual assistant. How can I help you today?",
  headerColor: '#6366f1',
  avatarUrl: 'https://randomuser.me/api/portraits/women/44.jpg',
  launcherIconUrl: undefined,
  voice: PrebuiltVoiceName.KORE,
  language: 'English',
  knowledgeSources: [],
  faqs: [],
  autoPlayAudio: true,
  showPlayAudioButton: true,
  llmModel: 'gemini-3-flash-preview', 
  websiteUrl: '',
  layout: 'Compact',
  mobileSize: 'Standard',
  launcherSize: 'Medium',
  launcherPosition: 'Right',
  showGreeting: true,
  showButtons: true,
  greetingButtons: [
    { id: `btn-1`, text: 'Book Appointment' },
    { id: `btn-2`, text: 'Customer Support' },
  ],
  useBluePulse: true,
  useLargeLauncher: true,
  
  // Pre-Chat Defaults
  enablePreChat: true,
  preChatTitle: 'Chat with a client advisor',
  preChatDisclaimer: 'Your personal data is collected in the course of providing remote chat assistance.',
  requireName: true,
  requireEmail: true,
  requirePhone: false,

  enableChat: true,
  enableVoice: true,
  enableHistory: true,
  enableCalendar: true,
  enableForms: true,
  enableTasks: true,
  enableContacts: true,
  enableAutomations: true,
  activeIntegrations: [],
  integrationConfig: {}
};

interface ConfigContextType {
  config: ChatbotConfig;
  setConfig: (value: ChatbotConfig | ((prev: ChatbotConfig) => ChatbotConfig)) => void;
  isDirty: boolean;
  setIsDirty: (val: boolean) => void;
  agentId: string | null;
  resetDirty: () => void;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const ConfigProvider: React.FC<{ children: ReactNode, initialConfig: ChatbotConfig, agentId: string }> = ({ children, initialConfig, agentId }) => {
  const [config, setLocalConfig] = useState<ChatbotConfig>({ ...DEFAULT_CONFIG, ...initialConfig });
  const [isDirty, setIsDirty] = useState(false);
  const lastSavedConfigJson = useRef<string>(JSON.stringify(initialConfig));
  const currentAgentId = useRef<string>(agentId);

  useEffect(() => {
    if (currentAgentId.current !== agentId) {
      setLocalConfig({ ...DEFAULT_CONFIG, ...initialConfig });
      lastSavedConfigJson.current = JSON.stringify(initialConfig);
      setIsDirty(false);
      currentAgentId.current = agentId;
    }
  }, [agentId, initialConfig]);

  const setConfig = (value: ChatbotConfig | ((prev: ChatbotConfig) => ChatbotConfig)) => {
    setLocalConfig((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      const isActuallyDifferent = JSON.stringify(next) !== lastSavedConfigJson.current;
      setIsDirty(isActuallyDifferent);
      return next;
    });
  };

  const resetDirty = () => {
    lastSavedConfigJson.current = JSON.stringify(config);
    setIsDirty(false);
  };

  return (
    <ConfigContext.Provider value={{ config, setConfig, isDirty, setIsDirty, agentId, resetDirty }}>
      {children}
    </ConfigContext.Provider>
  );
};

export const useConfig = (): ConfigContextType => {
  const context = useContext(ConfigContext);
  if (!context) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
};
