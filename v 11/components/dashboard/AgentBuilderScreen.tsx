
import React, { useEffect, useMemo, useState } from 'react';
import { Agent, AgentChannel, ChatbotConfig } from '../../types';
import { ConfigProvider, useConfig } from '../../context/ConfigContext';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import ChatbotPreview from '../ChatbotPreview';
import BuilderPanel, { buildFlowFromAgentConfig } from '../BuilderPanel';
import TrainPanel from '../agent-builder/TrainPanel';
import IntegrationsPanel from '../agent-builder/IntegrationsPanel';
import PublishPanel from '../agent-builder/PublishPanel';
import WorkflowMonitorPanel from '../agent-builder/WorkflowMonitorPanel';
import { MonitorIcon } from '../icons/MonitorIcon';
import { SmartphoneIcon } from '../icons/SmartphoneIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { GlobeIcon } from '../icons/GlobeIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { PhoneIcon } from '../icons/PhoneIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { CHANNEL_ICONS } from './AllAgentsScreen';
import { supabase } from '../../lib/supabase';
import MobileDrawerHeader from './common/MobileDrawerHeader';
import VisualFlowBuilder from '../VisualFlowBuilder';

interface AgentBuilderScreenProps {
    agent: Agent & { workspaceId?: string; workspace_id?: string };
    workspaceName: string;
    onBack: () => void;
    showToast: (message: string) => void;
    onUpdateAgent: () => void;
}


