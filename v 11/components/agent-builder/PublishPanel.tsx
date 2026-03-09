
import React, { useState, useEffect } from 'react';
import { Agent, AgentChannel } from '../../types';
import { CHANNEL_ICONS } from '../dashboard/AllAgentsScreen';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { LinkIcon } from '../icons/LinkIcon';
import { MonitorIcon } from '../icons/MonitorIcon';
import { SmartphoneIcon } from '../icons/SmartphoneIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { PhoneIcon } from '../icons/PhoneIcon';
import { GlobeIcon } from '../icons/GlobeIcon';
import { supabase } from '../../lib/supabase';

interface PublishPanelProps {
    agent: Agent;
    selectedChannel: AgentChannel;
    showToast: (message: string) => void;
}

const CHANNEL_TABS: { id: AgentChannel; label: string; icon: React.FC<any> }[] = [
    { id: 'web', label: 'Website', icon: GlobeIcon },
    { id: 'whatsapp', label: 'WhatsApp', icon: WhatsAppIcon },
    { id: 'instagram', label: 'Instagram', icon: InstagramIcon },
    { id: 'facebook', label: 'Facebook', icon: FacebookIcon },
    { id: 'voice', label: 'Voice', icon: PhoneIcon },
];

const SOCIAL_HANDLE_DEFS = [
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'facebook', label: 'Facebook Page' },
    { key: 'instagram', label: 'Instagram' },
    { key: 'tiktok', label: 'TikTok' },
    { key: 'telegram', label: 'Telegram Bot' },
    { key: 'email', label: 'Email' },
] as const;

