
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowLeft, Globe, Menu, Monitor, Phone, Plus, Settings2, Smartphone, Tablet, X } from 'lucide-react';
import { Agent, AgentChannel, ChatbotConfig, TranscriptEntry } from '../../types';
import ToolsMcpTab from '../agents/ToolsMcpTab';
import { ConfigProvider, useConfig } from '../../context/ConfigContext';
import ChatbotPreview from '../ChatbotPreview';
import BuilderPanel, { buildFlowFromAgentConfig } from '../BuilderPanel';
import TrainPanel from '../agent-builder/TrainPanel';
import IntegrationsPanel from '../agent-builder/IntegrationsPanel';
import PublishPanel from '../agent-builder/PublishPanel';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { CHANNEL_ICONS } from '../../utils/constants';
import { supabase } from '../../lib/supabase';
import MobileDrawerHeader from './common/MobileDrawerHeader';
import VisualFlowBuilder from '../VisualFlowBuilder';
import VoiceChannelCard from '../agents/VoiceChannelCard';
import DeployPanel from '../agents/DeployPanel';
import { availableDays } from '../../server/services/widgetSchedule';

interface AgentBuilderScreenProps {
    agent: Agent & { workspaceId?: string; workspace_id?: string };
    workspaceName: string;
    onBack: () => void;
    showToast: (message: string) => void;
    onUpdateAgent: (savedConfig: ChatbotConfig) => void;
    onAgentStatusChange: (status: Agent['status']) => void;
    initialChannel?: AgentChannel | undefined;
}

type BuilderPreviewSession = {
    messages: TranscriptEntry[];
    inputValue: string;
    activeConversationId: string | null;
    historyList: any[];
    isFormSubmitted: boolean;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    guestAddress: string;
};

const createEmptyPreviewSession = (): BuilderPreviewSession => ({
    messages: [],
    inputValue: '',
    activeConversationId: null,
    historyList: [],
    isFormSubmitted: false,
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    guestAddress: '',
});


