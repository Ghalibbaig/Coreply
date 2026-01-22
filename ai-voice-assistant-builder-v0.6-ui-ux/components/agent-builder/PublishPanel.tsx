
import React, { useState } from 'react';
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

interface PublishPanelProps {
    agent: Agent;
    selectedChannel: AgentChannel;
    showToast: (message: string) => void;
}

const WebPublish: React.FC<{ agent: Agent, showToast: (message: string) => void }> = ({ agent, showToast }) => {
    const [config, setConfig] = useState({
        autoOpen: false,
        openDelay: 0,
        position: 'right',
        theme: 'dynamic'
    });

    const embedCode = `<script 
  src="https://coreply.ai/widget.js" 
  data-agent-id="${agent.id}"
  data-auto-open="${config.autoOpen}"
  data-delay="${config.openDelay}"
  data-position="${config.position}"
  data-theme="${config.theme}"
  async
></script>`;

    const directUrl = `https://coreply.ai/chat/${agent.id}`;

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                {/* Left: Configuration (3 cols) */}
                <div className="lg:col-span-3 space-y-6 text-left">
                    <div className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-6 flex items-start gap-4">
                        <div className="p-3 bg-indigo-500 rounded-xl text-white shadow-glow">
                            <CodeIcon className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white mb-1">Web Integration</h2>
                            <p className="text-gray-400 text-sm leading-relaxed">Embed your AI assistant on any website by adding a simple line of code to your HTML header.</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-luxury-900 p-6 rounded-2xl border border-gray-200 dark:border-white/5 space-y-6 shadow-sm">
                        <h3 className="font-bold text-gray-800 dark:text-gray-200 text-sm uppercase tracking-wider flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                             Widget Behavior
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-transparent hover:border-indigo-500/30 transition-all">
                                    <div>
                                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">Auto-Open</p>
                                        <p className="text-[10px] text-gray-500">Trigger on page load</p>
                                    </div>
                                    <button 
                                        onClick={() => setConfig(p => ({...p, autoOpen: !p.autoOpen}))}
                                        className={`w-10 h-5 rounded-full p-1 transition-colors ${config.autoOpen ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-700'}`}
                                    >
                                        <div className={`w-3 h-3 bg-white rounded-full shadow-md transform transition-transform ${config.autoOpen ? 'translate-x-5' : ''}`} />
                                    </button>
                                </div>

                                {config.autoOpen && (
                                    <div className="p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-indigo-500/20 animate-in slide-in-from-top-2">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 block">Delay: {config.openDelay}s</label>
                                        <input 
                                            type="range" min="0" max="20" step="1" 
                                            value={config.openDelay} 
                                            onChange={(e) => setConfig(p => ({...p, openDelay: parseInt(e.target.value)}))}
                                            className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-4">
                                <div className="p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-transparent">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3 block">Launcher Position</label>
                                    <div className="flex bg-white dark:bg-luxury-950 p-1 rounded-lg border border-gray-200 dark:border-white/10">
                                        <button onClick={() => setConfig(p => ({...p, position: 'left'}))} className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${config.position === 'left' ? 'bg-indigo-600 shadow-glow text-white' : 'text-gray-500 hover:text-gray-700'}`}>Left</button>
                                        <button onClick={() => setConfig(p => ({...p, position: 'right'}))} className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${config.position === 'right' ? 'bg-indigo-600 shadow-glow text-white' : 'text-gray-500 hover:text-gray-700'}`}>Right</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3">
                         <div className="flex justify-between items-center px-1">
                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Embed Snippet</h3>
                            <button onClick={() => { navigator.clipboard.writeText(embedCode); showToast('Snippet copied!'); }} className="text-[10px] font-bold text-indigo-500 hover:text-indigo-400 transition-colors flex items-center gap-1">
                                <CodeIcon className="w-3 h-3" /> Copy Code
                            </button>
                         </div>
                        <div className="bg-luxury-950 rounded-2xl p-6 relative group overflow-hidden border border-white/5 shadow-2xl">
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500"></div>
                            <pre className="text-indigo-300 text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed opacity-90">
                                {embedCode}
                            </pre>
                        </div>
                    </div>
                </div>

                {/* Right: Direct Access */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-gradient-to-br from-indigo-600 to-purple-700 p-8 rounded-[32px] text-center shadow-float relative overflow-hidden group">
                        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-700"></div>
                        
                        <div className="relative z-10">
                            <h3 className="text-xl font-bold text-white mb-2 tracking-tight">Direct Share Link</h3>
                            <p className="text-indigo-100 text-sm mb-6 opacity-80">Share this URL directly with your clients or team members.</p>
                            
                            <div className="bg-black/20 backdrop-blur-md rounded-xl p-3 mb-6 flex items-center justify-between border border-white/10">
                                <span className="text-white text-xs font-mono truncate mr-2">{directUrl}</span>
                                <button onClick={() => { navigator.clipboard.writeText(directUrl); showToast('Link copied!'); }} className="p-1.5 bg-white text-indigo-600 rounded-lg hover:bg-gray-100 transition-colors">
                                    <LinkIcon className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="bg-white p-4 rounded-3xl shadow-2xl inline-block mb-4 transform group-hover:scale-105 transition-transform duration-500 border-4 border-indigo-400/20">
                                <img 
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${directUrl}&bgcolor=ffffff&color=4f46e5`} 
                                    alt="QR Code" 
                                    className="w-32 h-32"
                                />
                                <p className="text-[10px] text-gray-400 mt-2 font-bold uppercase tracking-widest">Scan to Chat</p>
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-[24px] border-white/5">
                        <h4 className="text-white font-bold text-sm mb-4">Launch Checklist</h4>
                        <ul className="space-y-3">
                            {[
                                { t: 'Train on company data', done: agent.config.knowledgeSources.length > 0 },
                                { t: 'Customize brand colors', done: true },
                                { t: 'Set welcome message', done: agent.config.welcomeMessage.length > 0 },
                                { t: 'Connect integrations', done: agent.config.activeIntegrations.length > 0 }
                            ].map((step, i) => (
                                <li key={i} className="flex items-center gap-3 text-xs">
                                    <div className={`w-4 h-4 rounded-full flex items-center justify-center border ${step.done ? 'bg-green-500/10 border-green-500 text-green-500' : 'bg-gray-500/10 border-gray-500 text-gray-500'}`}>
                                        <CheckCircleIcon className="w-2.5 h-2.5" />
                                    </div>
                                    <span className={step.done ? 'text-gray-300' : 'text-gray-500'}>{step.t}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

const WhatsAppPublish: React.FC = () => (
     <div className="max-w-3xl mx-auto text-center py-10 animate-in slide-up duration-500">
        <div className="w-24 h-24 mx-auto bg-green-100 dark:bg-green-500/10 rounded-[40px] flex items-center justify-center mb-8 shadow-glow shadow-green-500/20 border border-green-500/30">
            <CHANNEL_ICONS.whatsapp className="w-12 h-12 text-green-600 dark:text-green-400" />
        </div>
        <h2 className="text-4xl font-extrabold text-white mb-4 tracking-tight">WhatsApp API</h2>
        <p className="text-gray-400 mb-12 text-lg max-w-xl mx-auto leading-relaxed">Instantly reach customers on the world's most popular messaging app. Full AI automation for support and sales.</p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left mb-12">
            <div className="glass-panel p-6 rounded-3xl border-white/5 hover:border-green-500/30 transition-all group">
                <div className="w-10 h-10 bg-green-500/10 rounded-xl flex items-center justify-center text-green-500 font-bold mb-4 border border-green-500/20 group-hover:bg-green-500 group-hover:text-white transition-all">1</div>
                <h4 className="font-bold text-white mb-2">Meta Business Link</h4>
                <p className="text-xs text-gray-500 leading-relaxed">Connect your official Meta Business account to verify ownership and access the API.</p>
            </div>
            <div className="glass-panel p-6 rounded-3xl border-white/5 hover:border-green-500/30 transition-all group">
                <div className="w-10 h-10 bg-green-500/10 rounded-xl flex items-center justify-center text-green-500 font-bold mb-4 border border-green-500/20 group-hover:bg-green-500 group-hover:text-white transition-all">2</div>
                <h4 className="font-bold text-white mb-2">Number Activation</h4>
                <p className="text-xs text-gray-500 leading-relaxed">Verify your business phone number to start sending and receiving AI-powered messages.</p>
            </div>
        </div>

         <button className="bg-[#25D366] hover:bg-[#1ebd5e] text-white font-extrabold px-12 py-5 rounded-2xl transition-all shadow-glow shadow-green-500/30 flex items-center justify-center gap-4 text-xl mx-auto group active:scale-95">
            <FacebookIcon className="w-7 h-7" />
            Launch Meta Onboarding
            <span className="group-hover:translate-x-2 transition-transform">&rarr;</span>
        </button>
        <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-8 font-bold">Requires a Verified Facebook Business Manager</p>
    </div>
);

const FacebookPublish: React.FC = () => (
     <div className="max-w-3xl mx-auto text-center py-10 animate-in slide-up duration-500">
        <div className="w-24 h-24 mx-auto bg-blue-100 dark:bg-blue-500/10 rounded-[40px] flex items-center justify-center mb-8 shadow-glow shadow-blue-500/20 border border-blue-500/30">
            <CHANNEL_ICONS.facebook className="w-12 h-12 text-blue-600 dark:text-blue-400" />
        </div>
        <h2 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Messenger Integration</h2>
        <p className="text-gray-400 mb-12 text-lg max-w-xl mx-auto leading-relaxed">Reply to messages from your Facebook Page instantly with human-like AI responses.</p>
        
        <button className="bg-[#1877F2] hover:bg-[#166fe5] text-white font-extrabold px-12 py-5 rounded-2xl transition-all shadow-glow shadow-blue-500/30 flex items-center justify-center gap-4 text-xl mx-auto group active:scale-95">
            <FacebookIcon className="w-7 h-7" />
            Connect Facebook Page
        </button>
         <div className="flex items-center justify-center gap-6 mt-12 opacity-50">
            <img src="https://upload.wikimedia.org/wikipedia/commons/b/b8/2021_Facebook_icon.svg" className="h-6 filter grayscale" alt="FB" />
            <img src="https://upload.wikimedia.org/wikipedia/commons/b/be/Facebook_Messenger_logo_2020.svg" className="h-6 filter grayscale" alt="Messenger" />
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Official Partner API</span>
         </div>
    </div>
);

const GenericComingSoon: React.FC<{ channel: AgentChannel }> = ({ channel }) => {
    const ChannelIcon = CHANNEL_ICONS[channel];
    const name = channel.charAt(0).toUpperCase() + channel.slice(1);
    return (
        <div className="max-w-2xl mx-auto text-center py-20 animate-in fade-in zoom-in-95 duration-700">
            <div className="relative inline-block mb-8">
                <div className="absolute inset-0 bg-indigo-500/20 blur-[60px] rounded-full"></div>
                <div className="w-24 h-24 mx-auto bg-luxury-900 border border-white/10 rounded-[40px] flex items-center justify-center relative shadow-2xl">
                    <ChannelIcon className="w-12 h-12 text-gray-500" />
                </div>
                <div className="absolute -bottom-2 -right-2 bg-gold-500 text-black text-[10px] font-bold px-3 py-1 rounded-full shadow-lg border border-black/10 uppercase tracking-wide">
                    Next Up
                </div>
            </div>
            
            <h2 className="text-3xl font-extrabold text-white mb-4 tracking-tight">{name} Channel</h2>
            <p className="text-gray-400 mb-10 max-w-md mx-auto leading-relaxed">Our engineers are working on bringing full AI automation to {name}. Join the priority waitlist to get notified when it goes live.</p>
            
            <div className="bg-luxury-900 p-2 rounded-2xl border border-white/10 flex shadow-2xl max-w-md mx-auto">
                <input type="email" placeholder="Your work email" className="flex-grow bg-transparent px-5 py-3 text-sm outline-none text-white placeholder-gray-600" />
                <button className="bg-indigo-600 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-indigo-500 transition-all active:scale-95 shadow-glow">Notify Me</button>
            </div>
            <div className="mt-8 flex justify-center gap-4 items-center opacity-30">
                <div className="h-px w-12 bg-gray-600"></div>
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Coming Q4 2025</span>
                <div className="h-px w-12 bg-gray-600"></div>
            </div>
        </div>
    )
};

const PublishPanel: React.FC<PublishPanelProps> = ({ agent, selectedChannel, showToast }) => {
    const renderChannelContent = () => {
        switch (selectedChannel) {
            case 'web': return <WebPublish agent={agent} showToast={showToast} />;
            case 'whatsapp': return <WhatsAppPublish />;
            case 'facebook': return <FacebookPublish />;
            default: return <GenericComingSoon channel={selectedChannel} />;
        }
    };
    
    return (
        <div className="w-full h-full overflow-y-auto bg-luxury-950">
            <div className="max-w-6xl mx-auto p-6 md:p-12">
                {renderChannelContent()}
            </div>
        </div>
    );
};

export default PublishPanel;
