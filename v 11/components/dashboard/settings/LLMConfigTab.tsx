import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';

async function buildApiHeaders(workspaceId?: string, includeJson = false): Promise<Record<string, string>> {
  const token = (await supabase.auth.getSession()).data.session?.access_token || '';
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (workspaceId) {
    headers['x-workspace-id'] = workspaceId;
  }
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

interface LLMConfig {
  id: string;
  provider: string;
  model_name: string;
  is_active: boolean;
}

interface LLMProvider {
  type: string;
  name: string;
  description: string;
  required_credentials: string[];
  setup_guide: string;
  model_options?: string[];
}

const LLMConfigTab: React.FC<{ workspaceId?: string; showToast: (msg: string) => void }> = ({ workspaceId, showToast }) => {
  const [configs, setConfigs] = useState<LLMConfig[]>([]);
  const [providers, setProviders] = useState<LLMProvider[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>('openai');
  const [apiKey, setApiKey] = useState('');
  const [modelName, setModelName] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const llmProvidersList: LLMProvider[] = [
    {
      type: 'openai',
      name: 'OpenAI',
      description: 'GPT-4, GPT-4 Turbo, GPT-3.5',
      required_credentials: ['API Key'],
      setup_guide: 'https://platform.openai.com/api-keys',
      model_options: ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo']
    },
    {
      type: 'google',
      name: 'Google Gemini',
      description: 'Gemini 2.0 Flash, Gemini Pro',
      required_credentials: ['API Key'],
      setup_guide: 'https://aistudio.google.com/app/apikey',
      model_options: ['gemini-2.0-flash', 'gemini-pro']
    },
    {
      type: 'anthropic',
      name: 'Anthropic Claude',
      description: 'Claude 3.5 Sonnet, Opus, Haiku',
      required_credentials: ['API Key'],
      setup_guide: 'https://console.anthropic.com',
      model_options: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku']
    },
    {
      type: 'groq',
      name: 'Groq',
      description: 'Fast & Efficient - Llama 3, Mixtral',
      required_credentials: ['API Key'],
      setup_guide: 'https://console.groq.com',
      model_options: ['mixtral-8x7b', 'llama-3-70b']
    },
    {
      type: 'mistral',
      name: 'Mistral AI',
      description: 'Mistral Large, Medium, Small',
      required_credentials: ['API Key'],
      setup_guide: 'https://console.mistral.ai',
      model_options: ['mistral-large', 'mistral-medium']
    },
    {
      type: 'openrouter',
      name: 'OpenRouter',
      description: 'Access to 100+ models',
      required_credentials: ['API Key'],
      setup_guide: 'https://openrouter.ai',
      model_options: ['auto']
    }
  ];

  useEffect(() => {
    fetchConfigs();
    setProviders(llmProvidersList);
  }, [workspaceId]);

  const fetchConfigs = async () => {
    if (!workspaceId) return;
    try {
      setIsLoading(true);
      const response = await fetch(`/api/llm/config`, {
        headers: await buildApiHeaders(workspaceId)
      });
      const data = await response.json();
      const configsFromProviders = Array.isArray(data.providers)
        ? data.providers.map((p: any, idx: number) => ({
            id: `${p.provider}-${idx}`,
            provider: p.provider,
            model_name: p.model,
            is_active: Boolean(p.is_active),
          }))
        : [];

      setConfigs(data.llm_configs || configsFromProviders || []);
    } catch (error) {
      console.error('Error fetching LLM configs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidate = async () => {
    if (!apiKey) {
      showToast('Please enter an API key');
      return;
    }

    setIsValidating(true);
    try {
      const response = await fetch(`/api/llm/validate`, {
        method: 'POST',
        headers: await buildApiHeaders(workspaceId, true),
        body: JSON.stringify({
          provider: selectedProvider,
          api_key: apiKey
        })
      });

      const data = await response.json();
      if (data.valid) {
        showToast('✅ API key is valid!');
      } else {
        showToast(`❌ ${data.error || 'Invalid API key'}`);
      }
    } catch (error) {
      showToast('Error validating API key');
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    if (!apiKey || !modelName) {
      showToast('Please fill all fields');
      return;
    }

    try {
      const response = await fetch(`/api/llm/config`, {
        method: 'POST',
        headers: await buildApiHeaders(workspaceId, true),
        body: JSON.stringify({
          provider: selectedProvider,
          model_name: modelName,
          api_key: apiKey
        })
      });

      const data = await response.json();
      if (data.success) {
        showToast('✅ LLM configured successfully!');
        setIsModalOpen(false);
        setApiKey('');
        setModelName('');
        fetchConfigs();
      } else {
        showToast(`❌ ${data.error}`);
      }
    } catch (error) {
      showToast('Error saving configuration');
    }
  };

  const handleDelete = async (provider: string) => {
    try {
      const response = await fetch(`/api/llm/config/${provider}`, {
        method: 'DELETE',
        headers: await buildApiHeaders(workspaceId)
      });

      if (response.ok) {
        showToast('✅ Configuration deleted');
        fetchConfigs();
      }
    } catch (error) {
      showToast('Error deleting configuration');
    }
  };

  const selectedProviderData = providers.find(p => p.type === selectedProvider);
  const modelOptions = selectedProviderData?.model_options || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">AI Model Configuration</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Choose which AI model powers your chatbot. Your API keys are encrypted and secure.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <span>+</span> Add LLM
        </button>
      </div>

      {/* Configured LLMs */}
      {configs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {configs.map(config => {
            const provider = providers.find(p => p.type === config.provider);
            return (
              <div key={config.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">{provider?.name || config.provider}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Model: {config.model_name}</p>
                    <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold ${
                      config.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                    }`}>
                      {config.is_active ? '✅ Active' : '⊘ Inactive'}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(config.provider)}
                    className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-8 text-center">
          <p className="text-gray-600 dark:text-gray-400">No LLM configured yet</p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Add your first AI model to get started</p>
        </div>
      )}

      {/* Configuration Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add LLM Configuration</h3>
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
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  AI Provider
                </label>
                <select
                  value={selectedProvider}
                  onChange={(e) => {
                    setSelectedProvider(e.target.value);
                    setModelName('');
                  }}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  {providers.map(p => (
                    <option key={p.type} value={p.type}>{p.name}</option>
                  ))}
                </select>
                {selectedProviderData && (
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{selectedProviderData.description}</p>
                )}
              </div>

              {/* Model Selection */}
              {modelOptions.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Model
                  </label>
                  <select
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    <option value="">Select a model</option>
                    {modelOptions.map(model => (
                      <option key={model} value={model}>{model}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* API Key Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Paste your API key here"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                />
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Get your key from:{' '}
                  <a
                    href={selectedProviderData?.setup_guide}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {selectedProviderData?.name} Console
                  </a>
                </p>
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
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg"
                >
                  💾 Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LLMConfigTab;