const AgentBuilderContent: React.FC<AgentBuilderScreenProps & { previewDevice: 'mobile' | 'desktop' | 'tablet', setPreviewDevice: (d: 'mobile' | 'desktop' | 'tablet') => void }> = ({ 
    agent, workspaceName, onBack, showToast, onUpdateAgent, onAgentStatusChange, initialChannel, previewDevice, setPreviewDevice
}) => {
    const { config, setConfig, isDirty, resetDirty } = useConfig();
    const [isChangingStatus, setIsChangingStatus] = useState(false);
    const [activeTab, setActiveTab] = useState<'build' | 'train' | 'integrations' | 'publish' | 'tools'>('build');
    const [isVoiceCallMinimized, setIsVoiceCallMinimized] = useState(false);
    const [selectedChannel, setSelectedChannel] = useState<AgentChannel>(() => (initialChannel as AgentChannel) || 'web');
    const [lastNonFlowChannel, setLastNonFlowChannel] = useState<AgentChannel>('web');
    const defaultOptionalChannels: AgentChannel[] = ['voice', 'web', 'whatsapp', 'facebook', 'instagram', 'tiktok', 'telegram', 'email', 'flows', 'integrations'];

    const [customChannels, setCustomChannels] = useState<AgentChannel[]>(() => {
        const saved = config.integrationConfig?.builderCustomChannels;
        if (Array.isArray(saved)) {
            return Array.from(new Set(saved as AgentChannel[]));
        }
        return defaultOptionalChannels;
    });
    const [showChannelPicker, setShowChannelPicker] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
        if (typeof window === 'undefined') return true;
        return window.innerWidth >= 1024;
    });
    const [isChannelSidebarCollapsed, setIsChannelSidebarCollapsed] = useState(() => {
        const saved = localStorage.getItem('channelSidebarCollapsed');
        return saved === 'true';
    });
    const [showAgentInfo, setShowAgentInfo] = useState(false);
    const [previewMode, setPreviewMode] = useState<'studio' | 'live'>('studio');
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);
    const [previewSessions, setPreviewSessions] = useState<Record<string, BuilderPreviewSession>>({});

    const location = useLocation();

    // If URL is a deploy deep-link, switch to publish tab and ensure channel is selected
    useEffect(() => {
        const m = location.pathname.match(/^\/agents\/([^\/]+)\/deploy\/([^\/]+)/i);
        if (m) {
            const channel = m[2] as AgentChannel;
            setActiveTab('publish');
            setSelectedChannel(channel || (initialChannel as AgentChannel) || 'web');
        }
    }, [location.pathname]);

    const DESKTOP_AGENT_CAPSULE_CLASS = 'w-40 px-4 py-3 text-[11px] gap-2.5 rounded-2xl';
    const DESKTOP_SOCIAL_CAPSULE_CLASS = 'w-40 px-4 py-3 text-[11px] gap-2.5 rounded-xl';
    const MOBILE_AGENT_CAPSULE_CLASS = 'gap-3 px-4 py-2.5 rounded-xl text-[10px]';
    const MOBILE_SOCIAL_CAPSULE_CLASS = 'gap-2.5 px-3.5 py-2 rounded-lg text-[10px]';

    const baseAgentCapsule: {
        channel: AgentChannel;
        label: string;
        Icon: React.ComponentType<any>;
        isAgent?: boolean;
        activeClass: string;
        inactiveClass: string;
    } = {
        channel: 'chat',
        label: 'Our Agent',
        Icon: Monitor,
        isAgent: true,
        activeClass: 'bg-primary-600 text-white shadow-lg shadow-primary-500/30',
        inactiveClass: 'bg-white dark:bg-white/5 text-primary-600 dark:text-primary-300 border border-primary-200 dark:border-primary-500/20'
    };

    const optionalCapsuleOptions: Array<{
        channel: AgentChannel;
        label: string;
        Icon: React.ComponentType<any>;
        activeClass: string;
        inactiveClass: string;
    }> = [
        {
            channel: 'voice',
            label: 'Phone Call',
            Icon: Phone,
            activeClass: 'bg-sky-600 text-white shadow-lg shadow-sky-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-500/20'
        },
        {
            channel: 'web',
            label: 'Website',
            Icon: Globe,
            activeClass: 'bg-violet-600 text-white shadow-lg shadow-violet-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-violet-600 dark:text-violet-300 border border-violet-200 dark:border-violet-500/20'
        },
        {
            channel: 'whatsapp',
            label: 'WhatsApp',
            Icon: WhatsAppIcon,
            activeClass: 'bg-[#25D366] text-white shadow-lg shadow-green-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#25D366] border border-green-200 dark:border-green-500/20'
        },
        {
            channel: 'facebook',
            label: 'Facebook',
            Icon: FacebookIcon,
            activeClass: 'bg-[#1877F2] text-white shadow-lg shadow-blue-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#1877F2] border border-blue-200 dark:border-blue-500/20'
        },
        {
            channel: 'instagram',
            label: 'Instagram',
            Icon: InstagramIcon,
            activeClass: 'bg-gradient-to-r from-[#fdf497] via-[#fd5949] via-[#d6249f] to-[#285AEB] text-white shadow-lg shadow-pink-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#d6249f] border border-pink-200 dark:border-pink-500/20'
        },
        {
            channel: 'tiktok',
            label: 'TikTok',
            Icon: CHANNEL_ICONS.tiktok || Globe,
            activeClass: 'bg-black text-white shadow-lg shadow-black/40',
            inactiveClass: 'bg-white dark:bg-white/5 text-gray-800 dark:text-gray-200 border border-gray-300 dark:border-gray-600'
        },
        {
            channel: 'telegram',
            label: 'Telegram',
            Icon: CHANNEL_ICONS.telegram || Globe,
            activeClass: 'bg-[#229ED9] text-white shadow-lg shadow-sky-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#229ED9] border border-sky-200 dark:border-sky-500/20'
        },
        {
            channel: 'email',
            label: 'Email',
            Icon: CHANNEL_ICONS.email || Globe,
            activeClass: 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20'
        },
        {
            channel: 'flows',
            label: 'Flows',
            Icon: CHANNEL_ICONS.flows || Globe,
            activeClass: 'bg-amber-500 text-white shadow-lg shadow-amber-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20'
        },
        {
            channel: 'integrations',
            label: 'Integrations',
            Icon: CHANNEL_ICONS.integrations || Globe,
            activeClass: 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/20'
        },
    ];

    const previewSessionKey = `${agent.id}:${selectedChannel}`;
    const currentPreviewSession = previewSessions[previewSessionKey] || createEmptyPreviewSession();
    const setCurrentPreviewSession = (
        update: BuilderPreviewSession | ((prev: BuilderPreviewSession) => BuilderPreviewSession)
    ) => {
        setPreviewSessions((prev) => {
            const current = prev[previewSessionKey] || createEmptyPreviewSession();
            const next = typeof update === 'function'
                ? (update as (prev: BuilderPreviewSession) => BuilderPreviewSession)(current)
                : update;
            if (next === current) return prev;
            return {
                ...prev,
                [previewSessionKey]: next,
            };
        });
    };

    // Memoize auto-generated flow so it isn't rebuilt on every render
    const autoFlow = useMemo(() => buildFlowFromAgentConfig(config), [config]);

    const customCapsules = optionalCapsuleOptions.filter(item => customChannels.includes(item.channel));
    const sortedPickerChannels = [
        ...optionalCapsuleOptions.filter(item => customChannels.includes(item.channel)),
        ...optionalCapsuleOptions.filter(item => !customChannels.includes(item.channel)),
    ];

    useEffect(() => {
        const saved = config.integrationConfig?.builderCustomChannels;
        if (Array.isArray(saved)) {
            setCustomChannels(saved as AgentChannel[]);
        }
    }, [config.integrationConfig?.builderCustomChannels]);

    useEffect(() => {
        if (selectedChannel !== 'flows') {
            setLastNonFlowChannel(selectedChannel);
        }
    }, [selectedChannel]);

    const handleAddCustomCapsule = () => {
        setShowChannelPicker(true);
    };

    const toggleChannelSidebar = () => {
        const newState = !isChannelSidebarCollapsed;
        setIsChannelSidebarCollapsed(newState);
        localStorage.setItem('channelSidebarCollapsed', String(newState));
    };

    const updateCustomChannels = (nextCustomChannels: AgentChannel[]) => {
        setCustomChannels(nextCustomChannels);
        setConfig(prev => ({
            ...prev,
            integrationConfig: { ...prev.integrationConfig, builderCustomChannels: nextCustomChannels },
        }));
    };

    const handleSelectCustomChannel = (channel: AgentChannel, label: string) => {
        const isAdded = customChannels.includes(channel);

        if (isAdded) {
            const nextCustomChannels = customChannels.filter(ch => ch !== channel);
            updateCustomChannels(nextCustomChannels);
            if (selectedChannel === channel) {
                setSelectedChannel('chat');
            }
            showToast(`${label} capsule removed. Save to apply.`);
            return;
        }

        const nextCustomChannels = [...customChannels, channel];
        updateCustomChannels(nextCustomChannels);
        setSelectedChannel(channel);

        showToast(`${label} capsule added. Save to apply.`);
    };

    const handleSave = async (configToSave = config): Promise<boolean> => {
        setIsSubmitting(true);
        try {
            if (configToSave.bookingSchedule) availableDays(configToSave.bookingSchedule, []);
            const { data, error } = await supabase
                .from('agents')
                .update({ 
                    config: configToSave,
                    name: configToSave.assistantName
                })
                .eq('id', agent.id)
                .select('id')
                .maybeSingle();

            if (error) throw error;
            if (!data) throw new Error('Agent was not saved. Check your workspace access and try again.');
            
            resetDirty(configToSave);
            onUpdateAgent(configToSave);
            showToast("Success: Agent synced to cloud.");
            return true;
        } catch (e: any) {
            console.error("Save error:", e);
            showToast(`Error: ${e.message || "Failed to save"}`);
            return false;
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleStatusChange = async (nextStatus: Agent['status']) => {
        if (nextStatus === 'Live' && isDirty && !(await handleSave())) return;

        setIsChangingStatus(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('Your session expired. Please sign in again.');

            const workspaceId = agent.workspaceId || agent.workspace_id;
            const response = await fetch(`/api/agents/${agent.id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                    ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
                },
                body: JSON.stringify({ status: nextStatus }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload?.error || 'Failed to update agent status');

            onAgentStatusChange(nextStatus);
            showToast(nextStatus === 'Live' ? 'Agent is live.' : 'Agent is offline and back in Draft.');
        } catch (e: any) {
            console.error('Status change error:', e);
            showToast(`Error: ${e.message || 'Failed to update agent status'}`);
        } finally {
            setIsChangingStatus(false);
        }
    };

    // Swipe gesture handlers for mobile tab navigation
    const minSwipeDistance = 50;

    const onTouchStart = (e: React.TouchEvent) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
    };

    const onTouchMove = (e: React.TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;
        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;
        
        const tabs: ('build' | 'train' | 'integrations' | 'tools' | 'publish')[] = ['build', 'train', 'integrations', 'tools', 'publish'];
        const currentIndex = tabs.indexOf(activeTab);
        
        if (isLeftSwipe && currentIndex < tabs.length - 1) {
            setActiveTab(tabs[currentIndex + 1]);
        }
        if (isRightSwipe && currentIndex > 0) {
            setActiveTab(tabs[currentIndex - 1]);
        }
    };

    const renderMainContent = () => {
        switch (activeTab) {
            case 'tools': return <ToolsMcpTab />;
            case 'train': return <TrainPanel onSave={handleSave} />;
            case 'integrations': return <IntegrationsPanel showToast={showToast} workspaceId={agent.workspaceId || agent.workspace_id} />;
            case 'publish': return <DeployPanel agentId={agent.id} channel={selectedChannel === 'chat' ? 'web' : selectedChannel} workspaceId={agent.workspaceId || agent.workspace_id} status={agent.status} isChangingStatus={isChangingStatus} onStatusChange={handleStatusChange} showToast={showToast} />;
            case 'build':
            default:
                const isLivePreview = previewMode === 'live';
                const hasWebsiteUrl = !!config.websiteUrl;
                // Voice channel editor
                if (selectedChannel === 'voice') {
                    return (
                        <div className="w-full h-full p-6">
                            <VoiceChannelCard />
                        </div>
                    );
                }

                // Publish / Deploy panel is handled by the 'publish' switch case above

                // Visual Flow Canvas — full-screen canvas editor
                if (selectedChannel === 'flows') {
                    const flowNodes = (config.flowNodes as any[])?.length ? (config.flowNodes as any[]) : autoFlow.nodes;
                    const flowEdges = (config.flowEdges as any[])?.length ? (config.flowEdges as any[]) : autoFlow.edges;
                    return (
                        <VisualFlowBuilder
                            nodes={flowNodes}
                            edges={flowEdges}
                            onNodesChange={(nodes) => setConfig(prev => ({ ...prev, flowNodes: nodes }))}
                            onEdgesChange={(edges) => setConfig(prev => ({ ...prev, flowEdges: edges }))}
                            onSave={(nodes, edges) => {
                                const nextConfig = { ...config, flowNodes: nodes, flowEdges: edges };
                                setConfig(nextConfig);
                                void handleSave(nextConfig);
                            }}
                            onClose={() => setSelectedChannel(lastNonFlowChannel || 'web')}
                        />
                    );
                }

                return (
                    <div className={`w-full h-full relative flex overflow-hidden transition-colors duration-500 ${isLivePreview && hasWebsiteUrl ? 'bg-white' : 'bg-gray-50 dark:bg-[#08090D]'}`}>
                        {/* Live Website Overlay Mode */}
                        {isLivePreview && hasWebsiteUrl && (
                            <div className="absolute inset-0 z-0 w-full h-full animate-in fade-in duration-1000">
                                <iframe 
                                    src={config.websiteUrl?.startsWith('http') ? config.websiteUrl : `https://${config.websiteUrl}`} 
                                    className="w-full h-full border-none"
                                    title="Website Context Preview"
                                />
                            </div>
                        )}
                        {isLivePreview && !hasWebsiteUrl && (
                            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 dark:from-slate-950 dark:via-blue-950 dark:to-indigo-950" />
                        )}

                        <div className="hidden lg:flex shrink-0 self-stretch p-3 z-30">
                            <div id="agent-builder-channel-sidebar" className={`max-h-full overflow-y-auto custom-scrollbar bg-white/90 dark:bg-[#0D1117]/80 backdrop-blur-xl border border-gray-200/70 dark:border-white/10 rounded-2xl p-3 shadow-[0_12px_40px_rgba(15,23,42,0.16)] motion-safe:transition-[width] motion-safe:duration-200 ${isChannelSidebarCollapsed ? 'w-[72px]' : 'w-48'}`}>
                                <div className="flex flex-col items-center gap-3">
                                    <div className="w-full flex justify-end">
                                        <button
                                            type="button"
                                            onClick={toggleChannelSidebar}
                                            aria-label={isChannelSidebarCollapsed ? "Expand channel sidebar" : "Collapse channel sidebar"}
                                            aria-expanded={!isChannelSidebarCollapsed}
                                            aria-controls="agent-builder-channel-sidebar"
                                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-primary-300"
                                            title={isChannelSidebarCollapsed ? "Expand channel sidebar" : "Collapse channel sidebar"}
                                        >
                                            <Menu className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                                        </button>
                                    </div>

                                    <div className={`w-full ${isChannelSidebarCollapsed ? 'items-center' : 'items-stretch'} flex flex-col gap-2`}> 
                                        {[baseAgentCapsule].map(({ channel, label, Icon, isAgent, activeClass, inactiveClass }) => {
                                            const selected = selectedChannel === channel;
                                            return (
                                                <div key={channel} className="group relative w-full">
                                                    <button
                                                        onClick={() => isAgent ? setShowAgentInfo(true) : setSelectedChannel(channel)}
                                                        className={`${isChannelSidebarCollapsed ? 'w-10 h-10 p-0 justify-center' : 'w-full py-3 px-3'} flex items-center gap-3 font-black uppercase tracking-wider transition-all ${selected ? activeClass : inactiveClass} rounded-xl`}
                                                        title={`${label} Info`}
                                                    >
                                                        {isAgent ? (
                                                            <img src={config.avatarUrl} alt={label} className={`${isChannelSidebarCollapsed ? 'w-6 h-6' : 'w-10 h-10'} rounded-full object-cover ring-1 ring-white/40 shrink-0`} />
                                                        ) : (
                                                            <Icon className="w-4 h-4 shrink-0" />
                                                        )}
                                                        {!isChannelSidebarCollapsed && <span className="whitespace-nowrap text-xs">{label}</span>}
                                                    </button>
                                                    {isChannelSidebarCollapsed && (
                                                        <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[10px] font-bold px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg z-50">
                                                            {label}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}

                                        {customCapsules.map(({ channel, label, Icon, activeClass, inactiveClass }) => {
                                            const selected = selectedChannel === channel;
                                            return (
                                                <div key={channel} className="group relative w-full">
                                                    <button
                                                        onClick={() => channel === 'integrations' ? setActiveTab('integrations') : setSelectedChannel(channel)}
                                                        className={`${isChannelSidebarCollapsed ? 'w-10 h-10 p-0 justify-center rounded-xl' : 'w-full py-2.5 px-3'} flex items-center gap-3 font-black uppercase tracking-wider transition-all ${selected ? activeClass : inactiveClass} rounded-lg`}
                                                        title={channel === 'integrations' ? 'Open Integrations Tab' : `${label} Preview`}
                                                    >
                                                        <Icon className="w-4 h-4 shrink-0" />
                                                        {!isChannelSidebarCollapsed && <span className="whitespace-nowrap text-xs">{label}</span>}
                                                    </button>
                                                    {isChannelSidebarCollapsed && (
                                                        <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[10px] font-bold px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg z-50">
                                                            {label}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}

                                        {!isChannelSidebarCollapsed && (
                                            <div className="group relative w-full">
                                                <button
                                                    onClick={handleAddCustomCapsule}
                                                    className={`w-full py-2.5 px-3 flex items-center gap-3 font-black uppercase tracking-wider transition-all bg-white dark:bg-white/[0.03] text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-white/20 rounded-lg hover:border-primary-400 dark:hover:border-primary-400 hover:text-primary-600 dark:hover:text-primary-300`}
                                                    title="Add More Channels"
                                                >
                                                    <Plus className="w-4 h-4 shrink-0" />
                                                    <span className="whitespace-nowrap text-xs">Add Channel</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className={`flex-1 min-w-0 h-full relative z-10 flex flex-col overflow-hidden ${isSidebarOpen ? 'lg:pr-[340px]' : ''}`}>
                            <div role="status" className="relative z-30 mx-3 mt-3 shrink-0 rounded-xl border border-blue-200 bg-white/95 px-3 py-2 text-xs text-blue-900 shadow-sm dark:border-blue-800 dark:bg-slate-900/95 dark:text-blue-100">
                                Test preview: conversations and bookings are recorded for testing. AI text uses saved agent settings. AI and voice may incur usage.
                            </div>
                            {isLivePreview && !hasWebsiteUrl && (
                                <div className="relative z-30 mx-3 mt-3 flex shrink-0 items-start gap-3 rounded-xl border border-blue-200 bg-white/95 p-3 text-left shadow-sm dark:border-blue-800 dark:bg-slate-900/95">
                                    <Globe className="mt-0.5 h-5 w-5 shrink-0 text-primary-500" aria-hidden="true" />
                                    <div>
                                        <p className="text-sm font-bold text-slate-800 dark:text-white">Website URL not set</p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300">Add your website URL under Appearance Settings → Environment Preview to see it behind your agent.</p>
                                    </div>
                                </div>
                            )}
                            <div className="relative hidden min-h-0 flex-1 overflow-hidden lg:block">
                            <div 
                                className={`pointer-events-auto absolute z-20 motion-safe:transition-[left,right] motion-safe:duration-200 ${isVoiceCallMinimized ? 'inset-0' : 'top-4 bottom-4 overflow-hidden'}`}
                                style={(() => {
                                    const position = config.launcherPosition || 'Right';
                                    if (isVoiceCallMinimized) return undefined;
                                    const cardWidth = 'min(420px, calc(100% - 2rem))';
                                    if (position === 'Left') {
                                        return { left: '1rem', right: 'auto', width: cardWidth, maxWidth: cardWidth };
                                    }
                                    return { right: '1rem', left: 'auto', width: cardWidth, maxWidth: cardWidth };
                                })()}
                            >
                                <ChatbotPreview
                                    key={`builder-preview-${agent.id}`}
                                    isMinimized={isVoiceCallMinimized}
                                    onMinimize={setIsVoiceCallMinimized}
                                    channel={selectedChannel}
                                    viewMode={previewDevice === 'tablet' ? 'mobile' : previewDevice}
                                    agentId={agent.id}
                                    workspaceId={agent.workspaceId || agent.workspace_id}
                                    isParentSidebarOpen={isSidebarOpen}
                                    previewSession={currentPreviewSession}
                                    setPreviewSession={setCurrentPreviewSession}
                                />
                            </div>
                            </div>

                            <div className="lg:hidden flex-1 overflow-y-auto px-3 py-3 pb-4">
                                <div className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-[0_18px_60px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-[#0B0C10]">
                                    <ChatbotPreview
                                        key={`mobile-builder-preview-${agent.id}`}
                                        isMinimized={isVoiceCallMinimized}
                                        onMinimize={setIsVoiceCallMinimized}
                                        channel={selectedChannel}
                                        viewMode="mobile"
                                        agentId={agent.id}
                                        workspaceId={agent.workspaceId || agent.workspace_id}
                                        isParentSidebarOpen={false}
                                        previewSession={currentPreviewSession}
                                        setPreviewSession={setCurrentPreviewSession}
                                    />
                                </div>
                            </div>
                        </div>
                        
                        {isSidebarOpen && (
                            <button
                                type="button"
                                aria-label="Close appearance settings"
                                onClick={() => setIsSidebarOpen(false)}
                                className="lg:hidden fixed inset-0 z-[140] bg-slate-950/45 backdrop-blur-[2px]"
                            />
                        )}

                        <aside 
                            id="agent-builder-appearance-settings"
                            className={`fixed left-0 right-0 bottom-0 top-auto h-[min(72vh,720px)] rounded-t-[28px] border-t border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] flex flex-col shadow-2xl z-[150] motion-safe:transition-transform motion-safe:duration-200 ${isSidebarOpen ? 'translate-y-0 lg:translate-y-0 lg:translate-x-0' : 'translate-y-full lg:translate-y-0 lg:translate-x-full'} lg:top-16 lg:bottom-0 lg:left-auto lg:right-0 lg:h-auto lg:w-[340px] lg:rounded-none lg:border-t-0 lg:border-l lg:border-gray-200 lg:dark:border-white/5`}
                        >
                            <MobileDrawerHeader title="Appearance Settings" onClose={() => setIsSidebarOpen(false)} />
                            <button 
                                type="button"
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                aria-label={isSidebarOpen ? "Close appearance settings" : "Open appearance settings"}
                                aria-expanded={isSidebarOpen}
                                aria-controls="agent-builder-appearance-settings"
                                title={isSidebarOpen ? "Close appearance settings" : "Open appearance settings"}
                                className={`hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full w-12 h-16 bg-white dark:bg-[#0F1115] border border-r-0 border-gray-200 dark:border-white/5 rounded-l-2xl items-center justify-center shadow-[-10px_0_20px_rgba(0,0,0,0.1)] transition-all group ${!isSidebarOpen ? 'bg-primary-600 text-white border-none' : 'text-gray-400 hover:text-primary-500'}`}
                            >
                                <Settings2 className={`h-5 w-5 transition-transform duration-300 ${isSidebarOpen ? 'rotate-90' : 'rotate-0'}`} strokeWidth={1.8} aria-hidden="true" />
                            </button>

                            <div className="hidden lg:block px-6 py-4 border-b border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-transparent shrink-0">
                                <h2 className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-[0.2em]">Appearance Config</h2>
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar">
                                <BuilderPanel channel={selectedChannel} />
                            </div>
                        </aside>
                    </div>
                );
        }
    };

    return (
        <div className="h-full w-full flex flex-col bg-white dark:bg-[#020617] animate-in fade-in duration-500 overflow-hidden" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
            {/* Sticky Header for Mobile Context */}
            <header className="min-h-14 sm:min-h-16 px-3 sm:px-6 border-b border-gray-200 dark:border-white/5 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl flex items-center justify-between gap-2 shrink-0 z-[160] sticky top-0">
                <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                    <button onClick={onBack} aria-label="Back to agents" className="min-w-[44px] min-h-[44px] p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 transition-all active:scale-90">
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight flex items-center gap-2 leading-none">
                            <span className="truncate max-w-[120px] sm:max-w-[180px]">{agent.name}</span>
                            <span className="text-[7px] sm:text-[8px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest px-1.5 sm:px-2 py-0.5 bg-primary-50 dark:bg-primary-500/10 border border-primary-100 dark:border-primary-500/20 rounded-full shrink-0">BUILDER</span>
                        </h1>
                    </div>
                </div>

                {/* Desktop Tab Navigation */}
                <nav aria-label="Agent builder tabs" className="hidden lg:flex min-w-0 overflow-x-auto bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5 shrink">
                    {(['build', 'train', 'integrations', 'tools', 'publish'] as const).map(tab => (
                        <button key={tab} onClick={() => setActiveTab(tab)} aria-current={activeTab === tab ? 'page' : undefined} className={`shrink-0 px-3 xl:px-5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white dark:bg-primary-600 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                            {tab}
                        </button>
                    ))}
                </nav>

                <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                    {activeTab === 'build' && (
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(true)}
                            aria-label="Open appearance settings"
                            aria-controls="agent-builder-appearance-settings"
                            aria-expanded={isSidebarOpen}
                            className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl border border-gray-200 bg-white text-gray-600 shadow-sm flex items-center justify-center transition-colors hover:border-primary-300 hover:text-primary-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300"
                        >
                            <Settings2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                    )}
                    {activeTab === 'build' && (
                        <div className="hidden sm:flex bg-gray-100 dark:bg-white/5 p-1 rounded-lg border border-gray-200 dark:border-white/5">
                            <button onClick={() => { setPreviewDevice('mobile'); setIsVoiceCallMinimized(false); }} className={`hidden lg:block p-1.5 rounded-md transition-all ${previewDevice === 'mobile' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Mobile Preview">
                                <Smartphone className="w-4 h-4" />
                            </button>
                            <button onClick={() => { setPreviewDevice('tablet'); setIsVoiceCallMinimized(false); }} className={`hidden lg:block p-1.5 rounded-md transition-all ${previewDevice === 'tablet' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Tablet Preview">
                                <Tablet className="w-4 h-4" />
                            </button>
                            <button onClick={() => { setPreviewDevice('desktop'); setIsVoiceCallMinimized(false); }} className={`hidden lg:block p-1.5 rounded-md transition-all ${previewDevice === 'desktop' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Desktop Preview">
                                <Monitor className="w-4 h-4" />
                            </button>
                            <div className="hidden lg:block w-px h-4 bg-gray-300 dark:bg-white/10 mx-1 self-center"></div>
                            <button 
                                onClick={() => setPreviewMode(previewMode === 'studio' ? 'live' : 'studio')} 
                                className={`p-1.5 rounded-md transition-all flex items-center gap-2 ${previewMode === 'live' ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                title="Toggle Live Site Preview"
                            >
                                <Globe className="w-4 h-4" />
                                <span className="text-[8px] font-black uppercase tracking-widest hidden lg:inline">{previewMode === 'live' ? 'Live' : 'Studio'}</span>
                            </button>
                        </div>
                    )}
                    
                    <button 
                        onClick={() => void handleSave()} 
                        disabled={!isDirty || isSubmitting}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold motion-safe:transition-colors duration-150 flex items-center gap-2 min-w-[44px] min-h-[44px] ${isDirty ? 'bg-primary-500 text-white hover:bg-primary-600' : 'bg-gray-100 dark:bg-white/5 text-gray-500 cursor-not-allowed'}`}
                    >
                        {isSubmitting ? 'Saving…' : !isDirty ? 'Saved' : agent.status === 'Live' ? 'Save live changes' : 'Save draft'}
                    </button>
                </div>
            </header>
            <nav aria-label="Agent builder tabs" onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()} className="sticky top-14 sm:top-16 z-[150] flex lg:hidden overflow-x-auto gap-2 px-3 py-2 shrink-0 border-b border-gray-200 bg-white/95 dark:border-white/5 dark:bg-[#020617]/95">
                {(['build', 'train', 'integrations', 'tools', 'publish'] as const).map(tab => (
                    <button key={tab} onClick={() => setActiveTab(tab)} aria-current={activeTab === tab ? 'page' : undefined} className={`flex-shrink-0 min-h-[44px] px-4 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-primary-600 text-white shadow-sm' : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-300'}`}>
                        {tab}
                    </button>
                ))}
            </nav>
            {activeTab === 'build' && (
                <div onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()} className="lg:hidden px-3 py-2 border-b border-gray-200 dark:border-white/5 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl overflow-x-auto scrollbar-none">
                    <div className="flex w-max items-center gap-2">
                        {[baseAgentCapsule].map(({ channel, label, Icon, isAgent, activeClass, inactiveClass }) => {
                            return (
                                <button
                                    key={channel}
                                    onClick={() => isAgent ? setShowAgentInfo(true) : setSelectedChannel(channel)}
                                    className={`${isAgent ? MOBILE_AGENT_CAPSULE_CLASS : MOBILE_SOCIAL_CAPSULE_CLASS} flex items-center font-black uppercase tracking-widest transition-all ${selectedChannel === channel ? activeClass : inactiveClass}`}
                                >
                                    {isAgent ? (
                                        <img src={config.avatarUrl} alt={label} className="w-5 h-5 rounded-full object-cover ring-1 ring-white/40 shrink-0" />
                                    ) : (
                                        <Icon className="w-3.5 h-3.5" />
                                    )}
                                    {label}
                                </button>
                            );
                        })}
                        {customCapsules.map(({ channel, label, Icon, activeClass, inactiveClass }) => {
                            return (
                                <button
                                    key={channel}
                                    onClick={() => channel === 'integrations' ? setActiveTab('integrations') : setSelectedChannel(channel)}
                                    className={`${MOBILE_SOCIAL_CAPSULE_CLASS} flex items-center font-black uppercase tracking-widest transition-all ${selectedChannel === channel ? activeClass : inactiveClass}`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    {label}
                                </button>
                            );
                        })}
                        <button
                            onClick={handleAddCustomCapsule}
                            className={`${MOBILE_SOCIAL_CAPSULE_CLASS} flex items-center font-black uppercase tracking-widest transition-all bg-white dark:bg-white/[0.03] text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-white/20`}
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Add Channel
                        </button>
                    </div>
                </div>
            )}

            {activeTab === 'build' && showChannelPicker && (
                <div className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowChannelPicker(false)}>
                    <div className="w-full max-w-md bg-white dark:bg-[#0F1115] border border-gray-200 dark:border-white/10 rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.35)] overflow-hidden zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-5 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-4 bg-gradient-to-r from-primary-50 to-violet-50 dark:from-primary-900/20 dark:to-violet-900/20">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Add Channel</h3>
                                <p className="mt-1 text-[10px] font-bold text-gray-500 dark:text-gray-300 uppercase tracking-widest">Select a channel capsule to add/remove</p>
                                <p className="mt-1 text-[10px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-widest">{customChannels.length}/{optionalCapsuleOptions.length} Selected</p>
                            </div>
                            <button
                                onClick={() => setShowChannelPicker(false)}
                                className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider text-gray-600 dark:text-gray-200 bg-white/80 dark:bg-white/5 border border-gray-200 dark:border-white/10"
                            >
                                Close
                            </button>
                        </div>

                        <div className="p-5 grid grid-cols-1 gap-3 max-h-[55vh] overflow-y-auto custom-scrollbar">
                            {sortedPickerChannels.map(item => {
                                const Icon = item.Icon;
                                const isAdded = customChannels.includes(item.channel);
                                return (
                                    <button
                                        key={item.channel}
                                        onClick={() => handleSelectCustomChannel(item.channel, item.label)}
                                        className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center justify-between ${isAdded ? `${item.activeClass} border-transparent shadow-[0_8px_30px_rgba(99,102,241,0.35)] scale-[1.01] ring-2 ring-white/35` : 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-gray-500 dark:text-gray-300 hover:border-primary-300 dark:hover:border-primary-400 hover:shadow-md'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isAdded ? 'bg-white/20' : 'bg-gray-100 dark:bg-white/5'}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <p className={`text-xs font-black uppercase tracking-wider ${isAdded ? 'text-white' : 'text-gray-900 dark:text-white'}`}>{item.label}</p>
                                                <p className={`text-[10px] font-bold uppercase tracking-wide ${isAdded ? 'text-white/90' : 'text-gray-500 dark:text-gray-400'}`}>{isAdded ? 'Selected · Tap to Remove' : 'Tap to Add'}</p>
                                            </div>
                                        </div>
                                        {isAdded ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/20 text-white text-[10px] font-black uppercase tracking-wide border border-white/30">
                                                ✓ Selected
                                            </span>
                                        ) : (
                                            <Plus className="w-4 h-4 text-primary-500" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Agent Quick Info Panel */}
            {showAgentInfo && (
                <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 fade-in duration-300" onClick={() => setShowAgentInfo(false)}>
                    <div className="bg-white dark:bg-[#0F1115] rounded-[32px] shadow-2xl w-full max-w-md border border-gray-100 dark:border-white/10 overflow-hidden zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
                        {/* Header with Avatar */}
                        <div className="relative bg-gradient-to-br from-primary-600 to-purple-600 p-8 text-center">
                            <button onClick={() => setShowAgentInfo(false)} className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors">
                                <X className="w-4 h-4" />
                            </button>
                            <img src={config.avatarUrl} alt={agent.name} className="w-24 h-24 rounded-full mx-auto border-4 border-white/30 shadow-xl mb-4 object-cover" />
                            <h2 className="text-2xl font-black text-white uppercase tracking-tight">{agent.name}</h2>
                            <p className="text-sm font-bold text-primary-100 uppercase tracking-widest mt-1">{config.role || agent.category}</p>
                        </div>

                        {/* Info Section */}
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4 text-center">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Status</p>
                                    <p className={`text-sm font-black uppercase ${agent.status === 'Live' ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>{agent.status}</p>
                                </div>
                                <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4 text-center">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Channels</p>
                                    <p className="text-sm font-black text-primary-600 dark:text-primary-400">{new Set(['chat', ...customChannels]).size}</p>
                                </div>
                            </div>

                            <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4">
                                <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2">Last Updated</p>
                                <p className="text-xs font-bold text-gray-900 dark:text-white">
                                    {agent.updated_at ? new Date(agent.updated_at).toLocaleString('en-US', { 
                                        month: 'short', 
                                        day: 'numeric', 
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                    }) : 'Unknown'}
                                </p>
                            </div>

                            <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4">
                                <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2">Agent ID</p>
                                <p className="text-[10px] font-mono text-gray-600 dark:text-gray-400 break-all">{agent.id}</p>
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-white/10">
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Additional utility actions are hidden until fully production-ready.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto relative pb-4 custom-scrollbar">
                {renderMainContent()}
            </div>
        </div>
    );
};

const AgentBuilderScreen: React.FC<AgentBuilderScreenProps> = (props) => {
    const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop' | 'tablet'>('mobile');
    return (
        <ConfigProvider initialConfig={props.agent.config} agentId={props.agent.id}>
            <AgentBuilderContent {...props} previewDevice={previewDevice} setPreviewDevice={setPreviewDevice} />
        </ConfigProvider>
    );
}

export default AgentBuilderScreen;
