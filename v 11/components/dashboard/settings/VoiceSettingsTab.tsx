import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';
import InputPromptDialog from '../../atoms/InputPromptDialog';
import { PhoneIcon } from '../../icons/PhoneIcon';

interface VoiceSettings {
  id: string;
  voice_provider: string;
  is_active: boolean;
}

interface VoiceProvider {
  id: string;
  name: string;
  description: string;
  required_credentials: string[];
  setup_guide: string;
  cost: string;
  status: 'available' | 'coming_soon';
}

const VoiceSettingsTab: React.FC<{ workspaceId?: string; showToast: (msg: string) => void }> = ({ workspaceId, showToast }) => {
  const [settings, setSettings] = useState<VoiceSettings | null>(null);
  const [providers, setProviders] = useState<VoiceProvider[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>('twilio');
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [greetingMessage, setGreetingMessage] = useState('Hello! Thanks for calling. How can I help you today?');
  const [systemPrompt, setSystemPrompt] = useState('You are a helpful phone assistant. Keep responses brief and conversational since this is a voice call.');
  const [isValidating, setIsValidating] = useState(false);
  const [isTestCallPromptOpen, setIsTestCallPromptOpen] = useState(false);
  const [isStartingTestCall, setIsStartingTestCall] = useState(false);

  const voiceProvidersList: VoiceProvider[] = [
    {
      id: 'twilio',
      name: 'Twilio Voice',
      description: 'Make and receive voice calls with AI speech recognition',
      required_credentials: ['account_sid', 'auth_token', 'twiml_app_sid', 'phone_numbers'],
      setup_guide: 'https://console.twilio.com',
      cost: '$0.013-0.09 per minute',
      status: 'available'
    },
    {
      id: 'bland_ai',
      name: 'Bland AI',
      description: 'Outbound AI voice agents for calling campaigns',
      required_credentials: ['api_key', 'phone_number', 'voice_id'],
      setup_guide: 'https://docs.bland.ai',
      cost: '$0.45-0.75 per minute',
      status: 'coming_soon'
    },
    {
      id: 'vapi',
      name: 'Vapi',
      description: 'Voice AI platform with advanced features',
      required_credentials: ['api_key', 'assistant_id', 'phone_number'],
      setup_guide: 'https://docs.vapi.ai',
      cost: '$0.02-0.10 per minute',
      status: 'coming_soon'
    },
    {
      id: 'retell_ai',
      name: 'Retell AI',
      description: 'Ultra-low latency voice AI conversations',
      required_credentials: ['api_key', 'agent_id', 'phone_number'],
      setup_guide: 'https://docs.retellai.com',
      cost: '$0.30-0.50 per minute',
      status: 'coming_soon'
    }
  ];

  useEffect(() => {
    fetchVoiceSettings();
    setProviders(voiceProvidersList.filter((provider) => provider.status === 'available'));
  }, [workspaceId]);

  const fetchVoiceSettings = async () => {
    if (!workspaceId) return;
    try {
      setIsLoading(true);
      const response = await fetch(`/api/voice/config`, {
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        }
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};

      if (!response.ok) {
        throw new Error((data as any)?.error || 'Failed to load voice settings');
      }

      if (data.configured) {
        setSettings(data.settings);
        setGreetingMessage(data.settings.greeting_message || greetingMessage);
        setSystemPrompt(data.settings.system_prompt || systemPrompt);
      }
    } catch (error) {
      console.error('Error fetching voice settings:', error);
      showToast('Unable to load voice settings right now. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCredentialChange = (field: string, value: string) => {
    setCredentials(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleValidate = async () => {
    const provider = providers.find(p => p.id === selectedProvider);
    if (!provider) return;

    const missingFields = provider.required_credentials.filter(field => !credentials[field]);
    if (missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return;
    }

    setIsValidating(true);
    try {
      const response = await fetch(`/api/voice/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          voice_provider: selectedProvider,
          credentials
        })
      });

      const data = await response.json();
      if (data.valid) {
        showToast('✅ Voice credentials are valid!');
      } else {
        showToast('Credentials validation failed. Please verify and try again.');
      }
    } catch (error) {
      showToast('Error validating credentials. Please try again.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    const provider = providers.find(p => p.id === selectedProvider);
    if (!provider) return;

    const missingFields = provider.required_credentials.filter(field => !credentials[field]);
    if (missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return;
    }

    try {
      const response = await fetch(`/api/voice/config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          voice_provider: selectedProvider,
          credentials,
          greeting_message: greetingMessage,
          system_prompt: systemPrompt
        })
      });

      const data = await response.json();
      if (data.success) {
        showToast('✅ Voice calling configured successfully!');
        setIsModalOpen(false);
        setCredentials({});
        fetchVoiceSettings();
      } else {
        showToast('Could not save voice configuration. Please check your credentials.');
      }
    } catch (error) {
      showToast('Error saving configuration. Please try again.');
    }
  };

  const handleTestCall = async (testNumber: string) => {
    if (!testNumber) return;

    setIsStartingTestCall(true);
    try {
      const response = await fetch(`/api/voice/call`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          to: testNumber,
          greeting: greetingMessage,
          systemPrompt: systemPrompt,
          maxDuration: 5
        })
      });

      const data = await response.json();
      if (data.success) {
        showToast(`✅ Calling ${testNumber}... (Call SID: ${data.call_sid})`);
        setIsTestCallPromptOpen(false);
      } else {
        showToast('Unable to start test call. Verify the number and provider configuration.');
      }
    } catch (error) {
      showToast('Error initiating call. Please try again.');
    } finally {
      setIsStartingTestCall(false);
    }
  };

  const currentProvider = providers.find(p => p.id === selectedProvider);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Voice Calling</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Enable AI-powered voice calls for inbound/outbound conversations.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <PhoneIcon className="h-4 w-4" /> Configure Voice
        </button>
      </div>

      {/* Current Settings */}
      {settings && settings.is_active ? (
        <div className="border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-lg p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"><PhoneIcon className="h-5 w-5" /></div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 dark:text-white">Voice Calling Enabled</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Provider: <span className="font-medium">{settings.voice_provider}</span>
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                Greeting: "{greetingMessage}"
              </p>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setIsTestCallPromptOpen(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm"
                >
                  🧪 Test Call
                </button>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm"
                >
                  ✏️ Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-8 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5"><PhoneIcon className="h-5 w-5" /></div>
          <p className="text-gray-600 dark:text-gray-400">Voice calling not configured</p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
            Set up voice calling to enable AI-powered phone conversations
          </p>
        </div>
      )}

      {/* Available Providers */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Enabled Providers</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map(provider => (
            <div
              key={provider.id}
              className="border rounded-lg p-4 cursor-pointer transition border-gray-200 dark:border-gray-700 hover:border-primary-500 dark:hover:border-primary-400"
            >
              <div className="flex justify-between items-start mb-2">
                <h4 className="font-semibold text-gray-900 dark:text-white">{provider.name}</h4>
                <span className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200 px-2 py-1 rounded text-xs font-semibold">
                  Available
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">{provider.description}</p>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                💰 {provider.cost}
              </p>
              <a
                href={provider.setup_guide}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary-600 dark:text-primary-400 hover:underline mt-2 inline-block"
              >
                Setup Guide →
              </a>
            </div>
          ))}
        </div>
      </div>

      {/* Configuration Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Configure Voice Calling</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Provider Selection */}
              <div>
                <label htmlFor="voiceProviderSelect" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Voice Provider
                </label>
                <select
                  id="voiceProviderSelect"
                  name="voice_provider"
                  value={selectedProvider}
                  onChange={(e) => {
                    setSelectedProvider(e.target.value);
                    setCredentials({});
                  }}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  {providers.filter(p => p.status === 'available').map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Credentials */}
              {currentProvider && (
                <div className="space-y-4">
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-xs text-blue-700 dark:text-blue-200">
                      📖 Setup Guide: 
                      <a href={currentProvider.setup_guide} target="_blank" rel="noopener noreferrer" className="underline ml-1">
                        {currentProvider.name} Documentation
                      </a>
                    </p>
                  </div>

                  {currentProvider.required_credentials.map(field => (
                    <div key={field}>
                      <label htmlFor={`voiceCredential-${field}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 capitalize">
                        {field.replace(/_/g, ' ')}
                      </label>
                      {field === 'phone_numbers' ? (
                        <textarea
                          id={`voiceCredential-${field}`}
                          name={field}
                          value={credentials[field] || ''}
                          onChange={(e) => handleCredentialChange(field, e.target.value)}
                          placeholder="Enter phone numbers (comma-separated): +1234567890, +0987654321"
                          rows={3}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                        />
                      ) : (
                        <input
                          id={`voiceCredential-${field}`}
                          name={field}
                          type={field.includes('key') || field.includes('secret') ? 'password' : 'text'}
                          value={credentials[field] || ''}
                          onChange={(e) => handleCredentialChange(field, e.target.value)}
                          placeholder={`Enter ${field}`}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Greeting Message */}
              <div>
                <label htmlFor="voiceGreetingMessage" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Greeting Message (What AI says when call starts)
                </label>
                <textarea
                  id="voiceGreetingMessage"
                  name="greeting_message"
                  value={greetingMessage}
                  onChange={(e) => setGreetingMessage(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>

              {/* System Prompt */}
              <div>
                <label htmlFor="voiceSystemPrompt" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  System Prompt (AI behavior)
                </label>
                <textarea
                  id="voiceSystemPrompt"
                  name="system_prompt"
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder="Define how the AI should behave during calls..."
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Cancel
                </button>
                <button
                  onClick={handleValidate}
                  disabled={isValidating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50"
                >
                  {isValidating ? '🔄 Testing...' : '🧪 Validate'}
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg"
                >
                  💾 Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <InputPromptDialog
        isOpen={isTestCallPromptOpen}
        title="Start Test Call"
        message="Enter a valid E.164 number to place a short test call."
        inputLabel="Phone Number"
        inputPlaceholder="+1234567890"
        confirmLabel="Call"
        isLoading={isStartingTestCall}
        onConfirm={handleTestCall}
        onClose={() => setIsTestCallPromptOpen(false)}
      />
    </div>
  );
};

export default VoiceSettingsTab;
