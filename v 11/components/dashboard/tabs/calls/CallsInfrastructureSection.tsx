import React from 'react';
import { type VoiceSettingsRecord } from '../../../../lib/callsApi';

export interface VoiceProviderOption {
  id: string;
  name: string;
  description: string;
  required_credentials: string[];
  setup_guide: string;
  cost: string;
  status: 'available' | 'coming_soon';
}

interface CallsInfrastructureSectionProps {
  infraTab: 'provider' | 'prompts';
  selectedProvider: string;
  currentProvider: VoiceProviderOption | undefined;
  settings: VoiceSettingsRecord | null;
  credentials: Record<string, string>;
  greetingMessage: string;
  systemPrompt: string;
  isValidating: boolean;
  isSaving: boolean;
  providers: VoiceProviderOption[];
  setInfraTab: (value: 'provider' | 'prompts') => void;
  setSelectedProvider: (value: string) => void;
  setCredentials: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setGreetingMessage: (value: string) => void;
  setSystemPrompt: (value: string) => void;
  handleCredentialChange: (field: string, value: string) => void;
  handleValidate: () => Promise<void>;
  handleSave: () => Promise<void>;
}

export function CallsInfrastructureSection({
  infraTab,
  selectedProvider,
  currentProvider,
  settings,
  credentials,
  greetingMessage,
  systemPrompt,
  isValidating,
  isSaving,
  providers,
  setInfraTab,
  setSelectedProvider,
  setCredentials,
  setGreetingMessage,
  setSystemPrompt,
  handleCredentialChange,
  handleValidate,
  handleSave,
}: CallsInfrastructureSectionProps) {
  return (
    <section id="calls-section-infrastructure" className="rounded-[28px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 md:p-7 space-y-6">
      <div>
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Infrastructure</p>
        <h3 className="mt-1.5 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">Provider and routing</h3>
        <div className="mt-3 inline-flex rounded-xl bg-gray-100 dark:bg-white/5 p-1 border border-gray-200 dark:border-white/10">
          <button
            onClick={() => setInfraTab('provider')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${infraTab === 'provider' ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}
          >
            Provider
          </button>
          <button
            onClick={() => setInfraTab('prompts')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${infraTab === 'prompts' ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}
          >
            Prompts
          </button>
        </div>
      </div>

      {infraTab === 'provider' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Voice provider</label>
          <select
            value={selectedProvider}
            onChange={(e) => {
              setSelectedProvider(e.target.value);
              setCredentials({});
            }}
            className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-900 dark:text-white outline-none"
          >
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id} disabled={provider.status !== 'available'}>
                {provider.name}{provider.status !== 'available' ? ' (coming soon)' : ''}
              </option>
            ))}
          </select>
          {currentProvider && (
            <div className="mt-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4">
              <p className="text-sm font-black text-gray-900 dark:text-white">{currentProvider.description}</p>
              <p className="mt-2 text-xs font-medium text-gray-500 dark:text-gray-400 leading-relaxed">Estimated cost: {currentProvider.cost}</p>
              <a
                href={currentProvider.setup_guide}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex text-xs font-semibold text-sky-600 dark:text-sky-300"
              >
                Open setup guide
              </a>
            </div>
          )}
        </div>
      )}

      {infraTab === 'provider' && currentProvider && currentProvider.status === 'available' && (
        <div className="space-y-4">
          {currentProvider.required_credentials.map((field) => (
            <div key={field}>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">{field.replace(/_/g, ' ')}</label>
              <input
                type={field.toLowerCase().includes('token') || field.toLowerCase().includes('sid') || field.toLowerCase().includes('key') ? 'password' : 'text'}
                value={credentials[field] || ''}
                onChange={(e) => handleCredentialChange(field, e.target.value)}
                placeholder={settings?.is_active && settings.voice_provider === selectedProvider ? 'Leave blank to keep existing secure value' : `Enter ${field.replace(/_/g, ' ')}`}
                className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-900 dark:text-white outline-none"
              />
            </div>
          ))}
        </div>
      )}

      {infraTab === 'prompts' && (
        <>
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Workspace call greeting</label>
            <textarea
              rows={3}
              value={greetingMessage}
              onChange={(e) => setGreetingMessage(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-medium text-gray-900 dark:text-white outline-none resize-none leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Workspace fallback prompt</label>
            <textarea
              rows={4}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-medium text-gray-900 dark:text-white outline-none resize-none leading-relaxed"
            />
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => void handleValidate()}
          disabled={isValidating || !currentProvider || currentProvider.status !== 'available'}
          className="px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-transparent text-gray-900 dark:text-white text-sm font-semibold disabled:opacity-50"
        >
          {isValidating ? 'Validating...' : 'Validate'}
        </button>
        <button
          onClick={() => void handleSave()}
          disabled={isSaving || !currentProvider || currentProvider.status !== 'available'}
          className="px-4 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
        >
          {isSaving ? 'Saving...' : 'Save calls settings'}
        </button>
      </div>
    </section>
  );
}