
import React, { useState, useEffect } from 'react';
import { Agent, AgentChannel } from '../../types';
import { CHANNEL_ICONS } from '../dashboard/AllAgentsScreen';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { LinkIcon } from '../icons/LinkIcon';
import { MonitorIcon } from '../icons/MonitorIcon';
import { SmartphoneIcon } from '../icons/SmartphoneIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { supabase } from '../../lib/supabase';

interface PublishPanelProps {
    agent: Agent;
    selectedChannel: AgentChannel;
    showToast: (message: string) => void;
}

const WebPublish: React.FC<{ agent: Agent, showToast: (message: string) => void }> = ({ agent, showToast }) => {
    const [config, setConfig] = useState({
        autoOpen: false,
        openDelay: 3,
        position: 'right',
        theme: 'dynamic'
    });
    
    const [origin, setOrigin] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setOrigin(window.location.origin);
        }
    }, []);

        const effectiveOrigin = origin || (typeof window !== 'undefined' ? window.location.origin : '');
        const widgetSrc = effectiveOrigin ? `${effectiveOrigin}/widget.js` : '/widget.js';

        const embedCode = `<script
    src="${widgetSrc}"
    data-agent-id="${agent.id}"
    data-auto-open="${config.autoOpen}"
    data-delay="${config.openDelay}"
    data-position="${config.position}"
    defer
></script>`;

        const directUrl = `${effectiveOrigin}/?chat=${agent.id}`;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                {/* Deployment Config */}
                <div className="lg:col-span-3 space-y-6 text-left">
                    <div className="bg-gradient-to-br from-indigo-600/20 to-cyan-500/5 border border-indigo-500/20 rounded-3xl p-8 flex items-start gap-6">
                        <div className="p-4 bg-indigo-600 rounded-2xl text-white shadow-glow flex-shrink-0">
                            <CodeIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white mb-2 tracking-tight">Website Integration</h2>
                            <p className="text-gray-400 text-sm leading-relaxed max-w-md">Deploy your agent globally by adding this high-performance script to your site's header.</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-luxury-900 p-8 rounded-3xl border border-gray-200 dark:border-white/5 space-y-8 shadow-2xl">
                        <h3 className="font-black text-gray-800 dark:text-gray-200 text-xs uppercase tracking-[0.2em] flex items-center gap-3">
                             <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-glow"></div>
                             Behavioral Rules
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-white/[0.02] rounded-2xl border border-transparent hover:border-indigo-500/30 transition-all cursor-pointer" onClick={() => setConfig(p => ({...p, autoOpen: !p.autoOpen}))}>
                                    <div>
                                        <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">Proactive Mode</p>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">Auto-trigger on visit</p>
                                    </div>
                                    <button className={`w-12 h-6 rounded-full p-1 transition-all duration-300 ${config.autoOpen ? 'bg-indigo-600 shadow-glow' : 'bg-gray-300 dark:bg-gray-700'}`}>
                                        <div className={`w-4 h-4 bg-white rounded-full shadow-lg transform transition-transform duration-300 ${config.autoOpen ? 'translate-x-6' : ''}`} />
                                    </button>
                                </div>

                                {config.autoOpen && (
                                    <div className="p-5 bg-indigo-500/5 rounded-2xl border border-indigo-500/20 animate-in slide-in-from-top-4 duration-300">
                                        <div className="flex justify-between items-center mb-4">
                                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Initial Delay</label>
                                            <span className="text-xs font-black text-indigo-500">{config.openDelay} Seconds</span>
                                        </div>
                                        <input 
                                            type="range" min="0" max="30" step="1" 
                                            value={config.openDelay} 
                                            onChange={(e) => setConfig(p => ({...p, openDelay: parseInt(e.target.value)}))}
                                            className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-4">
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3 block px-1">Screen Position</label>
                                <div className="flex bg-gray-50 dark:bg-luxury-950 p-1.5 rounded-2xl border border-gray-200 dark:border-white/5">
                                    {['left', 'right'].map(pos => (
                                        <button key={pos} onClick={() => setConfig(p => ({...p, position: pos}))} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${config.position === pos ? 'bg-white dark:bg-indigo-600 shadow-xl text-indigo-600 dark:text-white' : 'text-gray-400 hover:text-gray-600'}`}>
                                            {pos}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                         <div className="flex justify-between items-center px-2">
                            <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em]">HTML Embed Snippet</h3>
                            <button onClick={() => { navigator.clipboard.writeText(embedCode); showToast('Code copied to clipboard!'); }} className="text-[10px] font-black text-indigo-500 hover:text-indigo-400 transition-all flex items-center gap-2 uppercase tracking-widest">
                                <CodeIcon className="w-4 h-4" /> Copy Snippet
                            </button>
                         </div>
                        <div className="bg-luxury-950 rounded-[32px] p-4 sm:p-8 relative group overflow-hidden border border-white/5 shadow-2xl">
                            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-400"></div>
                            <pre className="text-indigo-300 text-[10px] sm:text-xs font-mono overflow-x-auto leading-relaxed opacity-90 scrollbar-thin scrollbar-thumb-indigo-500/30 scrollbar-track-transparent">
                                {embedCode}
                            </pre>
                        </div>
                    </div>
                </div>

                {/* Direct Access Sidebar */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-gradient-to-br from-indigo-600 to-indigo-900 p-10 rounded-[48px] text-center shadow-float relative overflow-hidden group">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent"></div>
                        
                        <div className="relative z-10 flex flex-col items-center">
                            <h3 className="text-2xl font-black text-white mb-2 uppercase tracking-tighter">Direct Connect</h3>
                            <p className="text-indigo-100/70 text-xs font-bold mb-8 uppercase tracking-widest">Public Landing Link</p>
                            
                            <div className="bg-white p-6 rounded-[40px] shadow-2xl mb-8 transform group-hover:scale-105 transition-all duration-700 border-8 border-indigo-400/20">
                                <img 
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(directUrl)}&bgcolor=ffffff&color=4f46e5`} 
                                    alt="QR Access" 
                                    className="w-40 h-40"
                                />
                            </div>

                            <button onClick={() => { navigator.clipboard.writeText(directUrl); showToast('Link copied!'); }} className="w-full bg-white text-indigo-600 font-black py-4 rounded-[20px] text-[10px] uppercase tracking-[0.2em] shadow-xl hover:bg-gray-50 active:scale-95 transition-all flex items-center justify-center gap-3">
                                <LinkIcon className="w-4 h-4" /> Copy Landing Link
                            </button>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-luxury-900 p-8 rounded-[32px] border border-gray-100 dark:border-white/5">
                        <h4 className="text-gray-900 dark:text-white font-black text-xs uppercase tracking-[0.2em] mb-6">Status Checklist</h4>
                        <div className="space-y-4">
                            {[
                                { t: 'Brain Sync Complete', done: agent.config.knowledgeSources.length > 0 },
                                { t: 'Voice Identity Verified', done: true },
                                { t: 'Target Domain Whitelisted', done: !!agent.config.websiteUrl },
                                { t: 'Lead CRM Active', done: true }
                            ].map((step, i) => (
                                <div key={i} className="flex items-center gap-4 group">
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-colors ${step.done ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-200 dark:border-gray-800 text-transparent'}`}>
                                        <CheckCircleIcon className="w-3.5 h-3.5" />
                                    </div>
                                    <span className={`text-xs font-bold transition-opacity ${step.done ? 'text-gray-900 dark:text-gray-200' : 'text-gray-400 opacity-50'}`}>{step.t}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const WhatsAppPublish: React.FC = () => (
     <div className="max-w-3xl mx-auto text-center py-20 animate-in zoom-in-95 duration-700">
        <div className="w-24 h-24 mx-auto bg-green-500/10 rounded-[40px] flex items-center justify-center mb-8 shadow-glow shadow-green-500/20 border border-green-500/20">
            <CHANNEL_ICONS.whatsapp className="w-12 h-12 text-green-500" />
        </div>
        <h2 className="text-4xl font-black text-white mb-4 uppercase tracking-tighter">WhatsApp Enterprise</h2>
        <p className="text-gray-400 mb-12 text-lg font-medium leading-relaxed">Scale your conversations on the world's most trusted messaging app. Full AI integration for 24/7 client management.</p>
        
        <button className="bg-[#25D366] hover:bg-[#1ebd5e] text-white font-black px-12 py-5 rounded-3xl transition-all shadow-glow shadow-green-500/40 flex items-center justify-center gap-4 text-xs uppercase tracking-[0.3em] mx-auto active:scale-95">
            <FacebookIcon className="w-6 h-6" />
            Connect via Meta Onboarding
        </button>
    </div>
);

const PublishPanel: React.FC<PublishPanelProps> = ({ agent, selectedChannel, showToast }) => {
    const [currentStatus, setCurrentStatus] = useState<'Live' | 'Draft' | 'Training'>(agent.status);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    useEffect(() => { setCurrentStatus(agent.status); }, [agent.status]);

    const handleStatusToggle = async () => {
        const newStatus = currentStatus === 'Live' ? 'Draft' : 'Live';
        setIsUpdatingStatus(true);
        try {
            const { error } = await supabase.from('agents').update({ status: newStatus }).eq('id', agent.id);
            if (error) throw error;
            setCurrentStatus(newStatus);
            showToast(`Status: Agent identity ${newStatus}`);
        } catch (e: any) {
            showToast(`Sync Error: ${e.message}`);
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    return (
        <div className="w-full h-full overflow-y-auto bg-gray-50 dark:bg-luxury-950 custom-scrollbar pb-32">
            <div className="max-w-6xl mx-auto p-8 md:p-12">
                <div className="mb-12 bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[40px] p-10 flex items-center justify-between shadow-xl">
                    <div className="flex items-center gap-8">
                        <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-xs font-black uppercase tracking-widest border-2 transition-all duration-500 ${currentStatus === 'Live' ? 'bg-indigo-600/10 text-indigo-600 border-indigo-600/20 shadow-glow' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                            {currentStatus === 'Live' ? 'LIVE' : 'OFF'}
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter mb-1">
                                Runtime Status: <span className={currentStatus === 'Live' ? 'text-indigo-600' : 'text-gray-400'}>{currentStatus}</span>
                            </h2>
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                                {currentStatus === 'Live' ? 'Cloud services active globally.' : 'Development mode enabled.'}
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={handleStatusToggle}
                        disabled={isUpdatingStatus}
                        className={`px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all transform active:scale-95 shadow-2xl ${currentStatus === 'Live' ? 'bg-gray-900 text-white hover:bg-black' : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-500/20'}`}
                    >
                        {isUpdatingStatus ? 'Syncing...' : (currentStatus === 'Live' ? 'Disable Global Access' : 'Go Live Now')}
                    </button>
                </div>

                {selectedChannel === 'web' ? <WebPublish agent={agent} showToast={showToast} /> : <WhatsAppPublish />}
            </div>
        </div>
    );
};

export default PublishPanel;
