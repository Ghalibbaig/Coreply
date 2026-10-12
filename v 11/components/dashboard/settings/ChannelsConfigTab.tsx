import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';

interface ChannelConfig {
  id: string;
  channel_type: string;
  display_name: string;
  phone_number?: string;
  is_active: boolean;
  is_verified: boolean;
  webhook_url?: string;
  config_metadata?: Record<string, any>;
}

interface ChannelProvider {
  type: string;
  name: string;
  description: string;
  required_credentials: string[];
  setup_guide: string;
  cost_estimate: string;
}

const ChannelsConfigTab: React.FC<{ workspaceId?: string; showToast: (msg: string) => void }> = ({ workspaceId, showToast }) => {
  const [configs, setConfigs] = useState<ChannelConfig[]>([]);
  const [providers, setProviders] = useState<ChannelProvider[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<string>('whatsapp_business_api');
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [isValidating, setIsValidating] = useState(false);

  const channelProvidersList: ChannelProvider[] = [
    {
      type: 'whatsapp_business_api',
      name: 'WhatsApp Business API (Meta Direct)',
      description: 'Direct integration with Meta',
      required_credentials: ['access_token', 'phone_number_id', 'business_account_id', 'webhook_verify_token'],
      setup_guide: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
      cost_estimate: '$0.005-0.04 per message'
    },
    {
      type: 'whatsapp_twilio',
      name: 'WhatsApp Twilio',
      description: 'WhatsApp via Twilio',
      required_credentials: ['account_sid', 'auth_token', 'phone_number'],
      setup_guide: 'https://www.twilio.com/docs/whatsapp',
      cost_estimate: '$0.005 per message'
    },
    {
      type: 'facebook_messenger',
      name: 'Facebook Messenger',
      description: 'Facebook Page Messenger',
      required_credentials: ['page_access_token', 'app_id', 'app_secret', 'page_id', 'verify_token'],
      setup_guide: 'https://developers.facebook.com/docs/messenger-platform',
      cost_estimate: 'Free'
    },
    {
      type: 'instagram_messaging',
      name: 'Instagram Direct Messages',
      description: 'Instagram Business Account',
      required_credentials: ['page_access_token', 'instagram_account_id', 'page_id'],
      setup_guide: 'https://developers.facebook.com/docs/messenger-platform/instagram',
      cost_estimate: 'Free'
    },
    {
      type: 'twilio_sms',
      name: 'Twilio SMS',
      description: 'Text Messages via Twilio',
      required_credentials: ['account_sid', 'auth_token', 'phone_number'],
      setup_guide: 'https://www.twilio.com/docs/sms',
      cost_estimate: '$0.0075-0.05 per SMS'
    }
  ];

  useEffect(() => {
    fetchConfigs();
    setProviders(channelProvidersList);
  }, [workspaceId]);

  const fetchConfigs = async () => {
    if (!workspaceId) return;
    try {
      setIsLoading(true);
      const response = await fetch(`/api/channels/config`, {
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        }
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};

      if (!response.ok) {
        throw new Error((data as any)?.error || 'Failed to load channel configs');
      }

      if (data.success) {
        setConfigs(data.channels || []);
      }
    } catch (error) {
      console.error('Error fetching channel configs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChannelChange = (channelType: string) => {
    setSelectedChannel(channelType);
    setCredentials({});
    setPhoneNumber('');
  };

  const handleCredentialChange = (field: string, value: string) => {
    setCredentials(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleValidate = async () => {
    const provider = providers.find(p => p.type === selectedChannel);
    if (!provider) return;

    const missingFields = provider.required_credentials.filter(field => !credentials[field]);
    if (missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return;
    }

    setIsValidating(true);
    try {
      const response = await fetch(`/api/channels/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          channel_type: selectedChannel,
          credentials
        })
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};
      if (!response.ok) {
        throw new Error((data as any)?.error || 'Failed to validate channel configuration');
      }
      if (data.valid) {
        showToast('✅ Channel credentials are valid!');
      } else {
        showToast(`❌ ${data.error || 'Invalid credentials'}`);
      }
    } catch (error) {
      showToast('Error validating credentials');
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    const provider = providers.find(p => p.type === selectedChannel);
    if (!provider) return;

    const missingFields = provider.required_credentials.filter(field => !credentials[field]);
    if (missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return;
    }

    try {
      const response = await fetch(`/api/channels/config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          channel_type: selectedChannel,
          display_name: displayName || provider.name,
          phone_number: phoneNumber || undefined,
          credentials
        })
      });

      const data = await response.json();
      if (data.success) {
        showToast('✅ Channel configured successfully!');
        setIsModalOpen(false);
        setDisplayName('');
        setPhoneNumber('');
        setCredentials({});
        fetchConfigs();
      } else {
        showToast(`❌ ${data.error}`);
      }
    } catch (error) {
      showToast('Error saving configuration');
    }
  };

  const handleDelete = async (channelId: string, channelType: string) => {
    try {
      const response = await fetch(`/api/channels/config/${channelType}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        }
      });

      if (response.ok) {
        showToast('✅ Channel configuration deleted');
        fetchConfigs();
      }
    } catch (error) {
      showToast('Error deleting configuration');
    }
  };

  const handleGlobalAiToggle = async (config: ChannelConfig, enabled: boolean) => {
    try {
      const session = await supabase.auth.getSession();
      const response = await fetch(`/api/channels/config/${config.channel_type}/global-ai`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.data.session?.access_token || ''}`
        },
        body: JSON.stringify({ enabled }),
      });

      const data = await response.json();
      if (!response.ok || !data?.success) {
        showToast(`❌ ${data?.error || 'Failed to update WhatsApp AI mode'}`);
        return;
      }

      showToast(enabled ? '✅ WhatsApp AI is now globally ON' : '✅ WhatsApp AI is now globally OFF');
      fetchConfigs();
    } catch (error) {
      showToast('Error updating WhatsApp AI mode');
    }
  };

  const selectedProvider = providers.find(p => p.type === selectedChannel);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Messaging Channels</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Connect your WhatsApp, Facebook, Instagram, or SMS. Bring your own credentials.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <span>+</span> Add Channel
        </button>
      </div>

      {/* Configured Channels */}
      {configs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {configs.map(config => {
            const provider = providers.find(p => p.type === config.channel_type);
            const isWhatsApp = config.channel_type === 'whatsapp_business_api' || config.channel_type === 'whatsapp_twilio';
            const globalAiEnabled = config.config_metadata?.global_ai_enabled !== false;
            return (
              <div key={config.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white">{config.display_name}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{provider?.name}</p>
                    {config.phone_number && (
                      <p className="text-sm text-gray-600 dark:text-gray-400">📱 {config.phone_number}</p>
                    )}
                    <div className="flex gap-2 mt-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        config.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                      }`}>
                        {config.is_active ? '✅ Active' : '⊘ Inactive'}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        config.is_verified ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                      }`}>
                        {config.is_verified ? '✓ Verified' : '⚠ Pending'}
                      </span>
                    </div>
                    {config.webhook_url && (
                      <div className="mt-3 p-3 bg-gray-100 dark:bg-gray-700 rounded text-xs font-mono text-gray-700 dark:text-gray-300 break-all">
                        Webhook: {config.webhook_url}
                      </div>
                    )}
                    {isWhatsApp && (
                      <div className="mt-3 p-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">WhatsApp AI Auto-Reply</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300">
                              Global OFF keeps receive/send active and lets you enable AI per chat in Inbox.
                            </p>
                          </div>
                          <button
                            onClick={() => handleGlobalAiToggle(config, !globalAiEnabled)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                              globalAiEnabled
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200'
                                : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200'
                            }`}
                          >
                            {globalAiEnabled ? 'Global AI: ON' : 'Global AI: OFF'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleDelete(config.id, config.channel_type)}
                    className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 ml-2"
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
          <p className="text-gray-600 dark:text-gray-400">No channels configured yet</p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Add your first messaging channel to get started</p>
        </div>
      )}

      {/* Configuration Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Messaging Channel</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Channel Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Channel Type
                </label>
                <select
                  value={selectedChannel}
                  onChange={(e) => handleChannelChange(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  {providers.map(p => (
                    <option key={p.type} value={p.type}>{p.name}</option>
                  ))}
                </select>
                {selectedProvider && (
                  <div className="mt-2">
                    <p className="text-sm text-gray-600 dark:text-gray-400">{selectedProvider.description}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                      📊 Cost: {selectedProvider.cost_estimate}
                    </p>
                  </div>
                )}
              </div>

              {/* Display Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Channel Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={selectedProvider?.name}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                />
              </div>

              {/* Phone Number (if applicable) */}
              {['whatsapp_business_api', 'whatsapp_twilio', 'twilio_sms'].includes(selectedChannel) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Phone Number (optional)
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+1 (555) 123-4567"
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                  />
                </div>
              )}

              {/* Credentials Fields */}
              {selectedProvider && (
                <div className="space-y-4">
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-xs text-blue-700 dark:text-blue-200">
                      📖 Setup Guide: 
                      <a href={selectedProvider.setup_guide} target="_blank" rel="noopener noreferrer" className="underline ml-1">
                        {selectedProvider.name} Documentation
                      </a>
                    </p>
                  </div>
                  
                  {selectedProvider.required_credentials.map(field => (
                    <div key={field}>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 capitalize">
                        {field.replace(/_/g, ' ')}
                      </label>
                      <input
                        type={field.includes('token') || field.includes('key') || field.includes('secret') ? 'password' : 'text'}
                        value={credentials[field] || ''}
                        onChange={(e) => handleCredentialChange(field, e.target.value)}
                        placeholder={`Enter ${field}`}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500"
                      />
                    </div>
                  ))}
                </div>
              )}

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

export default ChannelsConfigTab;
