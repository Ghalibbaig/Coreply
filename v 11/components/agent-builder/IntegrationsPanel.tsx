
import React, { useEffect, useRef, useState } from 'react';
import { GoogleIcon } from '../icons/GoogleIcon';
import { ShopifyIcon } from '../icons/ShopifyIcon';
import { WooCommerceIcon } from '../icons/WooCommerceIcon';
import { CalendarIcon } from '../icons/CalendarIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { SlackIcon } from '../icons/SlackIcon';
import { ClipboardListIcon } from '../icons/ClipboardListIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { TelegramIcon } from '../icons/TelegramIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { useConfig } from '../../context/ConfigContext';
import { supabase } from '../../lib/supabase';
import { apiUrl } from '../../lib/apiBase';

interface IntegrationsPanelProps {
    showToast: (message: string) => void;
    workspaceId?: string;
}

interface IntegrationField {
    key: string;
    label: string;
    placeholder: string;
    type: 'text' | 'password' | 'url';
    required?: boolean;
}

interface IntegrationDefinition {
    id: string;
    name: string;
    description: string;
    category: 'Ecommerce' | 'Productivity' | 'Communication';
    icon: React.FC<any>;
    steps: string[];
    fields: IntegrationField[];
}

// Maps integration IDs to server channel_type strings for secure storage
const INTEGRATION_CHANNEL_TYPE: Record<string, string> = {
    'whatsapp': 'whatsapp_business_api',
    'facebook': 'facebook_messenger',
    'instagram': 'instagram_messaging',
    'telegram': 'telegram_bot',
    'shopify': 'shopify',
    'woocommerce': 'woocommerce',
    'slack': 'slack_webhook',
    'google-sheets': 'google_sheets',
    'google-calendar': 'google_calendar',
};

