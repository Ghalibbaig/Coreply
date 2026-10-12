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
  const [dynamicModels, setDynamicModels] = useState<Array<{ id: string; displayName: string; recommended: boolean }>>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [modelFetchError, setModelFetchError] = useState<string | null>(null);
  const [modelSource, setModelSource] = useState<'static' | 'fetched' | 'fallback'>('static');
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const fetchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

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
      model_options: ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-pro']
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

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};

      if (!response.ok) {
        throw new Error((data as any)?.error || 'Failed to load LLM configs');
      }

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

const fetchModelsForKey = async (key: string, provider: string) => {
    if (!key || !provider) {
      setDynamicModels([]);
      setModelFetchError(null);
      setModelSource('static');
      return;
    }

    setIsFetchingModels(true);
    setModelFetchError(null);
    
    try {
      const response = await fetch(`/api/llm/models`, {
        method: 'POST',
        headers: await buildApiHeaders(workspaceId, true),
        body: JSON.stringify({
          provider,
          api_key: key
        })
      });

      const data = await response.json();
      
      if (data.success && data.models && data.models.length > 0) {
        setDynamicModels(data.models);
        setModelSource(data.source || 'fetched');
        setFetchedAt(Date.now());
        
        // Auto-select first model (recommended one if available)
        const recommendedModel = data.models.find((m: any) => m.recommended);
        const firstModel = recommendedModel || data.models[0];
        if (firstModel) {
          setModelName(firstModel.id);
        }
      } else {
        setDynamicModels([]);
        setModelSource('fallback');
        if (data.error) {
          setModelFetchError(data.error);
        }
      }
    } catch (error: any) {
      console.error('Error fetching models:', error);
      setDynamicModels([]);
      setModelFetchError(error.message || 'Failed to fetch models');
      setModelSource('fallback');
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newKey = e.target.value;
    setApiKey(newKey);
    
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }
    
    fetchTimeoutRef.current = setTimeout(() => {
      if (newKey && selectedProvider) {
        fetchModelsForKey(newKey, selectedProvider);
      }
    }, 500);
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newProvider = e.target.value;
    setSelectedProvider(newProvider);
    setModelName('');
    setDynamicModels([]);
    setModelFetchError(null);
    setModelSource('static');
    
    if (apiKey) {
      setTimeout(() => {
        fetchModelsForKey(apiKey, newProvider);
      }, 100);
    }
  };

  const handleRefreshModels = () => {
    if (apiKey && selectedProvider) {
      fetchModelsForKey(apiKey, selectedProvider);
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
    if (!apiKey) {
      showToast('Please enter an API key');
      return;
    }
    // Use auto-discovered model or first static option as fallback
    const modelToSave = modelName ||
      (dynamicModels.length > 0 ? dynamicModels[0].id : null) ||
      (selectedProviderData?.model_options?.[0]) ||
      '';
    if (!modelToSave) {
      showToast('Could not determine a model — please paste the API key first');
      return;
    }

    try {
      const response = await fetch(`/api/llm/config`, {
        method: 'POST',
        headers: await buildApiHeaders(workspaceId, true),
        body: JSON.stringify({
          provider: selectedProvider,
          model_name: modelToSave,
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
  const staticModelOptions = selectedProviderData?.model_options || [];
  const modelOptions = modelSource === 'fetched' && dynamicModels.length > 0
    ? dynamicModels.map(m => m.id)
    : staticModelOptions;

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
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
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
                  onChange={handleProviderChange}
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

              {/* API Key — shown FIRST so model auto-discovers on paste */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={handleApiKeyChange}
                  placeholder="Paste your API key here — models auto-discover"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                />
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Get your key from:{' '}
                  <a
                    href={selectedProviderData?.setup_guide}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    {selectedProviderData?.name} Console
                  </a>
                </p>
              </div>

              {/* Model — auto-discovered, shown as read-only status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Model {isFetchingModels && <span className="text-blue-500 text-xs ml-1">Discovering...</span>}
                </label>

                {isFetchingModels && (
                  <div className="p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded text-xs text-blue-700 dark:text-blue-300">
                    🔍 Discovering available models...
                  </div>
                )}

                {!isFetchingModels && modelName && (
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-sm text-green-700 dark:text-green-300 flex items-center gap-2">
                    <span>✅</span>
                    <span className="font-medium">{dynamicModels.find(m => m.id === modelName)?.displayName || modelName}</span>
                    <span className="text-xs opacity-70">auto-selected</span>
                  </div>
                )}

                {!isFetchingModels && !modelName && (
                  <div className="p-3 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded text-sm text-gray-500 dark:text-gray-400">
                    Paste your API key above — models auto-discover
                  </div>
                )}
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
    </div>
  );
};

export default LLMConfigTab;
