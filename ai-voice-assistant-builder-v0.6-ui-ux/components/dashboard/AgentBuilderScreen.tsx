
import React, { useState } from 'react';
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
import { supabase } from '../../lib/supabase';

interface AgentBuilderScreenProps {
    agent: Agent & { workspaceId?: string; workspace_id?: string };
    workspaceName: string;
    onBack: () => void;
    showToast: (message: string) => void;
    onUpdateAgent: () => void;
}

const AgentBuilderContent: React.FC<AgentBuilderScreenProps & { previewDevice: 'mobile' | 'desktop', setPreviewDevice: (d: 'mobile' | 'desktop') => void }> = ({ 
    agent, workspaceName, onBack, showToast, onUpdateAgent, previewDevice, setPreviewDevice 
}) => {
    const { config, isDirty, resetDirty } = useConfig();
    const [activeTab, setActiveTab] = useState<'build' | 'train' | 'integrations' | 'publish'>('build');
    const [isVoiceCallMinimized, setIsVoiceCallMinimized] = useState(false);
    const [selectedChannel, setSelectedChannel] = useState<AgentChannel>('web');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    
    // New state for Preview Mode: 'studio' (Centered, no BG) or 'live' (Website BG, Positioned)
    const [previewMode, setPreviewMode] = useState<'studio' | 'live'>('studio');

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
            showToast("Changes saved successfully!");
        } catch (e: any) {
            console.error("Save error:", e);
            const errorMsg = e.message || (typeof e === 'object' ? JSON.stringify(e) : String(e));
            showToast(`Save error: ${errorMsg}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderMainContent = () => {
        switch (activeTab) {
            case 'train': return <TrainPanel onSave={handleSave} />;
            case 'integrations': return <IntegrationsPanel showToast={showToast} />;
            case 'publish': return <PublishPanel agent={agent} selectedChannel={selectedChannel} showToast={showToast} />;
            case 'build':
            default:
                const isLivePreview = previewMode === 'live';
                const hasWebsiteUrl = !!config.websiteUrl;

                return (
                    <div className={`w-full h-full relative flex overflow-hidden ${isLivePreview && hasWebsiteUrl ? 'bg-white dark:bg-black' : 'bg-gray-50 dark:bg-[#08090D]'}`}>
                        {/* Background Website Preview Iframe - Only visible in Live Mode */}
                        {isLivePreview && hasWebsiteUrl && (
                            <div className="absolute inset-0 z-0 w-full h-full pointer-events-none opacity-100 transition-opacity duration-500">
                                <iframe 
                                    src={config.websiteUrl?.startsWith('http') ? config.websiteUrl : `https://${config.websiteUrl}`} 
                                    className="w-full h-full border-none"
                                    title="Website Background Preview"
                                />
                                {/* Overlay to ensure clicks go to the chatbot when needed, but visual remains */}
                                <div className="absolute inset-0 bg-transparent"></div>
                            </div>
                        )}

                        <div className={`flex-1 h-full relative z-10 flex flex-col transition-all duration-700 ease-in-out overflow-hidden ${isSidebarOpen ? 'pr-[340px]' : 'pr-0'}`}>
                            {/* 
                                Preview Container Logic:
                                - Studio Mode: Flex Center (Centered on screen)
                                - Live Mode: Absolute positioning based on config.launcherPosition
                            */}
                            <div className={`
                                relative z-20 animate-in zoom-in-95 duration-700 w-full h-full pointer-events-none
                                ${isLivePreview ? '' : 'flex items-center justify-center'}
                            `}>
                                <div className={`
                                    pointer-events-auto transition-all duration-500 ease-in-out
                                    ${isLivePreview 
                                        ? `absolute bottom-8 ${config.launcherPosition === 'Left' ? 'left-8' : 'right-8'}` 
                                        : ''
                                    }
                                `}>
                                    <ChatbotPreview
                                        key={`${selectedChannel}-${agent.id}`}
                                        isMinimized={isVoiceCallMinimized}
                                        onMinimize={setIsVoiceCallMinimized}
                                        channel={selectedChannel}
                                        viewMode={previewDevice}
                                        agentId={agent.id}
                                        workspaceId={agent.workspaceId || agent.workspace_id}
                                        isParentSidebarOpen={isSidebarOpen}
                                    />
                                </div>
                            </div>
                        </div>
                        
                        <aside 
                            className={`fixed top-16 bottom-0 right-0 w-[340px] bg-white dark:bg-[#0F1115] border-l border-gray-200 dark:border-white/5 flex flex-col shadow-2xl z-[150] transition-transform duration-500 cubic-bezier(0.34, 1.56, 0.64, 1) ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}
                        >
                            <button 
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                className={`absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full w-12 h-16 bg-white dark:bg-[#0F1115] border border-r-0 border-gray-200 dark:border-white/5 rounded-l-2xl flex items-center justify-center shadow-[-10px_0_20px_rgba(0,0,0,0.1)] transition-all group ${!isSidebarOpen ? 'bg-indigo-600 dark:bg-indigo-600 text-white border-none shadow-none' : 'text-gray-400 hover:text-indigo-500'}`}
                            >
                                <SettingsIcon className={`w-6 h-6 transition-transform duration-500 ${isSidebarOpen ? 'rotate-90' : 'rotate-0'}`} />
                            </button>

                            <div className="px-6 py-4 border-b border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-transparent shrink-0">
                                <h2 className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Control Console</h2>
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
        <div className="h-full w-full flex flex-col bg-white dark:bg-[#020617] animate-in fade-in duration-500 overflow-hidden">
            <header className="h-16 px-6 border-b border-gray-200 dark:border-white/5 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl flex items-center justify-between shrink-0 z-[160]">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 transition-all active:scale-90 border border-transparent">
                        <ArrowLeftIcon className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tight flex items-center gap-2 leading-none truncate">
                            {agent.name}
                            <span className="text-[7px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest px-2 py-0.5 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-full shrink-0">{workspaceName}</span>
                        </h1>
                    </div>
                </div>

                <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5 shrink-0">
                    {(['build', 'train', 'integrations', 'publish'] as const).map(tab => (
                        <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                            {tab}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                    {activeTab === 'build' && (
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-lg border border-gray-200 dark:border-white/5">
                            {/* Device Toggles */}
                            <button onClick={() => setPreviewDevice('mobile')} className={`p-1.5 rounded-md transition-all ${previewDevice === 'mobile' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400'}`}>
                                <SmartphoneIcon className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setPreviewDevice('desktop')} className={`p-1.5 rounded-md transition-all ${previewDevice === 'desktop' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-400'}`}>
                                <MonitorIcon className="w-3.5 h-3.5" />
                            </button>
                            <div className="w-px h-4 bg-gray-300 dark:bg-white/10 mx-1 self-center"></div>
                            {/* Preview Mode Toggle */}
                            <button 
                                onClick={() => setPreviewMode(previewMode === 'studio' ? 'live' : 'studio')} 
                                className={`p-1.5 rounded-md transition-all flex items-center gap-1 ${previewMode === 'live' ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'}`}
                                title={previewMode === 'live' ? 'Switch to Studio View' : 'Switch to Live Website Preview'}
                            >
                                <GlobeIcon className="w-3.5 h-3.5" />
                                {previewMode === 'live' && <span className="text-[9px] font-black uppercase tracking-widest mr-1">Live</span>}
                            </button>
                        </div>
                    )}
                    
                    <button 
                        onClick={handleSave} 
                        disabled={!isDirty || isSubmitting}
                        className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg ${isDirty ? 'bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-105 active:scale-95' : 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-600 cursor-not-allowed'}`}
                    >
                        {isSubmitting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Commit Changes'}
                    </button>
                </div>
            </header>
            <div className="flex-1 overflow-hidden relative">
                {renderMainContent()}
            </div>
        </div>
    );
};

const AgentBuilderScreen: React.FC<AgentBuilderScreenProps> = (props) => {
    const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
    return (
        <ConfigProvider initialConfig={props.agent.config} agentId={props.agent.id}>
            <AgentBuilderContent {...props} previewDevice={previewDevice} setPreviewDevice={setPreviewDevice} />
        </ConfigProvider>
    );
}

export default AgentBuilderScreen;