const AVAILABLE_INTEGRATIONS: IntegrationDefinition[] = [
    {
        id: 'whatsapp',
        name: 'WhatsApp Business',
        description: 'Connect Meta WhatsApp Cloud API for inbound/outbound messaging.',
        category: 'Communication',
        icon: WhatsAppIcon,
        steps: [
            'Open Meta Developers and create/select your app.',
            'Enable WhatsApp product and copy Access Token + Phone Number ID.',
            'Copy your Business Account ID and choose a webhook verify token.',
            'Paste all fields below and save to secure encrypted storage.'
        ],
        fields: [
            { key: 'access_token', label: 'Access Token', placeholder: 'EAAG...', type: 'password', required: true },
            { key: 'phone_number_id', label: 'Phone Number ID', placeholder: '1234567890', type: 'text', required: true },
            { key: 'business_account_id', label: 'Business Account ID', placeholder: 'WhatsApp Business Account ID', type: 'text', required: true },
            { key: 'webhook_verify_token', label: 'Webhook Verify Token', placeholder: 'Custom verify token', type: 'password', required: true }
        ]
    },
    {
        id: 'telegram',
        name: 'Telegram Bot',
        description: 'Connect a Telegram bot. CoReply verifies the bot token, stores it encrypted, and registers a protected webhook.',
        category: 'Communication',
        icon: TelegramIcon,
        steps: [
            'In Telegram, open @BotFather and create a bot with /newbot.',
            'Copy the bot token BotFather gives you and paste it below.',
            'CoReply will verify the token and configure an encrypted webhook automatically.',
            'Users must start a chat with your bot before it can reply to them.'
        ],
        fields: [
            { key: 'bot_token', label: 'Telegram Bot Token', placeholder: '123456789:AA...', type: 'password', required: true }
        ]
    },
    {
        id: 'facebook',
        name: 'Facebook Messenger',
        description: 'Connect your Facebook Page for DM automation.',
        category: 'Communication',
        icon: FacebookIcon,
        steps: [
            'Create/select a Meta app and enable Messenger.',
            'Generate your Page Access Token.',
            'Collect App ID, App Secret, Page ID, and a verify token.',
            'Paste all fields below and save securely.'
        ],
        fields: [
            { key: 'page_access_token', label: 'Page Access Token', placeholder: 'EAAG...', type: 'password', required: true },
            { key: 'app_id', label: 'App ID', placeholder: 'Meta app id', type: 'text', required: true },
            { key: 'app_secret', label: 'App Secret', placeholder: 'Meta app secret', type: 'password', required: true },
            { key: 'page_id', label: 'Page ID', placeholder: 'Facebook page id', type: 'text', required: true },
            { key: 'verify_token', label: 'Webhook Verify Token', placeholder: 'Custom verify token', type: 'password', required: true }
        ]
    },
    {
        id: 'instagram',
        name: 'Instagram Messaging',
        description: 'Connect Instagram Business inbox with your AI agent.',
        category: 'Communication',
        icon: InstagramIcon,
        steps: [
            'Use a Meta app linked to your Instagram Business account.',
            'Generate a Page Access Token with messaging permissions.',
            'Copy Instagram Account ID and Page ID.',
            'Paste below and save securely.'
        ],
        fields: [
            { key: 'page_access_token', label: 'Page Access Token', placeholder: 'EAAG...', type: 'password', required: true },
            { key: 'instagram_account_id', label: 'Instagram Account ID', placeholder: 'Instagram business id', type: 'text', required: true },
            { key: 'page_id', label: 'Page ID', placeholder: 'Linked Facebook page id', type: 'text', required: true }
        ]
    },
    { 
        id: 'google-sheets', 
        name: 'Google Sheets', 
        description: 'Sign in with Google and write bookings to a spreadsheet in that account.',
        category: 'Productivity', 
        icon: ClipboardListIcon,
        steps: [
            'Click Connect with Google and approve Sheets access.',
            'CoReply creates a “CoReply Bookings” spreadsheet in that Google account.',
            'New bookings are added as rows. No webhook is required.'
        ],
        fields: []
    },
    { 
        id: 'google-calendar', 
        name: 'Google Calendar', 
        description: 'Sign in with Google and add each booking to that account’s calendar.',
        category: 'Productivity', 
        icon: CalendarIcon,
        steps: [
            'Click Connect with Google and approve Calendar access.',
            'Bookings are added to the primary calendar of the signed-in account.',
            'No webhook is required.'
        ],
        fields: []
    },
    { 
        id: 'shopify', 
        name: 'Shopify', 
        description: 'Connect products, orders, and inventory status.', 
        category: 'Ecommerce', 
        icon: ShopifyIcon,
        steps: [
            "Go to Shopify Admin > Settings > Apps and sales channels.",
            "Click 'Develop apps' > 'Create an app'.",
            "Configure Admin API scopes (read_products, read_orders).",
            "Install the app and reveal the Admin API Access Token."
        ],
        fields: [
            { key: 'shopUrl', label: 'Shop URL', placeholder: 'your-store.myshopify.com', type: 'url', required: true },
            { key: 'accessToken', label: 'Admin API Access Token', placeholder: 'shpat_...', type: 'password', required: true }
        ]
    },
    { 
        id: 'woocommerce', 
        name: 'WooCommerce', 
        description: 'Sync your WordPress store products.', 
        category: 'Ecommerce', 
        icon: WooCommerceIcon,
        steps: [
            "Go to WordPress Admin > WooCommerce > Settings > Advanced > REST API.",
            "Click 'Add key'.",
            "Set Permissions to 'Read/Write'.",
            "Generate API Key and copy the Consumer Key and Secret."
        ],
        fields: [
            { key: 'storeUrl', label: 'Store URL', placeholder: 'https://your-site.com', type: 'url', required: true },
            { key: 'consumerKey', label: 'Consumer Key', placeholder: 'ck_...', type: 'text', required: true },
            { key: 'consumerSecret', label: 'Consumer Secret', placeholder: 'cs_...', type: 'password', required: true }
        ]
    },
    { 
        id: 'slack', 
        name: 'Slack', 
        description: 'Send notifications to your team channels.', 
        category: 'Communication', 
        icon: SlackIcon,
        steps: [
            "Go to api.slack.com/apps and create a new app.",
            "Activate 'Incoming Webhooks'.",
            "Click 'Add New Webhook to Workspace' and select a channel.",
            "Copy the Webhook URL."
        ],
        fields: [
            { key: 'webhookUrl', label: 'Webhook URL', placeholder: 'https://hooks.slack.com/services/...', type: 'url', required: true }
        ]
    },
];

