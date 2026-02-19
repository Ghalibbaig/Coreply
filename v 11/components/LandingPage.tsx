
import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { MonitorIcon } from './icons/MonitorIcon';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { FacebookIcon } from './icons/FacebookIcon';
import { InstagramIcon } from './icons/InstagramIcon';
import { VoiceIcon } from './icons/VoiceIcon';
import { TikTokIcon } from './icons/TikTokIcon';

interface LandingPageProps {
    onNavigateToAuth: () => void;
    onLoginAs: (user: User) => void;
}

const FEATURES = [
  { icon: '🤖', title: 'Multi-LLM BYOK', desc: 'Connect OpenAI, Gemini, Claude, Groq, Mistral — use your own keys.', color: 'from-violet-500/20 to-purple-500/20' },
  { icon: '💬', title: 'Omnichannel Inbox', desc: 'WhatsApp, Instagram, Facebook, SMS, Web — unified in one place.', color: 'from-blue-500/20 to-cyan-500/20' },
  { icon: '🎙️', title: 'Voice AI Agents', desc: 'Real-time voice conversations powered by Gemini Live Audio.', color: 'from-pink-500/20 to-rose-500/20' },
  { icon: '📊', title: 'CRM & Pipeline', desc: 'Built-in contacts, deals pipeline, and calendar management.', color: 'from-emerald-500/20 to-green-500/20' },
  { icon: '⚡', title: 'Automation Flows', desc: 'Trigger-based automations with conditional branching logic.', color: 'from-amber-500/20 to-orange-500/20' },
  { icon: '🔐', title: 'Enterprise Security', desc: 'AES-256 encrypted API keys, RLS policies, and team roles.', color: 'from-red-500/20 to-pink-500/20' },
];

const STATS = [
  { value: '6+', label: 'LLM Providers' },
  { value: '5+', label: 'Channels' },
  { value: '99.9%', label: 'Uptime' },
  { value: '<200ms', label: 'Response' },
];

const TESTIMONIALS = [
  { name: 'Sarah Chen', role: 'Head of Customer Success', company: 'TechFlow', text: 'CoReply cut our response time by 80%. The multi-channel inbox is a game changer.' },
  { name: 'Marcus Williams', role: 'Founder & CEO', company: 'GrowthLab', text: 'We replaced 3 tools with CoReply. The BYOK model means we control our AI costs.' },
  { name: 'Aisha Patel', role: 'Operations Manager', company: 'ScaleUp', text: 'The voice AI agent handles 60% of our calls now. Our team focuses on complex issues.' },
];

const CHANNELS = [
    {
        id: 'web',
        name: 'Website',
        color: 'from-indigo-500/30 to-cyan-500/30',
        text: 'Instant website support with branded widget + guided greetings.',
        sample: 'Hey! I can help you choose the right plan in less than 2 minutes.',
        Icon: MonitorIcon,
    },
    {
        id: 'whatsapp',
        name: 'WhatsApp',
        color: 'from-green-500/30 to-emerald-500/30',
        text: 'Run WhatsApp conversations with real-time automation + handoff.',
        sample: 'Hi 👋 Your order is confirmed. Want delivery updates here?',
        Icon: WhatsAppIcon,
    },
    {
        id: 'facebook',
        name: 'Messenger',
        color: 'from-blue-500/30 to-indigo-500/30',
        text: 'Connect Pages, reply faster, and manage support in one inbox.',
        sample: 'Thanks for reaching out. I can check pricing and availability for you.',
        Icon: FacebookIcon,
    },
    {
        id: 'instagram',
        name: 'Instagram',
        color: 'from-pink-500/30 to-orange-500/30',
        text: 'Convert DMs into leads with auto replies and quick actions.',
        sample: 'Love this product? I can share size guide + checkout link now.',
        Icon: InstagramIcon,
    },
    {
        id: 'voice',
        name: 'Voice Agent',
        color: 'from-fuchsia-500/30 to-violet-500/30',
        text: 'AI voice calls with human-like replies and escalation support.',
        sample: 'Hello, this is your assistant. How can I help you today?',
        Icon: VoiceIcon,
    },
    {
        id: 'tiktok',
        name: 'TikTok',
        color: 'from-slate-500/30 to-zinc-500/30',
        text: 'Handle social responses from creator campaigns and inquiries.',
        sample: 'Got your message! I can send collab pricing and timeline details.',
        Icon: TikTokIcon,
    },
];