const AgentBuilderContent: React.FC<AgentBuilderScreenProps & { previewDevice: 'mobile' | 'desktop' | 'tablet', setPreviewDevice: (d: 'mobile' | 'desktop' | 'tablet') => void }> = ({ 
    agent, workspaceName, onBack, showToast, onUpdateAgent, previewDevice, setPreviewDevice 
}) => {
    const { config, setConfig, isDirty, resetDirty } = useConfig();
    const [activeTab, setActiveTab] = useState<'build' | 'train' | 'integrations' | 'publish' | 'monitor'>('build');
    const [isVoiceCallMinimized, setIsVoiceCallMinimized] = useState(false);
    const [selectedChannel, setSelectedChannel] = useState<AgentChannel>('web');
    const [lastNonFlowChannel, setLastNonFlowChannel] = useState<AgentChannel>('web');
    const defaultOptionalChannels: AgentChannel[] = ['voice', 'web', 'whatsapp', 'facebook', 'instagram'];

    const [customChannels, setCustomChannels] = useState<AgentChannel[]>(() => {
        const saved = config.integrationConfig?.builderCustomChannels;
        return Array.isArray(saved) ? (saved as AgentChannel[]) : defaultOptionalChannels;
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
        Icon: MonitorIcon,
        isAgent: true,
        activeClass: 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30',
        inactiveClass: 'bg-white dark:bg-white/5 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/20'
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
            Icon: PhoneIcon,
            activeClass: 'bg-sky-600 text-white shadow-lg shadow-sky-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-500/20'
        },
        {
            channel: 'web',
            label: 'Website',
            Icon: GlobeIcon,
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
            Icon: CHANNEL_ICONS.tiktok || GlobeIcon,
            activeClass: 'bg-black text-white shadow-lg shadow-black/40',
            inactiveClass: 'bg-white dark:bg-white/5 text-gray-800 dark:text-gray-200 border border-gray-300 dark:border-gray-600'
        },
        {
            channel: 'telegram',
            label: 'Telegram',
            Icon: CHANNEL_ICONS.telegram || GlobeIcon,
            activeClass: 'bg-[#229ED9] text-white shadow-lg shadow-sky-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#229ED9] border border-sky-200 dark:border-sky-500/20'
        },
        {
            channel: 'email',
            label: 'Email',
            Icon: CHANNEL_ICONS.email || GlobeIcon,
            activeClass: 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20'
        },
        {
            channel: 'flows',
            label: 'Flows',
            Icon: CHANNEL_ICONS.flows || GlobeIcon,
            activeClass: 'bg-amber-500 text-white shadow-lg shadow-amber-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20'
        },
        {
            channel: 'integrations',
            label: 'Integrations',
            Icon: CHANNEL_ICONS.integrations || GlobeIcon,
            activeClass: 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/20'
        },
    ];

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

    const persistCustomChannels = async (nextCustomChannels: AgentChannel[]) => {
        const nextConfig = {
            ...config,
            integrationConfig: {
                ...(config.integrationConfig || {}),
                builderCustomChannels: nextCustomChannels,
            },
        };

        setCustomChannels(nextCustomChannels);
        setConfig(nextConfig);

        try {
            await supabase
                .from('agents')
                .update({ config: nextConfig })
                .eq('id', agent.id);
        } catch (e) {
            console.error('Failed to persist custom channels:', e);
        }
    };

    const handleSelectCustomChannel = async (channel: AgentChannel, label: string) => {
        const isAdded = customChannels.includes(channel);

        if (isAdded) {
            const nextCustomChannels = customChannels.filter(ch => ch !== channel);
            await persistCustomChannels(nextCustomChannels);
            if (selectedChannel === channel) {
                setSelectedChannel('chat');
            }
            showToast(`${label} capsule removed.`);
            return;
        }

        const nextCustomChannels = [...customChannels, channel];
        await persistCustomChannels(nextCustomChannels);
        setSelectedChannel(channel);

        showToast(`${label} capsule added.`);
    };

    const handleSave = async () => {
        setIsSubmitting(true);
        try {
            const { error } = await supabase
                .from('agents')
                .update({ 
                    config: config,
                    name: config.assistantName 
                })
                .eq('id', agent.id);

            if (error) throw error;
            
            resetDirty();
            onUpdateAgent(); 
            showToast("Success: Agent synced to cloud.");
        } catch (e: any) {
            console.error("Save error:", e);
            showToast(`Error: ${e.message || "Failed to save"}`);
        } finally {
            setIsSubmitting(false);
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
        
        const tabs: ('build' | 'train' | 'integrations' | 'publish' | 'monitor')[] = ['build', 'train', 'integrations', 'publish', 'monitor'];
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
            case 'train': return <TrainPanel onSave={handleSave} />;
            case 'integrations': return <IntegrationsPanel showToast={showToast} workspaceId={agent.workspaceId || agent.workspace_id} />;
            case 'publish': return <PublishPanel agent={agent} selectedChannel={selectedChannel === 'chat' ? 'web' : selectedChannel} showToast={showToast} />;
            case 'monitor': return <WorkflowMonitorPanel agentId={agent.id} workspaceId={agent.workspaceId || agent.workspace_id || ''} />;
            case 'build':
            default:
                const isLivePreview = previewMode === 'live';
                const hasWebsiteUrl = !!config.websiteUrl;
                const isWebChatPreview = selectedChannel === 'web' || selectedChannel === 'chat';
                const shouldBottomAnchorPreview = isLivePreview || previewDevice === 'tablet' || isVoiceCallMinimized || isWebChatPreview;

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
                                setConfig(prev => ({ ...prev, flowNodes: nodes, flowEdges: edges }));
                                handleSave();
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

                        <div className="hidden lg:block absolute left-3 top-6 z-30">
                            <div className={`max-h-[calc(100vh-8.5rem)] overflow-y-auto custom-scrollbar pr-1 bg-white/80 dark:bg-[#0D1117]/70 backdrop-blur-xl border border-gray-200/70 dark:border-white/10 rounded-2xl p-2 shadow-[0_12px_40px_rgba(15,23,42,0.16)] transition-all duration-300 ${isChannelSidebarCollapsed ? 'w-14' : ''}`}>
                                {/* Collapse Button */}
                                <button
                                    onClick={toggleChannelSidebar}
                                    className="w-full mb-2 p-2 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-indigo-100 dark:hover:bg-indigo-500/10 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all flex items-center justify-center group"
                                    title={isChannelSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                                >
                                    <svg className={`w-4 h-4 transition-transform duration-300 ${isChannelSidebarCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                                    </svg>
                                </button>

                                <div className="flex flex-col gap-1.5">
                            {[baseAgentCapsule].map(({ channel, label, Icon, isAgent, activeClass, inactiveClass }) => {
                                const selected = selectedChannel === channel;
                                return (
                                    <div key={channel} className="group relative">
                                        <button
                                            onClick={() => isAgent ? setShowAgentInfo(true) : setSelectedChannel(channel)}
                                            className={`${isChannelSidebarCollapsed ? 'w-10 h-10 p-0 justify-center' : (isAgent ? DESKTOP_AGENT_CAPSULE_CLASS : DESKTOP_SOCIAL_CAPSULE_CLASS)} font-black uppercase tracking-wider transition-all flex items-center ${selected ? activeClass : inactiveClass}`}
                                            title={`${label} Info`}
                                        >
                                            {isAgent ? (
                                                <img src={config.avatarUrl} alt={label} className={`${isChannelSidebarCollapsed ? 'w-6 h-6' : 'w-5.5 h-5.5'} rounded-full object-cover ring-1 ring-white/40 shrink-0`} />
                                            ) : (
                                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                            )}
                                            {!isChannelSidebarCollapsed && <span className="whitespace-nowrap">{label}</span>}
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
                                    <div key={channel} className="group relative">
                                        <button
                                            onClick={() => channel === 'integrations' ? setActiveTab('integrations') : setSelectedChannel(channel)}
                                            className={`${isChannelSidebarCollapsed ? 'w-10 h-10 p-0 justify-center rounded-xl' : DESKTOP_SOCIAL_CAPSULE_CLASS} font-black uppercase tracking-wider transition-all flex items-center ${selected ? activeClass : inactiveClass}`}
                                            title={channel === 'integrations' ? 'Open Integrations Tab' : `${label} Preview`}
                                        >
                                            <Icon className="w-3.5 h-3.5 shrink-0" />
                                            {!isChannelSidebarCollapsed && <span className="whitespace-nowrap">{label}</span>}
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
                                <div className="group relative">
                                    <button
                                        onClick={handleAddCustomCapsule}
                                        className={`${DESKTOP_SOCIAL_CAPSULE_CLASS} font-black uppercase tracking-wider transition-all flex items-center bg-white dark:bg-white/[0.03] text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-white/20 hover:border-indigo-400 dark:hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300`}
                                        title="Add More Channels"
                                    >
                                        <PlusIcon className="w-3.5 h-3.5 shrink-0" />
                                        <span className="whitespace-nowrap">Add Channel</span>
                                    </button>
                                    <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[10px] font-bold px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg">
                                        Add More Channels
                                    </span>
                                </div>
                            )}
                                </div>
                            </div>
                        </div>

                        <div className={`flex-1 h-full relative z-10 flex flex-col transition-all duration-700 ease-in-out overflow-hidden ${isChannelSidebarCollapsed ? 'lg:pl-16' : 'lg:pl-36'} ${isSidebarOpen ? 'lg:pr-[340px]' : 'pr-0'}`}>
                            <div 
                                className={`pointer-events-auto transition-all duration-500 ease-in-out fixed z-20 hidden lg:block ${shouldBottomAnchorPreview ? 'bottom-10 top-auto translate-y-0' : 'top-1/2 -translate-y-1/2'}`}
                                style={(() => {
                                    const position = config.launcherPosition || 'Right';
                                    console.log('[AgentBuilder] Launcher Position:', position, 'Agent:', agent.name, 'Sidebar:', isSidebarOpen, 'ChannelCollapsed:', isChannelSidebarCollapsed);
                                    
                                    const leftSidebarWidth = isChannelSidebarCollapsed ? '64px' : '144px'; // 64px = w-16, 144px = w-36
                                    
                                    if (position === 'Left') {
                                        return { left: `calc(${leftSidebarWidth} + 2.5rem)`, right: 'auto' };
                                    } else {
                                        return isSidebarOpen 
                                            ? { right: 'calc(340px + 2.5rem)', left: 'auto' }
                                            : { right: '2.5rem', left: 'auto' };
                                    }
                                })()}
                            >
                                <ChatbotPreview
                                    key={`${selectedChannel}-${agent.id}`}
                                    isMinimized={previewDevice === 'tablet' ? true : isVoiceCallMinimized}
                                    onMinimize={(v) => { if (previewDevice !== 'tablet') setIsVoiceCallMinimized(v); }}
                                    channel={selectedChannel}
                                    viewMode={previewDevice === 'tablet' ? 'mobile' : previewDevice}
                                    agentId={agent.id}
                                    workspaceId={agent.workspaceId || agent.workspace_id}
                                    isParentSidebarOpen={isSidebarOpen}
                                />
                            </div>

                            <div className="lg:hidden flex-1 overflow-y-auto px-3 py-3 pb-28">
                                <div className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-[0_18px_60px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-[#0B0C10]">
                                    <ChatbotPreview
                                        key={`mobile-${selectedChannel}-${agent.id}`}
                                        isMinimized={false}
                                        onMinimize={() => undefined}
                                        channel={selectedChannel}
                                        viewMode="mobile"
                                        agentId={agent.id}
                                        workspaceId={agent.workspaceId || agent.workspace_id}
                                        isParentSidebarOpen={false}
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
                            className={`fixed left-0 right-0 bottom-0 top-auto h-[min(72vh,720px)] rounded-t-[28px] border-t border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] flex flex-col shadow-2xl z-[150] transition-transform duration-500 cubic-bezier(0.34, 1.56, 0.64, 1) ${isSidebarOpen ? 'translate-y-0 lg:translate-y-0 lg:translate-x-0' : 'translate-y-full lg:translate-y-0 lg:translate-x-full'} lg:top-14 lg:bottom-0 lg:left-auto lg:right-0 lg:h-auto lg:w-[340px] lg:rounded-none lg:border-t-0 lg:border-l lg:border-gray-200 lg:dark:border-white/5`}
                        >
                            <MobileDrawerHeader title="Appearance Settings" onClose={() => setIsSidebarOpen(false)} />
                            <button 
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                className={`hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full w-12 h-16 bg-white dark:bg-[#0F1115] border border-r-0 border-gray-200 dark:border-white/5 rounded-l-2xl items-center justify-center shadow-[-10px_0_20px_rgba(0,0,0,0.1)] transition-all group ${!isSidebarOpen ? 'bg-indigo-600 text-white border-none' : 'text-gray-400 hover:text-indigo-500'}`}
                            >
                                <SettingsIcon className={`w-6 h-6 transition-transform duration-500 ${isSidebarOpen ? 'rotate-90' : 'rotate-0'}`} />
                            </button>

                            <div className="px-6 py-4 border-b border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-transparent shrink-0">
                                <h2 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.2em]">Appearance Config</h2>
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
            <header className="h-14 sm:h-16 px-3 sm:px-6 border-b border-gray-200 dark:border-white/5 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl flex items-center justify-between shrink-0 z-[160] sticky top-0">
                <div className="flex items-center gap-2 sm:gap-4">
                    <button onClick={onBack} className="min-w-[44px] min-h-[44px] p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 transition-all active:scale-90">
                        <ArrowLeftIcon className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight flex items-center gap-2 leading-none">
                            <span className="truncate max-w-[120px] sm:max-w-none">{agent.name}</span>
                            <span className="text-[7px] sm:text-[8px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest px-1.5 sm:px-2 py-0.5 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-full shrink-0">BUILDER</span>
                        </h1>
                    </div>
                </div>

                {/* Desktop Tab Navigation */}
                <nav className="hidden sm:flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5 shrink-0">
                    {(['build', 'train', 'integrations', 'publish', 'monitor'] as const).map(tab => (
                        <button key={tab} onClick={() => setActiveTab(tab)} className={`px-5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                            {tab}
                        </button>
                    ))}
                </nav>

                {/* Mobile Tab Navigation - Horizontal Scrollable */}
                <nav className="flex sm:hidden overflow-x-auto scrollbar-none gap-2 shrink-0 -mx-3 px-3">
                    {(['build', 'train', 'integrations', 'publish', 'monitor'] as const).map((tab, idx) => (
                        <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-shrink-0 px-4 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-indigo-600 text-white shadow-sm' : 'bg-gray-100 dark:bg-white/5 text-gray-500'}`}>
                            {tab}
                        </button>
                    ))}
                </nav>

                <div className="hidden sm:flex items-center gap-4 shrink-0">
                    {activeTab === 'build' && (
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-lg border border-gray-200 dark:border-white/5">
                            <button onClick={() => setPreviewDevice('mobile')} className={`p-1.5 rounded-md transition-all ${previewDevice === 'mobile' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Mobile Preview">
                                <SmartphoneIcon className="w-4 h-4" />
                            </button>
                            <button onClick={() => setPreviewDevice('tablet')} className={`p-1.5 rounded-md transition-all ${previewDevice === 'tablet' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Tablet Preview (Standalone Launcher)">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="18" r="0.5" fill="currentColor"/></svg>
                            </button>
                            <button onClick={() => setPreviewDevice('desktop')} className={`p-1.5 rounded-md transition-all ${previewDevice === 'desktop' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400'}`} title="Desktop Preview">
                                <MonitorIcon className="w-4 h-4" />
                            </button>
                            <div className="w-px h-4 bg-gray-300 dark:bg-white/10 mx-1 self-center"></div>
                            <button 
                                onClick={() => setPreviewMode(previewMode === 'studio' ? 'live' : 'studio')} 
                                className={`p-1.5 rounded-md transition-all flex items-center gap-2 ${previewMode === 'live' ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                title="Toggle Live Site Preview"
                            >
                                <GlobeIcon className="w-4 h-4" />
                                <span className="text-[8px] font-black uppercase tracking-widest hidden lg:inline">{previewMode === 'live' ? 'Live' : 'Studio'}</span>
                            </button>
                        </div>
                    )}
                    
                    <button 
                        onClick={handleSave} 
                        disabled={!isDirty || isSubmitting}
                        className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-xl min-w-[44px] min-h-[44px] ${isDirty ? 'bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-105 active:scale-95' : 'bg-gray-100 dark:bg-white/5 text-gray-400 cursor-not-allowed'}`}
                    >
                        {isSubmitting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><span className="hidden sm:inline">Commit Changes</span><span className="sm:hidden">Save</span></>}
                    </button>
                </div>
            </header>
            {activeTab === 'build' && (
                <div className="sm:hidden px-3 py-2 border-b border-gray-200 dark:border-white/5 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl overflow-x-auto scrollbar-none">
                    <div className="flex items-center gap-2">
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
                            <PlusIcon className="w-3.5 h-3.5" />
                            Add Channel
                        </button>
                    </div>
                </div>
            )}

            {activeTab === 'build' && showChannelPicker && (
                <div className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowChannelPicker(false)}>
                    <div className="w-full max-w-md bg-white dark:bg-[#0F1115] border border-gray-200 dark:border-white/10 rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.35)] overflow-hidden zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-5 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-4 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Add Channel</h3>
                                <p className="mt-1 text-[10px] font-bold text-gray-500 dark:text-gray-300 uppercase tracking-widest">Select a channel capsule to add/remove</p>
                                <p className="mt-1 text-[10px] font-black text-indigo-600 dark:text-indigo-300 uppercase tracking-widest">{customChannels.length}/{optionalCapsuleOptions.length} Selected</p>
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
                                        className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center justify-between ${isAdded ? `${item.activeClass} border-transparent shadow-[0_8px_30px_rgba(99,102,241,0.35)] scale-[1.01] ring-2 ring-white/35` : 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-gray-500 dark:text-gray-300 hover:border-indigo-300 dark:hover:border-indigo-400 hover:shadow-md'}`}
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
                                            <PlusIcon className="w-4 h-4 text-indigo-500" />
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
                        <div className="relative bg-gradient-to-br from-indigo-600 to-purple-600 p-8 text-center">
                            <button onClick={() => setShowAgentInfo(false)} className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors">
                                <CloseIcon className="w-4 h-4" />
                            </button>
                            <img src={config.avatarUrl} alt={agent.name} className="w-24 h-24 rounded-full mx-auto border-4 border-white/30 shadow-xl mb-4 object-cover" />
                            <h2 className="text-2xl font-black text-white uppercase tracking-tight">{agent.name}</h2>
                            <p className="text-sm font-bold text-indigo-100 uppercase tracking-widest mt-1">{config.role || agent.category}</p>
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
                                    <p className="text-sm font-black text-indigo-600 dark:text-indigo-400">{new Set(['chat', ...customChannels]).size}</p>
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

                            {/* Quick Actions */}
                            <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-2">
                                <button 
                                    onClick={() => { setShowAgentInfo(false); showToast('Duplicate feature coming soon!'); }}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 font-black text-xs uppercase tracking-widest transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                    Duplicate Agent
                                </button>
                                <button 
                                    onClick={() => { setShowAgentInfo(false); showToast('Export feature coming soon!'); }}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 font-black text-xs uppercase tracking-widest transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    Export Config
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-hidden relative pb-20 sm:pb-0">
                {renderMainContent()}
            </div>
            {activeTab === 'build' && !isSidebarOpen && (
                <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="lg:hidden fixed bottom-24 right-4 bg-indigo-600 text-white rounded-2xl px-4 py-3 text-xs font-bold shadow-xl min-h-[48px]"
                >
                    Open Settings
                </button>
            )}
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