const IntegrationsPanel: React.FC<IntegrationsPanelProps> = ({ showToast, workspaceId }) => {
    const { config, setConfig } = useConfig();
    const [selectedIntegration, setSelectedIntegration] = useState<IntegrationDefinition | null>(null);
    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
    const [isOAuthConnecting, setIsOAuthConnecting] = useState(false);
    const metaOAuthOrigin = useRef<string | null>(null);
    const metaOAuthPopup = useRef<Window | null>(null);

    useEffect(() => {
        let cancelled = false;

        const syncBackendConnections = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session?.access_token) return;

                const response = await fetch(apiUrl('/api/channels/config'), {
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                        ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
                    },
                });
                const payload = await response.json().catch(() => ({}));
                if (cancelled || !response.ok || payload.success !== true) return;

                const backendChannels = Array.isArray(payload.channels) ? payload.channels : [];
                const reverseChannelMap: Record<string, string> = {
                    whatsapp_business_api: 'whatsapp',
                    facebook_messenger: 'facebook',
                    instagram_messaging: 'instagram',
                    telegram_bot: 'telegram',
                    shopify: 'shopify',
                    woocommerce: 'woocommerce',
                    slack_webhook: 'slack',
                    google_sheets: 'google-sheets',
                    google_calendar: 'google-calendar',
                };

                const backendActive = backendChannels
                    .filter((channel: any) => channel.is_active)
                    .map((channel: any) => reverseChannelMap[channel.channel_type])
                    .filter((id: string | undefined): id is string => Boolean(id));

                if (backendActive.length === 0) return;

                setConfig(prev => {
                    const activeIntegrations = Array.from(new Set([
                        ...prev.activeIntegrations,
                        ...backendActive,
                    ]));
                    const integrationConfig = { ...prev.integrationConfig };
                    backendActive.forEach((id: string) => {
                        integrationConfig[id] = {
                            ...(integrationConfig[id] || {}),
                            connected: true,
                            _securelyStored: true,
                        };
                    });
                    return {
                        ...prev,
                        activeIntegrations,
                        integrationConfig,
                    };
                });
            } catch (error) {
                console.error('Could not sync backend integration status:', error);
            }
        };

        void syncBackendConnections();
        return () => {
            cancelled = true;
        };
    }, [workspaceId, setConfig]);

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            if (!metaOAuthOrigin.current || event.origin !== metaOAuthOrigin.current || event.source !== metaOAuthPopup.current) return;
            const data = event.data as any;
            if (!data || (data.type !== 'meta_oauth_result' && data.type !== 'google_oauth_result')) return;
            metaOAuthOrigin.current = null;
            metaOAuthPopup.current = null;
            setIsOAuthConnecting(false);
            if (!data.success) {
                showToast(typeof data.error === 'string' ? data.error : 'Meta OAuth connection failed.');
                return;
            }
            if (!data.integrationId) {
                showToast('Meta OAuth completed without a verified channel result.');
                return;
            }

            const integrationId = data.integrationId as string;
            const nextIntegrations = Array.from(new Set([...config.activeIntegrations, integrationId]));
            const nextConfig = {
                ...config.integrationConfig,
                [integrationId]: {
                    connected: true,
                    _securelyStored: true,
                },
            };

            setConfig(prev => ({
                ...prev,
                activeIntegrations: nextIntegrations,
                integrationConfig: nextConfig,
            }));
            if (selectedIntegration?.id === integrationId) {
                setSelectedIntegration(null);
            }

            if (data.type === 'google_oauth_result') {
                const label = integrationId === 'google-calendar' ? 'Google Calendar' : 'Google Sheets';
                const account = typeof data.email === 'string' && data.email ? ` as ${data.email}` : '';
                showToast(`${label} connected${account}. Save to update this agent.`);
                return;
            }
            showToast(`${integrationId === 'facebook' ? 'Facebook Messenger' : 'Instagram Messaging'} connected and stored securely. Commit changes to sync the agent status.`);
        };

        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [config.activeIntegrations, config.integrationConfig, selectedIntegration?.id, setConfig, showToast]);

    const handleIntegrationClick = async (integration: IntegrationDefinition) => {
        const isConnected = config.activeIntegrations.includes(integration.id);
        
        if (isConnected) {
            // If already connected, disconnect
            if (disconnectingId) return;
            setDisconnectingId(integration.id);
            const channelType = INTEGRATION_CHANNEL_TYPE[integration.id];
            if (channelType) {
                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    if (!session?.access_token) {
                        throw new Error('Please sign in again before disconnecting.');
                    }
                    const response = await fetch(apiUrl(`/api/channels/config/${channelType}`), {
                        method: 'DELETE',
                        headers: {
                            Authorization: `Bearer ${session.access_token}`,
                            ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
                        },
                    });
                    const result = await response.json().catch(() => ({}));
                    if (!response.ok || result.success !== true) {
                        throw new Error(result.error || 'Backend disconnection was not confirmed.');
                    }
                } catch (error) {
                    console.error(`Could not disconnect ${integration.name}:`, error);
                    const message = error instanceof Error ? error.message : 'Disconnect failed.';
                    showToast(message);
                    setDisconnectingId(null);
                    return;
                }
            }
            
            setConfig(prev => {
                const nextIntegrationConfig = { ...prev.integrationConfig };
                delete nextIntegrationConfig[integration.id];
                return {
                    ...prev,
                    activeIntegrations: prev.activeIntegrations.filter(id => id !== integration.id),
                    integrationConfig: nextIntegrationConfig,
                };
            });
            showToast(`${integration.name} disconnected from the workspace. Save to update this agent.`);
            setDisconnectingId(null);
        } else {
            // Open setup modal, preload existing values if any
            if (integration.id === 'google-sheets' || integration.id === 'google-calendar') {
                await handleGoogleOAuthConnect(integration.id);
                return;
            }
            setFormValues(config.integrationConfig[integration.id] || {});
            setSelectedIntegration(integration);
        }
    };

    const handleMetaOAuthConnect = async (provider: 'facebook' | 'instagram') => {
        try {
            setIsOAuthConnecting(true);
            metaOAuthOrigin.current = null;
            metaOAuthPopup.current = null;
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            if (!token) {
                showToast('Please sign in again to connect Meta channels');
                setIsOAuthConnecting(false);
                return;
            }

            const wsId = workspaceId || null;
            const bootstrapResponse = await fetch(apiUrl('/api/channels/oauth/meta/start'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    ...(wsId ? { 'x-workspace-id': wsId } : {}),
                },
                body: JSON.stringify({ provider, ...(wsId ? { workspace_id: wsId } : {}) }),
            });

            const bootstrapPayload = await bootstrapResponse.json().catch(() => ({}));
            if (!bootstrapResponse.ok || !bootstrapPayload.auth_url || !bootstrapPayload.callback_origin) {
                throw new Error(bootstrapPayload.error || 'Failed to initialize Meta OAuth');
            }

            const popupUrl = String(bootstrapPayload.auth_url);
            const callbackOrigin = new URL(String(bootstrapPayload.callback_origin)).origin;
            const width = 640;
            const height = 760;
            const left = Math.max(0, Math.round((window.screen.width - width) / 2));
            const top = Math.max(0, Math.round((window.screen.height - height) / 2));
            const popup = window.open(
                popupUrl,
                'meta_oauth_connect',
                `popup=yes,width=${width},height=${height},left=${left},top=${top}`
            );
            if (!popup) throw new Error('The Meta OAuth popup was blocked by the browser.');
            metaOAuthOrigin.current = callbackOrigin;
            metaOAuthPopup.current = popup;
        } catch (err) {
            console.error('Failed to start Meta OAuth', err);
            metaOAuthOrigin.current = null;
            metaOAuthPopup.current = null;
            setIsOAuthConnecting(false);
            const message = err instanceof Error ? err.message : 'Could not start Meta OAuth.';
            showToast(`${message} Please use manual credentials below if needed.`);
        }
    };

    const handleGoogleOAuthConnect = async (provider: 'google-sheets' | 'google-calendar') => {
        try {
            setIsOAuthConnecting(true);
            metaOAuthOrigin.current = null;
            metaOAuthPopup.current = null;
            const width = 520;
            const height = 720;
            const left = Math.max(0, Math.round((window.screen.width - width) / 2));
            const top = Math.max(0, Math.round((window.screen.height - height) / 2));
            const popup = window.open(
                '',
                'google_oauth_connect',
                `popup=yes,width=${width},height=${height},left=${left},top=${top}`
            );
            if (!popup) throw new Error('The Google sign-in window was blocked by the browser.');
            metaOAuthPopup.current = popup;

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            if (!token) {
                popup.close();
                showToast('Please sign in again to connect Google.');
                setIsOAuthConnecting(false);
                return;
            }

            const wsId = workspaceId || null;
            const bootstrapResponse = await fetch(apiUrl('/api/channels/oauth/google/start'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    ...(wsId ? { 'x-workspace-id': wsId } : {}),
                },
                body: JSON.stringify({ provider, ...(wsId ? { workspace_id: wsId } : {}) }),
            });

            const bootstrapPayload = await bootstrapResponse.json().catch(() => ({}));
            if (!bootstrapResponse.ok || !bootstrapPayload.auth_url || !bootstrapPayload.callback_origin) {
                throw new Error(bootstrapPayload.error || 'Google sign-in could not start.');
            }

            const popupUrl = String(bootstrapPayload.auth_url);
            const callbackOrigin = new URL(String(bootstrapPayload.callback_origin)).origin;
            popup.location.href = popupUrl;
            metaOAuthOrigin.current = callbackOrigin;
            metaOAuthPopup.current = popup;
        } catch (err) {
            console.error('Failed to start Google OAuth', err);
            metaOAuthPopup.current?.close();
            metaOAuthOrigin.current = null;
            metaOAuthPopup.current = null;
            setIsOAuthConnecting(false);
            const message = err instanceof Error ? err.message : 'Could not start Google sign-in.';
            showToast(message);
        }
    };

