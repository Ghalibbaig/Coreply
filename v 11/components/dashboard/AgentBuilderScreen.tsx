
import React, { useEffect, useState } from 'react';
import { Agent, AgentChannel, ChatbotConfig } from '../../types';
import { ConfigProvider, useConfig } from '../../context/ConfigContext';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import ChatbotPreview from '../ChatbotPreview';
import BuilderPanel from '../BuilderPanel';
import TrainPanel from '../agent-builder/TrainPanel';
import IntegrationsPanel from '../agent-builder/IntegrationsPanel';
import PublishPanel from '../agent-builder/PublishPanel';
import { MonitorIcon } from '../icons/MonitorIcon';
import { SmartphoneIcon } from '../icons/SmartphoneIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { GlobeIcon } from '../icons/GlobeIcon';
import { PlusIcon } from '../icons/PlusIcon';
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

// ─── Workflow Monitor Panel ─────────────────────────────────────────────────
const WorkflowMonitorPanel: React.FC<{ agentId: string; workspaceId: string }> = ({ agentId }) => {
    const [conversations, setConversations] = React.useState<any[]>([]);
    const [selectedConvId, setSelectedConvId] = React.useState<string | null>(null);
    const [messages, setMessages] = React.useState<any[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);

    React.useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            const { data } = await supabase
                .from('inbox_conversations')
                .select('id, contact_name, channel, status, last_message_preview, updated_at, unread')
                .eq('agent_id', agentId)
                .order('updated_at', { ascending: false })
                .limit(50);
            setConversations(data || []);
            setIsLoading(false);
        };
        load();
        const sub = supabase.channel(`wf-monitor-${agentId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, load)
            .subscribe();
        return () => { supabase.removeChannel(sub); };
    }, [agentId]);

    React.useEffect(() => {
        if (!selectedConvId) return;
        const loadMsgs = async () => {
            const { data } = await supabase.from('inbox_messages').select('*').eq('conversation_id', selectedConvId).order('created_at', { ascending: true });
            setMessages(data || []);
        };
        loadMsgs();
        const sub = supabase.channel(`wf-msgs-${selectedConvId}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages' }, loadMsgs)
            .subscribe();
        return () => { supabase.removeChannel(sub); };
    }, [selectedConvId]);

    const CHAN_DOT: Record<string, string> = {
        whatsapp: 'bg-green-500', facebook: 'bg-blue-600', instagram: 'bg-pink-500',
        web: 'bg-violet-500', telegram: 'bg-sky-500', email: 'bg-emerald-600',
        voice: 'bg-amber-500', tiktok: 'bg-gray-800',
    };

    const selConv = conversations.find(c => c.id === selectedConvId);

    return (
        <div className="h-full flex overflow-hidden bg-gray-50 dark:bg-[#08090D]">
            {/* Conversation list */}
            <div className="w-72 shrink-0 border-r border-gray-200 dark:border-white/5 flex flex-col bg-white dark:bg-[#0D1117]">
                <div className="px-5 py-4 border-b border-gray-200 dark:border-white/5">
                    <h2 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.2em]">Workflow Monitor</h2>
                    <p className="text-[9px] text-gray-400 mt-0.5 uppercase tracking-widest">{conversations.length} conversations</p>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {isLoading ? (
                        <div className="flex items-center justify-center h-32"><div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" /></div>
                    ) : conversations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-32 gap-1 px-4 text-center">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">No traffic yet</p>
                            <p className="text-[9px] text-gray-400">Live conversations will appear once messages arrive</p>
                        </div>
                    ) : conversations.map(c => (
                        <button key={c.id} onClick={() => setSelectedConvId(c.id)}
                            className={`w-full text-left px-4 py-3.5 border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${
                                selectedConvId === c.id ? 'bg-indigo-50 dark:bg-indigo-900/20 border-l-2 border-l-indigo-500' : ''
                            }`}>
                            <div className="flex items-center gap-2.5">
                                <div className={`w-2 h-2 rounded-full shrink-0 ${CHAN_DOT[c.channel] || 'bg-gray-400'}`}></div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <p className="text-[10px] font-black text-gray-900 dark:text-white truncate uppercase">{c.contact_name || 'Visitor'}</p>
                                        {c.unread && <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />}
                                    </div>
                                    <p className="text-[9px] text-gray-400 truncate mt-0.5">{c.last_message_preview || '...'}</p>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Message timeline */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {!selectedConvId ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center mx-auto mb-4">
                                <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                            </div>
                            <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Select a conversation</p>
                            <p className="text-[9px] text-gray-400 mt-1">Message timeline trace will appear here</p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="px-6 py-3 border-b border-gray-200 dark:border-white/5 bg-white dark:bg-[#0D1117] flex items-center justify-between shrink-0">
                            <div>
                                <p className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-widest">{selConv?.contact_name || 'Visitor'}</p>
                                <p className="text-[9px] text-gray-400 uppercase tracking-wider">{selConv?.channel} · {messages.length} messages</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                                selConv?.status === 'open' || selConv?.status === 'Open' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600' : 'bg-gray-100 dark:bg-white/10 text-gray-500'
                            }`}>{selConv?.status || 'open'}</span>
                        </div>
                        <div className="flex-1 overflow-y-auto px-6 py-5 custom-scrollbar space-y-3">
                            {messages.map((msg, idx) => {
                                const isUser = msg.role === 'user';
                                const isNote = msg.type === 'note';
                                const time = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                return (
                                    <div key={msg.id} className="flex gap-3 items-start">
                                        <div className={`mt-2 w-2.5 h-2.5 rounded-full shrink-0 ${isNote ? 'bg-amber-400' : isUser ? 'bg-blue-500' : 'bg-emerald-500'}`}></div>
                                        <div className={`flex-1 rounded-2xl border px-4 py-3 ${
                                            isNote ? 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30' :
                                            isUser ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/30' :
                                            'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/30'
                                        }`}>
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <span className={`text-[9px] font-black uppercase tracking-widest ${
                                                    isNote ? 'text-amber-600' : isUser ? 'text-blue-600' : 'text-emerald-600'
                                                }`}>{isNote ? '📝 Internal Note' : isUser ? '↙ User' : '↗ Agent'}</span>
                                                <span className="text-[9px] text-gray-400 font-mono">{time}</span>
                                                {idx === 0 && <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/20 text-[8px] text-indigo-500 font-black">START</span>}
                                            </div>
                                            <p className="text-[11px] text-gray-800 dark:text-gray-200 leading-relaxed">{msg.content}</p>
                                        </div>
                                    </div>
                                );
                            })}
                            {messages.length === 0 && <p className="text-center py-8 text-[10px] text-gray-400 uppercase tracking-widest">No messages in this conversation</p>}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

const AgentBuilderContent: React.FC<AgentBuilderScreenProps & { previewDevice: 'mobile' | 'desktop' | 'tablet', setPreviewDevice: (d: 'mobile' | 'desktop' | 'tablet') => void }> = ({ 
    agent, workspaceName, onBack, showToast, onUpdateAgent, previewDevice, setPreviewDevice 
}) => {
    const { config, setConfig, isDirty, resetDirty } = useConfig();
    const [activeTab, setActiveTab] = useState<'build' | 'train' | 'integrations' | 'publish' | 'monitor'>('build');
    const [isVoiceCallMinimized, setIsVoiceCallMinimized] = useState(false);
    const [selectedChannel, setSelectedChannel] = useState<AgentChannel>('web');
    const defaultOptionalChannels: AgentChannel[] = ['voice', 'web', 'whatsapp', 'facebook', 'instagram'];

    const [customChannels, setCustomChannels] = useState<AgentChannel[]>(() => {
        const saved = config.integrationConfig?.builderCustomChannels;
        return Array.isArray(saved) ? (saved as AgentChannel[]) : defaultOptionalChannels;
    });
    const [showChannelPicker, setShowChannelPicker] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [previewMode, setPreviewMode] = useState<'studio' | 'live'>('studio');
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);

    const DESKTOP_AGENT_CAPSULE_CLASS = 'w-40 px-4 py-3 text-[11px] gap-2.5 rounded-2xl';
    const DESKTOP_SOCIAL_CAPSULE_CLASS = 'w-40 px-4 py-3 text-[11px] gap-2.5 rounded-xl';
    const MOBILE_AGENT_CAPSULE_CLASS = 'gap-3 px-4 py-2.5 rounded-xl text-[10px]';
    const MOBILE_SOCIAL_CAPSULE_CLASS = 'gap-2.5 px-3.5 py-2 rounded-lg text-[10px]';

    const PhoneGlyph = () => (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
    );

    const WhatsAppGlyph = () => (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="currentColor" aria-hidden="true">
            <path d="M19.05 4.94A9.86 9.86 0 0 0 12.02 2C6.56 2 2.13 6.43 2.13 11.89c0 1.75.46 3.46 1.34 4.97L2 22l5.27-1.38a9.9 9.9 0 0 0 4.75 1.22h.01c5.46 0 9.89-4.43 9.89-9.89 0-2.64-1.03-5.12-2.87-7.01Zm-7.03 15.21h-.01a8.18 8.18 0 0 1-4.16-1.14l-.3-.18-3.13.82.84-3.05-.2-.31a8.15 8.15 0 0 1-1.26-4.37c0-4.53 3.69-8.22 8.22-8.22 2.2 0 4.27.85 5.83 2.41a8.16 8.16 0 0 1 2.4 5.82c0 4.53-3.69 8.22-8.23 8.22Zm4.51-6.16c-.25-.12-1.47-.73-1.7-.82-.23-.08-.39-.12-.56.12-.16.24-.63.82-.78.98-.14.16-.29.18-.54.06-.25-.12-1.06-.39-2.02-1.24-.74-.66-1.24-1.47-1.39-1.72-.14-.24-.01-.37.11-.49.11-.11.24-.29.36-.43.12-.14.16-.24.24-.4.08-.16.04-.31-.02-.43-.06-.12-.56-1.35-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.23.24-.87.85-.87 2.06s.89 2.39 1.01 2.55c.12.16 1.74 2.65 4.2 3.72.58.25 1.04.4 1.39.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.1-.22-.16-.47-.28Z"/>
        </svg>
    );

    const FacebookGlyph = () => (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="currentColor" aria-hidden="true">
            <path d="M13.62 21.99v-8.22h2.76l.41-3.2h-3.17V8.52c0-.93.26-1.56 1.59-1.56h1.7V4.1c-.29-.04-1.31-.12-2.5-.12-2.48 0-4.17 1.52-4.17 4.3v2.39H7.43v3.2h2.81v8.12h3.38Z" />
        </svg>
    );

    const InstagramGlyph = () => (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="currentColor" aria-hidden="true">
            <path d="M12 7.4A4.6 4.6 0 1 0 16.6 12 4.6 4.6 0 0 0 12 7.4Zm0 7.6A3 3 0 1 1 15 12a3 3 0 0 1-3 3Z" />
            <path d="M17.2 2.8H6.8A4 4 0 0 0 2.8 6.8v10.4a4 4 0 0 0 4 4h10.4a4 4 0 0 0 4-4V6.8a4 4 0 0 0-4-4Zm2.4 14.4a2.4 2.4 0 0 1-2.4 2.4H6.8a2.4 2.4 0 0 1-2.4-2.4V6.8a2.4 2.4 0 0 1 2.4-2.4h10.4a2.4 2.4 0 0 1 2.4 2.4Z" />
            <circle cx="17.6" cy="6.4" r="1" />
        </svg>
    );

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
            Icon: PhoneGlyph,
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
            Icon: WhatsAppGlyph,
            activeClass: 'bg-[#25D366] text-white shadow-lg shadow-green-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#25D366] border border-green-200 dark:border-green-500/20'
        },
        {
            channel: 'facebook',
            label: 'Facebook',
            Icon: FacebookGlyph,
            activeClass: 'bg-[#1877F2] text-white shadow-lg shadow-blue-500/30',
            inactiveClass: 'bg-white dark:bg-white/5 text-[#1877F2] border border-blue-200 dark:border-blue-500/20'
        },
        {
            channel: 'instagram',
            label: 'Instagram',
            Icon: InstagramGlyph,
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

    const customCapsules = optionalCapsuleOptions.filter(item => customChannels.includes(item.channel));
    const sortedPickerChannels = [
        ...optionalCapsuleOptions.filter(item => customChannels.includes(item.channel)),
        ...optionalCapsuleOptions.filter(item => !customChannels.includes(item.channel)),
    ];

    useEffect(() => {
        const saved = config.integrationConfig?.builderCustomChannels;
        if (Array.isArray(saved)) {
            setCustomChannels(saved as AgentChannel[]);
            return;
        }
        setCustomChannels(defaultOptionalChannels);
    }, [config.integrationConfig?.builderCustomChannels]);

    const handleAddCustomCapsule = () => {
        setShowChannelPicker(true);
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

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 1024);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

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
            case 'integrations': return <IntegrationsPanel showToast={showToast} />;
            case 'publish': return <PublishPanel agent={agent} selectedChannel={selectedChannel === 'chat' ? 'web' : selectedChannel} showToast={showToast} />;
            case 'monitor': return <WorkflowMonitorPanel agentId={agent.id} workspaceId={agent.workspaceId || agent.workspace_id || ''} />;
            case 'build':
            default:
                const isLivePreview = previewMode === 'live';
                const hasWebsiteUrl = !!config.websiteUrl;

                // Visual Flow Canvas — full-screen canvas editor
                if (selectedChannel === 'flows') {
                    return (
                        <VisualFlowBuilder
                            nodes={(config.flowNodes as any[]) || []}
                            edges={(config.flowEdges as any[]) || []}
                            onNodesChange={(nodes) => setConfig(prev => ({ ...prev, flowNodes: nodes }))}
                            onEdgesChange={(edges) => setConfig(prev => ({ ...prev, flowEdges: edges }))}
                            onSave={(nodes, edges) => {
                                setConfig(prev => ({ ...prev, flowNodes: nodes, flowEdges: edges }));
                                handleSave();
                            }}
                            onClose={() => setSelectedChannel('web')}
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
                                    className="w-full h-full border-none opacity-60 dark:opacity-40 filter grayscale-[0.2]"
                                    title="Website Context Preview"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"></div>
                            </div>
                        )}

                        <div className="hidden lg:block absolute left-3 top-6 z-30">
                            <div className="max-h-[calc(100vh-8.5rem)] overflow-y-auto custom-scrollbar pr-1 bg-white/80 dark:bg-[#0D1117]/70 backdrop-blur-xl border border-gray-200/70 dark:border-white/10 rounded-2xl p-2 shadow-[0_12px_40px_rgba(15,23,42,0.16)]">
                                <div className="flex flex-col gap-1.5">
                            {[baseAgentCapsule].map(({ channel, label, Icon, isAgent, activeClass, inactiveClass }) => {
                                const selected = selectedChannel === channel;
                                return (
                                    <div key={channel} className="group relative">
                                        <button
                                            onClick={() => setSelectedChannel(channel)}
                                            className={`${isAgent ? DESKTOP_AGENT_CAPSULE_CLASS : DESKTOP_SOCIAL_CAPSULE_CLASS} font-black uppercase tracking-wider transition-all flex items-center ${selected ? activeClass : inactiveClass}`}
                                            title={`${label} Preview`}
                                        >
                                            {isAgent ? (
                                                <img src={config.avatarUrl} alt={label} className="w-5.5 h-5.5 rounded-full object-cover ring-1 ring-white/40 shrink-0" />
                                            ) : (
                                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                            )}
                                            <span className="whitespace-nowrap">{label}</span>
                                        </button>
                                        <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[10px] font-bold px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg">
                                            {label}
                                        </span>
                                    </div>
                                );
                            })}
                            {customCapsules.map(({ channel, label, Icon, activeClass, inactiveClass }) => {
                                const selected = selectedChannel === channel;
                                return (
                                    <div key={channel} className="group relative">
                                        <button
                                            onClick={() => channel === 'integrations' ? setActiveTab('integrations') : setSelectedChannel(channel)}
                                            className={`${DESKTOP_SOCIAL_CAPSULE_CLASS} font-black uppercase tracking-wider transition-all flex items-center ${selected ? activeClass : inactiveClass}`}
                                            title={channel === 'integrations' ? 'Open Integrations Tab' : `${label} Preview`}
                                        >
                                            <Icon className="w-3.5 h-3.5 shrink-0" />
                                            <span className="whitespace-nowrap">{label}</span>
                                        </button>
                                        <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[10px] font-bold px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg">
                                            {label}
                                        </span>
                                    </div>
                                );
                            })}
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
                                </div>
                            </div>
                        </div>

                        <div className={`flex-1 h-full relative z-10 flex flex-col transition-all duration-700 ease-in-out overflow-hidden lg:pl-36 ${isSidebarOpen ? 'lg:pr-[340px]' : 'pr-0'}`}>
                            <div className={`
                                relative z-20 animate-in zoom-in-95 duration-700 w-full h-full pointer-events-none
                                ${isLivePreview ? '' : 'flex items-center justify-center'}
                            `}>
                                <div className={`
                                    pointer-events-auto transition-all duration-500 ease-in-out
                                    ${isLivePreview 
                                        ? `absolute bottom-10 ${config.launcherPosition === 'Left' ? 'left-10' : 'right-10'}` 
                                        : ''
                                    }
                                `}>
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
                            </div>
                        </div>
                        
                        <aside 
                            className={`fixed top-14 sm:top-16 bottom-0 right-0 lg:w-[340px] w-full bg-white dark:bg-[#0F1115] border-l border-gray-200 dark:border-white/5 flex flex-col shadow-2xl z-[150] transition-transform duration-500 cubic-bezier(0.34, 1.56, 0.64, 1) ${isSidebarOpen ? 'translate-y-0 lg:translate-y-0 lg:translate-x-0' : 'translate-y-full lg:translate-y-0 lg:translate-x-full'}`}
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
                                <BuilderPanel channel={selectedChannel} workspaceId={agent.workspaceId || agent.workspace_id} />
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
                                    onClick={() => setSelectedChannel(channel)}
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
                    <div className="w-full max-w-md bg-white dark:bg-[#0F1115] border border-gray-200 dark:border-white/10 rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.35)] overflow-hidden animate-in zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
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

            <div className="flex-1 overflow-hidden relative pb-20 sm:pb-0">
                {renderMainContent()}
            </div>
            {activeTab === 'build' && !isSidebarOpen && isMobile && (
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
