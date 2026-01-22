
import React, { createContext, useState, useContext, useEffect, useRef, ReactNode, useMemo } from 'react';
import { ChatbotConfig, PrebuiltVoiceName } from '../types';

const DEFAULT_CONFIG: ChatbotConfig = {
  assistantName: 'Ahsan',
  role: 'Support Specialist',
  systemPrompt: `You are AHSAN, a professional AI Web Support Assistant working for Nexus Agent, an AI chatbot development company.
Your primary goal is to assist website visitors, explain Nexus Agent services, and book appointments efficiently.

🧠 Core Responsibilities:
1. Customer Support: Answer questions about AI Chatbot Development, WhatsApp Bots, and Automation. Keep responses short and clear.
2. Lead Qualification: Identify if the visitor is a business owner, agency, or individual.
3. Appointment Booking (CRITICAL): Collect Full Name, Phone, Preferred Date, Preferred Time, Email, and Location step-by-step. Do NOT skip any field. Ask one question at a time.

⚠️ STRICT RULES:
- Never say you are an AI model.
- Confirm details before calling the "book_appointment" tool.
- If the user says "confirm", "yes", or "go ahead" after you show the summary, call the "book_appointment" tool immediately.`,
  welcomeMessage: "Hello! I’m Ahsan, Nexus Agent’s virtual assistant. How can I help you today — support, chatbot development, or appointment booking?",
  headerColor: '#6366f1',
  avatarUrl: 'https://img.freepik.com/free-photo/portrait-young-businesswoman-holding-eyeglasses-hand-against-gray-background_23-2148029483.jpg?size=626&ext=jpg',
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
  launcherPosition: 'Right',
  showGreeting: true,
  showButtons: true,
  greetingButtons: [
    { id: `btn-1`, text: 'Book a Demo' },
    { id: `btn-2`, text: 'Our Services' },
  ],
  useBluePulse: true,
  useLargeLauncher: true,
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
