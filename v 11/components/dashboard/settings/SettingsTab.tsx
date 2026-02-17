import React, { useState } from 'react';
import { useWorkspaceData } from '../../../context/WorkspaceDataContext';
import LLMConfigTab from './LLMConfigTab';
import ChannelsConfigTab from './ChannelsConfigTab';
import VoiceSettingsTab from './VoiceSettingsTab';

type SettingsTabType = 'llm' | 'channels' | 'voice';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const SettingsTab: React.FC = () => {
  const { workspaceId } = useWorkspaceData();
  const [activeTab, setActiveTab] = useState<SettingsTabType>('llm');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString();
    const newToast: Toast = { id, message, type };
    setToasts(prev => [...prev, newToast]);
    
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  const tabs: Array<{
    id: SettingsTabType;
    label: string;
    icon: string;
    description: string;
  }> = [
    {
      id: 'llm',
      label: 'LLM Models',
      icon: '🧠',
      description: 'Configure your LLM API keys'
    },
    {
      id: 'channels',
      label: 'Messaging',
      icon: '💬',
      description: 'Set up messaging channels'
    },
    {
      id: 'voice',
      label: 'Voice',
      icon: '☎️',
      description: 'Configure voice calling'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Configure your AI backend, messaging channels, and voice settings with your own API keys.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <div className="flex space-x-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
            >
              <span className="text-lg mr-2">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-8">
        {activeTab === 'llm' && (
          <LLMConfigTab 
            workspaceId={workspaceId || undefined} 
            showToast={showToast}
          />
        )}

        {activeTab === 'channels' && (
          <ChannelsConfigTab 
            workspaceId={workspaceId || undefined} 
            showToast={showToast}
          />
        )}

        {activeTab === 'voice' && (
          <VoiceSettingsTab 
            workspaceId={workspaceId || undefined} 
            showToast={showToast}
          />
        )}
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 space-y-2 z-50">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-lg text-white font-medium shadow-lg animate-slide-in-up ${
              toast.type === 'success'
                ? 'bg-green-600'
                : toast.type === 'error'
                ? 'bg-red-600'
                : 'bg-blue-600'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {/* Quick Tips */}
      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
        <div className="flex gap-3">
          <span className="text-xl">💡</span>
          <div>
            <h3 className="font-semibold text-amber-900 dark:text-amber-200">Quick Tips</h3>
            <ul className="text-sm text-amber-800 dark:text-amber-300 mt-2 space-y-1 list-disc list-inside">
              <li>Your API keys are encrypted with AES-256-GCM and never shared</li>
              <li>Use "Validate" to test credentials before saving</li>
              <li>You can have multiple LLM providers configured simultaneously</li>
              <li>Webhook URLs are automatically generated for each channel</li>
              <li>Voice calls are recorded and transcribed using your LLM</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Documentation Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href="https://docs.openai.com/api-keys"
          target="_blank"
          rel="noopener noreferrer"
          className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-indigo-600 dark:hover:border-indigo-400 transition"
        >
          <div className="text-2xl mb-2">🧠</div>
          <h3 className="font-semibold text-gray-900 dark:text-white">LLM Documentation</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Learn about supported providers</p>
        </a>

        <a
          href="https://www.twilio.com/docs/sms"
          target="_blank"
          rel="noopener noreferrer"
          className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-indigo-600 dark:hover:border-indigo-400 transition"
        >
          <div className="text-2xl mb-2">💬</div>
          <h3 className="font-semibold text-gray-900 dark:text-white">Channel Setup</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Configure messaging services</p>
        </a>

        <a
          href="https://console.twilio.com"
          target="_blank"
          rel="noopener noreferrer"
          className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-indigo-600 dark:hover:border-indigo-400 transition"
        >
          <div className="text-2xl mb-2">☎️</div>
          <h3 className="font-semibold text-gray-900 dark:text-white">Voice Setup</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Enable voice calling features</p>
        </a>
      </div>
    </div>
  );
};

export default SettingsTab;
