
import React, { createContext, useState, useContext, useEffect, useRef, ReactNode } from 'react';
import { ChatbotConfig } from '../types';
import { DEFAULT_CONFIG } from '../data/mock';

interface ConfigContextType {
  config: ChatbotConfig;
  setConfig: (value: ChatbotConfig | ((prev: ChatbotConfig) => ChatbotConfig)) => void;
  isDirty: boolean;
  setIsDirty: (val: boolean) => void;
  agentId: string | null;
  resetDirty: (savedConfig: ChatbotConfig) => void;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const ConfigProvider: React.FC<{ children: ReactNode, initialConfig: ChatbotConfig, agentId: string }> = ({ children, initialConfig, agentId }) => {
  const [config, setLocalConfig] = useState<ChatbotConfig>({ ...DEFAULT_CONFIG, ...initialConfig });
  const [isDirty, setIsDirty] = useState(false);
  const lastSavedConfigJson = useRef<string>(JSON.stringify({ ...DEFAULT_CONFIG, ...initialConfig }));
  const currentAgentId = useRef<string>(agentId);

  useEffect(() => {
    if (currentAgentId.current !== agentId) {
      setLocalConfig({ ...DEFAULT_CONFIG, ...initialConfig });
      lastSavedConfigJson.current = JSON.stringify({ ...DEFAULT_CONFIG, ...initialConfig });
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

  const resetDirty = (savedConfig: ChatbotConfig) => {
    lastSavedConfigJson.current = JSON.stringify(savedConfig);
    setLocalConfig(current => {
      setIsDirty(JSON.stringify(current) !== lastSavedConfigJson.current);
      return current;
    });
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