const TEMPLATE_CARDS = [
    { title: 'Customer Support Agent', desc: 'Resolve FAQs, ticket triage, and status updates across channels.' },
    { title: 'Appointment Booking Agent', desc: 'Capture details, schedule meetings, and sync to calendar instantly.' },
    { title: 'Lead Qualification Agent', desc: 'Collect requirements, score intent, and route high-intent leads.' },
    { title: 'E-commerce Assistant', desc: 'Handle product queries, shipping info, and order support 24/7.' },
];

const LandingPage: React.FC<LandingPageProps> = ({ onNavigateToAuth }) => {
    const [activeTestimonial, setActiveTestimonial] = useState(0);
    const [activeChannel, setActiveChannel] = useState(CHANNELS[0].id);

    const selectedChannel = CHANNELS.find(channel => channel.id === activeChannel) || CHANNELS[0];

    useEffect(() => {
        const interval = setInterval(() => {
            setActiveTestimonial(prev => (prev + 1) % TESTIMONIALS.length);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="w-full h-full overflow-y-auto bg-[#020617] text-white relative">
            {/* Background Effects */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/15 via-transparent to-transparent"></div>
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjAzIiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-40"></div>
                <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-transparent blur-[150px] rounded-full animate-pulse"></div>
                <div className="absolute bottom-[-10%] right-[-5%] w-[600px] h-[600px] bg-gradient-to-tl from-blue-600/15 via-cyan-500/8 to-transparent blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '1s' }}></div>
            </div>

            {/* Navigation */}
            <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-5 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 rounded-xl flex items-center justify-center shadow-lg transform rotate-[-8deg]">
                        <span className="font-extrabold text-xl text-white">C</span>
                    </div>
                    <span className="font-bold text-lg text-white hidden sm:inline">CoReply</span>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={onNavigateToAuth} className="text-sm font-semibold text-gray-300 hover:text-white transition-colors px-4 py-2">
                        Sign In
                    </button>
                    <button onClick={onNavigateToAuth} className="text-sm font-bold bg-white text-gray-900 px-5 py-2.5 rounded-xl hover:bg-gray-100 transition-all shadow-lg active:scale-95">
                        Get Started
                    </button>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="relative z-10 flex flex-col items-center text-center pt-16 sm:pt-24 pb-12 sm:pb-20 px-6">
                <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-1.5 mb-8">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                    <span className="text-xs font-semibold text-gray-300">New: Multi-LLM Voice Agents</span>
                </div>
                
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.1] max-w-5xl mb-6">
                    Build AI Assistants
                    <br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 animate-gradient">
                        That Feel Human
                    </span>
                </h1>
                
                <p className="text-base sm:text-lg text-gray-400 max-w-2xl mb-10 leading-relaxed">
                    The all-in-one platform for building, deploying, and managing AI voice &amp; chat agents 
                    across WhatsApp, Instagram, Facebook, and more — with your own LLM keys.
                </p>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-md mb-16">
                    <button 
                        onClick={onNavigateToAuth}
                        className="group relative w-full sm:w-auto bg-white text-gray-900 font-bold px-8 py-4 rounded-2xl overflow-hidden transition-all transform hover:scale-[1.02] shadow-[0_20px_60px_rgba(255,255,255,0.15)] hover:shadow-[0_25px_80px_rgba(255,255,255,0.25)] flex items-center justify-center gap-2"
                    >
                        <span className="relative z-10">Start Building Free</span>
                        <span aria-hidden="true" className="relative z-10 transition-transform group-hover:translate-x-1">&rarr;</span>
                        <div className="absolute inset-0 bg-gradient-to-r from-indigo-50 to-purple-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </button>
                    <button 
                        onClick={onNavigateToAuth}
                        className="w-full sm:w-auto bg-white/[0.06] hover:bg-white/[0.1] text-white font-semibold px-8 py-4 rounded-2xl transition-all backdrop-blur-xl border border-white/[0.1] hover:border-white/20"
                    >
                        Watch Demo
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-10 w-full max-w-3xl border-t border-white/5 pt-10">
                    {STATS.map((stat, i) => (
                        <div key={i} className="text-center">
                            <div className="text-2xl sm:text-3xl font-extrabold text-white mb-1">{stat.value}</div>
                            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{stat.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Features Grid */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-7xl mx-auto">
                <div className="text-center mb-12 sm:mb-16">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Everything you need to scale AI support</h2>
                    <p className="text-gray-400 max-w-xl mx-auto">One platform. Every channel. Complete control.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                    {FEATURES.map((feature, i) => (
                        <div 
                            key={i} 
                            className="group bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-indigo-500/30 rounded-3xl p-7 sm:p-8 transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_20px_60px_rgba(99,102,241,0.1)]"
                        >
                            <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mb-5 text-2xl group-hover:scale-110 transition-transform`}>
                                {feature.icon}
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">{feature.title}</h3>
                            <p className="text-sm text-gray-400 leading-relaxed">{feature.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Channel Showcase */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-7xl mx-auto">
                <div className="text-center mb-12 sm:mb-16">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">One agent, every major channel</h2>
                    <p className="text-gray-400 max-w-2xl mx-auto">Tap a channel capsule to preview how your chatbot experience adapts per platform.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-8 items-start">
                    <div className="bg-white/[0.03] border border-white/[0.08] rounded-3xl p-4 space-y-3 backdrop-blur-xl">
                        {CHANNELS.map(({ id, name, Icon, color }) => {
                            const isActive = activeChannel === id;
                            return (
                                <button
                                    key={id}
                                    onClick={() => setActiveChannel(id)}
                                    className={`w-full flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                                        isActive
                                            ? `bg-gradient-to-r ${color} border-white/20 shadow-[0_12px_40px_rgba(99,102,241,0.25)]`
                                            : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05]'
                                    }`}
                                >
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-300'}`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <span className={`text-xs font-black uppercase tracking-wider ${isActive ? 'text-white' : 'text-gray-300'}`}>{name}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="bg-white/[0.03] border border-white/[0.08] rounded-3xl p-6 sm:p-8">
                        <div className="flex items-center gap-3 mb-4">
                            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-r ${selectedChannel.color} flex items-center justify-center text-white`}>
                                <selectedChannel.Icon className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-xl font-extrabold text-white">{selectedChannel.name} Preview</h3>
                                <p className="text-sm text-gray-400">{selectedChannel.text}</p>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#0b1224] p-5 sm:p-6 shadow-inner">
                            <div className="flex items-start gap-3 mb-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-[10px] font-black">AI</div>
                                <div className="bg-white/[0.06] rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-gray-200 max-w-[520px]">
                                    {selectedChannel.sample}
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <div className="bg-indigo-600 rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white max-w-[480px]">
                                    Perfect — please continue.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* How it Works */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-5xl mx-auto">
                <div className="text-center mb-12 sm:mb-16">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Go live in 3 steps</h2>
                    <p className="text-gray-400 max-w-xl mx-auto">From zero to deployed AI agent in under 10 minutes.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {[
                        { step: '01', title: 'Create Your Agent', desc: 'Choose a template or start from scratch. Configure personality, knowledge base, and tone.' },
                        { step: '02', title: 'Connect Channels', desc: 'Add WhatsApp, Instagram, Facebook, or embed on your website with one click.' },
                        { step: '03', title: 'Deploy & Monitor', desc: 'Go live instantly. Monitor conversations, train from feedback, and optimize.' },
                    ].map((item, i) => (
                        <div key={i} className="relative text-center group">
                            <div className="text-6xl font-black text-white/[0.03] group-hover:text-indigo-500/10 transition-colors mb-4">{item.step}</div>
                            <h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
                            <p className="text-sm text-gray-400 leading-relaxed">{item.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Templates */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-7xl mx-auto">
                <div className="text-center mb-12">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Start from proven templates</h2>
                    <p className="text-gray-400 max-w-xl mx-auto">Launch faster with prebuilt agent blueprints and customize in minutes.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                    {TEMPLATE_CARDS.map((template) => (
                        <div key={template.title} className="bg-white/[0.03] border border-white/[0.08] rounded-3xl p-6 hover:border-indigo-400/30 transition-all">
                            <h3 className="text-white font-bold text-lg mb-2">{template.title}</h3>
                            <p className="text-sm text-gray-400">{template.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Testimonials */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-4xl mx-auto">
                <div className="text-center mb-12">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Trusted by teams worldwide</h2>
                </div>
                <div className="relative bg-white/[0.03] border border-white/[0.06] rounded-3xl p-8 sm:p-12 min-h-[200px]">
                    {TESTIMONIALS.map((t, i) => (
                        <div key={i} className={`transition-all duration-500 ${i === activeTestimonial ? 'opacity-100' : 'opacity-0 absolute inset-0 p-8 sm:p-12 pointer-events-none'}`}>
                            <p className="text-lg sm:text-xl text-gray-300 mb-8 leading-relaxed italic">"{t.text}"</p>
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                                    {t.name.charAt(0)}
                                </div>
                                <div>
                                    <div className="font-bold text-white">{t.name}</div>
                                    <div className="text-sm text-gray-400">{t.role}, {t.company}</div>
                                </div>
                            </div>
                        </div>
                    ))}
                    <div className="flex gap-2 mt-8 justify-center">
                        {TESTIMONIALS.map((_, i) => (
                            <button 
                                key={i} 
                                onClick={() => setActiveTestimonial(i)}
                                className={`w-2.5 h-2.5 rounded-full transition-all ${i === activeTestimonial ? 'bg-indigo-500 w-8' : 'bg-white/20 hover:bg-white/40'}`}
                                aria-label={`Show testimonial ${i + 1}`}
                            />
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="relative z-10 px-6 sm:px-10 py-16 sm:py-24 max-w-4xl mx-auto text-center">
                <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-[40px] p-10 sm:p-16 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent pointer-events-none"></div>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4 relative z-10">Ready to build your AI team?</h2>
                    <p className="text-gray-400 mb-8 relative z-10">Start free. No credit card required. Deploy in minutes.</p>
                    <button 
                        onClick={onNavigateToAuth}
                        className="relative z-10 bg-white text-gray-900 font-bold px-10 py-4 rounded-2xl hover:bg-gray-100 transition-all shadow-[0_20px_60px_rgba(255,255,255,0.15)] active:scale-95 text-lg"
                    >
                        Get Started Free &rarr;
                    </button>
                </div>
            </section>

            {/* Footer */}
            <footer className="relative z-10 border-t border-white/5 px-6 sm:px-10 py-8">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                            <span className="font-bold text-sm text-white">C</span>
                        </div>
                        <span className="font-semibold text-sm text-gray-400">CoReply AI Studio</span>
                    </div>
                    <div className="flex items-center gap-6 text-sm text-gray-500">
                        <a href="#" className="hover:text-white transition-colors">Privacy</a>
                        <a href="#" className="hover:text-white transition-colors">Terms</a>
                        <a href="#" className="hover:text-white transition-colors">Docs</a>
                        <a href="#" className="hover:text-white transition-colors">Support</a>
                    </div>
                    <p className="text-xs text-gray-600">&copy; {new Date().getFullYear()} CoReply. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