const handleConfirmConnection = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedIntegration) return;
        setIsSaving(true);

        // Attempt to save credentials to the encrypted backend
        const channelType = INTEGRATION_CHANNEL_TYPE[selectedIntegration.id];
        let securelyStored = false;
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token || !channelType) {
                throw new Error('Sign in and use an integration with secure storage enabled.');
            }
            if (session?.access_token && channelType) {
                const credentials = Object.fromEntries(selectedIntegration.fields.flatMap(field => {
                    const value = formValues[field.key];
                    return typeof value === 'string' && value.trim() ? [[field.key, value]] : [];
                }));
                const resp = await fetch(apiUrl('/api/channels/config'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                        ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
                    },
                    body: JSON.stringify({
                        channel_type: channelType,
                        display_name: selectedIntegration.name,
                        credentials,
                    }),
                });
                const result = await resp.json().catch(() => ({}));
                if (!resp.ok || result.success !== true) {
                    throw new Error(result.error || 'The server did not confirm encrypted credential storage.');
                }
                securelyStored = true;
            }
        } catch (err) {
            console.error('Secure integration connection failed:', err);
            const message = err instanceof Error ? err.message : 'Secure credential storage failed.';
            showToast(`Could not connect ${selectedIntegration.name}: ${message}`);
            setIsSaving(false);
            return;
        }

        const newIntegrations = Array.from(new Set([...config.activeIntegrations, selectedIntegration.id]));
        const newConfig = {
            ...config.integrationConfig,
            [selectedIntegration.id]: { connected: true, _securelyStored: securelyStored }
        };

        setConfig(prev => ({
            ...prev,
            activeIntegrations: newIntegrations,
            integrationConfig: newConfig
        }));

        setIsSaving(false);
        showToast(`${selectedIntegration.name} connected and stored securely. Commit changes to sync the agent status.`);
        setSelectedIntegration(null);
    };

    const categories = Array.from(new Set(AVAILABLE_INTEGRATIONS.map(i => i.category)));

    return (
        <div className="w-full h-full overflow-y-auto p-4 md:p-8 bg-gray-100 dark:bg-gray-800">
            <div className="max-w-5xl mx-auto">
                <h2 className="text-2xl font-bold mb-2 text-gray-900 dark:text-white">Integrations</h2>
                <p className="text-gray-600 dark:text-gray-400 mb-8">Supercharge your agent by connecting it to your favorite tools and platforms.</p>

                <div className="space-y-8">
                    {categories.map(category => (
                        <div key={category}>
                            <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">{category}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {AVAILABLE_INTEGRATIONS.filter(i => i.category === category).map(integration => {
                                    const Icon = integration.icon;
                                    const isConnected = config.activeIntegrations.includes(integration.id);
                                    const integrationConfig = config.integrationConfig[integration.id] || {};
                                    const isSecurelyStored = integrationConfig._securelyStored === true || integrationConfig.credentialsStoredSecurely === true;
                                    
                                    return (
                                        <div key={integration.id} className={`bg-white dark:bg-gray-900 p-6 rounded-xl shadow-sm border transition-all duration-200 hover:shadow-md ${isConnected ? 'border-green-500 ring-1 ring-green-500/20' : 'border-gray-200 dark:border-gray-700'}`}>
                                            <div className="flex justify-between items-start mb-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isConnected ? 'bg-green-100 text-green-600 dark:bg-green-900/30' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'}`}>
                                                    <Icon className="w-6 h-6" />
                                                </div>
                                                <div className="flex flex-col items-end gap-1">
                                                    {isConnected && <span className="bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400 text-[10px] px-2 py-1 rounded-full font-bold uppercase flex items-center gap-1"><CheckCircleIcon className="w-3 h-3" /> Active</span>}
                                                    {isConnected && isSecurelyStored && (
                                                        <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/40">🔒 Secured</span>
                                                    )}
                                                    {isConnected && !isSecurelyStored && (
                                                        <span title="Secure storage has not been confirmed for this existing connection." className="text-[8px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 px-1.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/40">Storage unverified</span>
                                                    )}
                                                </div>
                                            </div>
                                            <h4 className="font-bold text-gray-900 dark:text-white mb-1">{integration.name}</h4>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 h-10 line-clamp-2">{integration.description}</p>
                                            {isConnected && !isSecurelyStored && INTEGRATION_CHANNEL_TYPE[integration.id] && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (integration.id === 'google-sheets' || integration.id === 'google-calendar') {
                                                            void handleGoogleOAuthConnect(integration.id);
                                                            return;
                                                        }
                                                        setFormValues(config.integrationConfig[integration.id] || {});
                                                        setSelectedIntegration(integration);
                                                    }}
                                                    className="w-full mb-2 py-2 rounded-xl text-xs font-bold text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 hover:bg-primary-50 dark:hover:bg-primary-900/20"
                                                >
                                                    Secure existing credentials
                                                </button>
                                            )}
                                            <button 
                                                onClick={() => handleIntegrationClick(integration)}
                                                disabled={disconnectingId !== null}
                                                className={`w-full py-2.5 rounded-xl text-sm font-bold tracking-wide transition-colors ${isConnected ? 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-red-500' : 'bg-primary-600 text-white hover:bg-primary-700 shadow-lg shadow-primary-500/20'}`}
                                            >
                                                {isConnected ? 'Disconnect' : (integration.id === 'google-sheets' || integration.id === 'google-calendar') ? (isOAuthConnecting ? 'Opening Google...' : 'Connect with Google') : 'Connect'}
                                            </button>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* CONFIGURATION MODAL */}
            {selectedIntegration && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0F1115] w-full max-w-[95vw] sm:max-w-lg rounded-3xl shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-gray-50/50 dark:bg-white/[0.02]">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white dark:bg-gray-800 rounded-xl flex items-center justify-center shadow-sm border border-gray-100 dark:border-white/5">
                                    <selectedIntegration.icon className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                                </div>
                                <div>
                                    <h3 className="font-black text-lg text-gray-900 dark:text-white leading-tight">Connect {selectedIntegration.name}</h3>
                                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{selectedIntegration.category}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedIntegration(null)} className="p-2 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full transition-colors">
                                <CloseIcon className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        
                        <div className="p-8 overflow-y-auto custom-scrollbar">
                            <div className="mb-8">
                                <h4 className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span> Setup Instructions
                                </h4>
                                <ol className="space-y-4">
                                    {selectedIntegration.steps.map((step, idx) => (
                                        <li key={idx} className="flex gap-4 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 text-xs font-bold flex items-center justify-center border border-gray-200 dark:border-gray-700">{idx + 1}</span>
                                            <span className="pt-0.5">{step}</span>
                                        </li>
                                    ))}
                                </ol>
                            </div>

                            {(selectedIntegration.id === 'google-sheets' || selectedIntegration.id === 'google-calendar') && (
                                <div className="mb-8 rounded-2xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-900/10 p-4">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-3">Google account</p>
                                    <p className="text-sm text-emerald-900/90 dark:text-emerald-100/90 mb-4">Sign in with the Google account that should receive bookings. This is not a webhook.</p>
                                    <button
                                        type="button"
                                        onClick={() => handleGoogleOAuthConnect(selectedIntegration.id as 'google-sheets' | 'google-calendar')}
                                        disabled={isOAuthConnecting}
                                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase tracking-wider hover:bg-emerald-700 disabled:opacity-60"
                                    >
                                        {isOAuthConnecting ? 'Opening Google...' : 'Connect with Google'}
                                    </button>
                                </div>
                            )}

                            {(selectedIntegration.id === 'facebook' || selectedIntegration.id === 'instagram') && (
                                <div className="mb-8 rounded-2xl border border-blue-200/70 dark:border-blue-500/20 bg-blue-50/70 dark:bg-blue-900/10 p-4">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-3">Quick Connect</p>
                                    <p className="text-sm text-blue-800/90 dark:text-blue-200/90 mb-4">Authenticate directly with Meta and auto-fill credentials securely.</p>
                                    <button
                                        type="button"
                                        onClick={() => handleMetaOAuthConnect(selectedIntegration.id as 'facebook' | 'instagram')}
                                        disabled={isOAuthConnecting}
                                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-wider hover:bg-blue-700 disabled:opacity-60"
                                    >
                                        {isOAuthConnecting ? 'Opening Meta Login...' : 'Connect with Facebook'}
                                    </button>
                                </div>
                            )}

                            {selectedIntegration.fields.length > 0 && (
                            <form id="integration-form" onSubmit={handleConfirmConnection} className="space-y-5">
                                <h4 className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span> Configuration
                                </h4>
                                {selectedIntegration.fields.map((field) => (
                                    <div key={field.key}>
                                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">{field.label}</label>
                                        <input
                                            type={field.type}
                                            required={field.required !== false}
                                            className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all placeholder:text-gray-400"
                                            placeholder={field.placeholder}
                                            value={formValues[field.key] || ''}
                                            onChange={(e) => setFormValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                                        />
                                    </div>
                                ))}
                            </form>
                            )}
                        </div>

                        <div className="p-6 border-t border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02] flex justify-end gap-3">
                            <button 
                                onClick={() => setSelectedIntegration(null)} 
                                className="px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/5 transition-colors"
                            >
                                Cancel
                            </button>
                            {selectedIntegration.fields.length > 0 && <button 
                                type="submit" 
                                form="integration-form"
                                disabled={isSaving}
                                className="px-8 py-3 rounded-xl text-xs font-bold uppercase tracking-wider bg-primary-600 text-white hover:bg-primary-700 shadow-xl shadow-primary-500/20 transition-all active:scale-95 disabled:opacity-60 flex items-center gap-2"
                            >
                                {isSaving ? (
                                    <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</>
                                ) : (
                                    <>🔒 Save &amp; Connect</>
                                )}
                            </button>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IntegrationsPanel;