const SocialReadinessChecks: React.FC<{ agent: Agent }> = ({ agent }) => {
    const readiness = SOCIAL_HANDLE_DEFS.map((handle) => {
        const handleConfig = agent.config.integrationConfig?.[handle.key] || {};
        const channelOverrides = agent.config.integrationConfig?.channel_overrides?.[handle.key];
        const isConnected = agent.config.activeIntegrations.includes(handle.key);
        const verificationStatus = String(handleConfig.verificationStatus || '').toLowerCase();
        const hasWelcomeMessage = String(handleConfig.welcomeMessage || '').trim().length > 0;
        const hasOverrides = Boolean(channelOverrides);

        const blockers: string[] = [];
        if (!isConnected) blockers.push('Not connected');
        if (verificationStatus !== 'verified') blockers.push('Verification pending');
        if (!hasWelcomeMessage) blockers.push('Welcome message missing');
        if (!hasOverrides) blockers.push('Channel overrides not configured');

        return {
            ...handle,
            ready: blockers.length === 0,
            blockers,
        };
    });

    const readyCount = readiness.filter((r) => r.ready).length;

    return (
        <div className="mb-8 bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 sm:p-8 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                    <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em]">Social Handle Readiness</h3>
                    <p className="mt-2 text-[11px] font-bold text-gray-500 uppercase tracking-wider">{readyCount}/{readiness.length} channels ready for publish</p>
                </div>
                <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${readyCount === readiness.length ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'}`}>
                    {readyCount === readiness.length ? 'Ready' : 'Action Required'}
                </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {readiness.map((item) => (
                    <div key={item.key} className={`rounded-2xl border p-4 ${item.ready ? 'border-green-200 bg-green-50/70 dark:border-green-800/40 dark:bg-green-900/10' : 'border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]'}`}>
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-[11px] font-black text-gray-900 dark:text-white uppercase tracking-widest">{item.label}</p>
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${item.ready ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'}`}>
                                {item.ready ? 'Ready' : 'Blocked'}
                            </span>
                        </div>

                        {item.ready ? (
                            <p className="text-[10px] font-bold text-green-700 dark:text-green-300 uppercase tracking-wide">All publish requirements satisfied.</p>
                        ) : (
                            <ul className="space-y-1.5">
                                {item.blockers.map((blocker) => (
                                    <li key={blocker} className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                                        • {blocker}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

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
    <div className="max-w-3xl mx-auto zoom-in-95 duration-700 space-y-6 py-6">
        <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto bg-green-500/10 rounded-[40px] flex items-center justify-center mb-4 shadow-glow shadow-green-500/20 border border-green-500/20">
                <CHANNEL_ICONS.whatsapp className="w-10 h-10 text-green-500" />
            </div>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">WhatsApp Business Setup</h2>
            <p className="text-gray-500 dark:text-gray-400 font-medium">Connect your Meta Business account to receive and respond to WhatsApp messages automatically.</p>
        </div>

        <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-8 space-y-6">
            <h3 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Setup Steps
            </h3>
            <ol className="space-y-5">
                {[
                    { step: '1', title: 'Create a Meta App', desc: 'Go to developers.facebook.com → My Apps → Create App → choose “Business” type. Enable the WhatsApp product.' },
                    { step: '2', title: 'Get your credentials', desc: 'From the WhatsApp → API Setup page, copy your Phone Number ID and generate a permanent System User Token with whatsapp_business_messaging permission.' },
                    { step: '3', title: 'Enter credentials in Build tab', desc: 'Go to the Build tab → Brain panel → Social Handles → WhatsApp. Enable the toggle, paste your Phone Number ID, Access Token, and set a Webhook Verify Token. Click 🔒 Save.' },
                    { step: '4', title: 'Register the webhook', desc: 'After saving, copy your unique Webhook URL shown in the Build tab. In Meta Dev Console, go to WhatsApp → Configuration → Webhook and paste it. Subscribe to the messages field.' },
                    { step: '5', title: 'Go Live', desc: 'Click the "Go Live Now" button above to set your agent status to Live. Incoming WhatsApp messages will now be handled by AI automatically.' },
                ].map(item => (
                    <li key={item.step} className="flex gap-4">
                        <span className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center shadow-lg shadow-indigo-500/30">{item.step}</span>
                        <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{item.desc}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </div>

        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/30 rounded-[24px] p-6 flex gap-4">
            <span className="text-2xl">&#x26a0;</span>
            <div>
                <p className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-1">Test numbers first</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">Meta requires WhatsApp Business API accounts to go through a review. Use the test phone numbers provided in your Meta Dev Console while waiting for approval.</p>
            </div>
        </div>

        <a
            href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full bg-[#25D366] hover:bg-[#1ebd5e] text-white font-black py-4 rounded-[20px] text-xs uppercase tracking-[0.2em] shadow-lg active:scale-95 transition-all"
        >
            <CHANNEL_ICONS.whatsapp className="w-5 h-5" /> Open Meta WhatsApp Docs
        </a>
    </div>
);

const InstagramPublish: React.FC = () => (
    <div className="max-w-3xl mx-auto zoom-in-95 duration-700 space-y-6 py-6">
        <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-purple-500 to-pink-500 rounded-[40px] flex items-center justify-center mb-4 shadow-glow shadow-purple-500/20">
                <InstagramIcon className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">Instagram Direct Messages</h2>
            <p className="text-gray-500 dark:text-gray-400 font-medium">Auto-reply to Instagram DMs with your AI agent.</p>
        </div>

        <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-8 space-y-6">
            <h3 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Setup Steps
            </h3>
            <ol className="space-y-5">
                {[
                    { step: '1', title: 'Connect Instagram Business Account', desc: 'Go to developers.facebook.com and create a Meta App. Add the Instagram product and connect your Instagram Business account.' },
                    { step: '2', title: 'Configure Permissions', desc: 'Request instagram_manage_messages and pages_messaging permissions. Get approval from Meta for production use.' },
                    { step: '3', title: 'Add Credentials in Build Tab', desc: 'Navigate to Build tab → Brain panel → Social Handles → Instagram. Enable the toggle and paste your Page Access Token.' },
                    { step: '4', title: 'Subscribe to Webhooks', desc: 'Register your webhook URL (shown after saving) in Meta Dev Console. Subscribe to messages and messaging_postbacks fields.' },
                    { step: '5', title: 'Test & Deploy', desc: 'Send a test DM to your Instagram account. Toggle the agent to Live status to start handling all incoming DMs automatically.' },
                ].map(item => (
                    <li key={item.step} className="flex gap-4">
                        <span className="flex-shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-purple-600 to-pink-600 text-white text-xs font-black flex items-center justify-center shadow-lg">{item.step}</span>
                        <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{item.desc}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </div>

        <a
            href="https://developers.facebook.com/docs/messenger-platform/instagram/get-started"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-black py-4 rounded-[20px] text-xs uppercase tracking-[0.2em] shadow-lg active:scale-95 transition-all"
        >
            <InstagramIcon className="w-5 h-5" /> Open Instagram API Docs
        </a>
    </div>
);

const FacebookPublish: React.FC = () => (
    <div className="max-w-3xl mx-auto zoom-in-95 duration-700 space-y-6 py-6">
        <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto bg-blue-500/10 rounded-[40px] flex items-center justify-center mb-4 shadow-glow shadow-blue-500/20 border border-blue-500/20">
                <FacebookIcon className="w-10 h-10 text-blue-600" />
            </div>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">Facebook Messenger</h2>
            <p className="text-gray-500 dark:text-gray-400 font-medium">Respond to Facebook Page messages with AI automation.</p>
        </div>

        <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-8 space-y-6">
            <h3 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Setup Steps
            </h3>
            <ol className="space-y-5">
                {[
                    { step: '1', title: 'Create Meta App', desc: 'Visit developers.facebook.com → My Apps → Create App. Add the Messenger product to your app.' },
                    { step: '2', title: 'Connect Facebook Page', desc: 'In Messenger Settings, connect the Facebook Page you want to automate. Generate a Page Access Token with pages_messaging permission.' },
                    { step: '3', title: 'Configure in Build Tab', desc: 'Go to Build tab → Brain panel → Social Handles → Facebook. Enable the toggle and paste your Page Access Token and Page ID.' },
                    { step: '4', title: 'Setup Webhook', desc: 'Register your webhook URL (provided after saving) in Meta Dev Console. Subscribe to messages, messaging_postbacks, and messaging_optins events.' },
                    { step: '5', title: 'Activate', desc: 'Toggle your agent to Live status. All Facebook Page messages will now be handled by your AI agent automatically.' },
                ].map(item => (
                    <li key={item.step} className="flex gap-4">
                        <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center shadow-lg shadow-blue-500/30">{item.step}</span>
                        <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{item.desc}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </div>

        <a
            href="https://developers.facebook.com/docs/messenger-platform"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-[20px] text-xs uppercase tracking-[0.2em] shadow-lg active:scale-95 transition-all"
        >
            <FacebookIcon className="w-5 h-5" /> Open Messenger Platform Docs
        </a>
    </div>
);

const VoicePublish: React.FC = () => (
    <div className="max-w-3xl mx-auto zoom-in-95 duration-700 space-y-6 py-6">
        <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto bg-indigo-500/10 rounded-[40px] flex items-center justify-center mb-4 shadow-glow shadow-indigo-500/20 border border-indigo-500/20">
                <PhoneIcon className="w-10 h-10 text-indigo-600" />
            </div>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">Voice Agent</h2>
            <p className="text-gray-500 dark:text-gray-400 font-medium">Deploy your AI as a voice assistant for phone calls.</p>
        </div>

        <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-8 space-y-6">
            <h3 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> Setup Steps
            </h3>
            <ol className="space-y-5">
                {[
                    { step: '1', title: 'Configure Voice Settings', desc: 'Go to Build tab → Configure voice model, speech rate, pitch, and conversation flow settings for phone interactions.' },
                    { step: '2', title: 'Get Phone Number', desc: 'Purchase a phone number from Twilio or your preferred telephony provider. Note your Account SID and Auth Token.' },
                    { step: '3', title: 'Add Telephony Credentials', desc: 'In Build tab → Integrations, add your telephony provider credentials (Twilio SID, Auth Token, Phone Number).' },
                    { step: '4', title: 'Configure Webhook', desc: 'In your Twilio console, set the Voice Webhook URL to your agent endpoint (provided after credential setup).' },
                    { step: '5', title: 'Test & Deploy', desc: 'Call your number to test the voice experience. Toggle agent to Live status to handle all incoming calls automatically.' },
                ].map(item => (
                    <li key={item.step} className="flex gap-4">
                        <span className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center shadow-lg shadow-indigo-500/30">{item.step}</span>
                        <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{item.desc}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </div>

        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30 rounded-[24px] p-6 flex gap-4">
            <span className="text-2xl">💡</span>
            <div>
                <p className="text-sm font-bold text-blue-800 dark:text-blue-300 mb-1">Voice-optimized prompts</p>
                <p className="text-xs text-blue-700 dark:text-blue-400 leading-relaxed">Adjust your system prompt for natural conversation flow. Keep responses concise and conversational for the best phone experience.</p>
            </div>
        </div>

        <a
            href="https://www.twilio.com/docs/voice"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-[20px] text-xs uppercase tracking-[0.2em] shadow-lg active:scale-95 transition-all"
        >
            <PhoneIcon className="w-5 h-5" /> Open Twilio Voice Docs
        </a>
    </div>
);

const PublishPanel: React.FC<PublishPanelProps> = ({ agent, selectedChannel, showToast }) => {
    const [currentStatus, setCurrentStatus] = useState<'Live' | 'Draft' | 'Training'>(agent.status);
    const [activeTab, setActiveTab] = useState<AgentChannel>(selectedChannel || 'web');
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    useEffect(() => { setCurrentStatus(agent.status); }, [agent.status]);
    useEffect(() => { setActiveTab(selectedChannel || 'web'); }, [selectedChannel]);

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

                {/* Channel Tabs */}
                <div className="mb-8 bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-2 shadow-xl">
                    <div className="flex gap-2 overflow-x-auto custom-scrollbar">
                        {CHANNEL_TABS.map(tab => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-6 py-3 rounded-[24px] font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap ${
                                        isActive 
                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' 
                                            : 'text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
                                    }`}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <SocialReadinessChecks agent={agent} />

                {/* Channel Content */}
                {activeTab === 'web' && <WebPublish agent={agent} showToast={showToast} />}
                {activeTab === 'whatsapp' && <WhatsAppPublish />}
                {activeTab === 'instagram' && <InstagramPublish />}
                {activeTab === 'facebook' && <FacebookPublish />}
                {activeTab === 'voice' && <VoicePublish />}
            </div>
        </div>
    );
};

export default PublishPanel;
