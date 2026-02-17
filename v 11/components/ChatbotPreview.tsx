
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';
import { TranscriptEntry } from '../types';
import { useLiveChat } from '../hooks/useLiveChat';
import { MessageSquareIcon } from './icons/MessageSquareIcon.tsx';
import { useConfig } from '../context/ConfigContext';
import { MinimizeIcon } from './icons/MinimizeIcon.tsx';
import { SendIcon } from './icons/SendIcon.tsx';
import { supabase } from '../lib/supabase';
import { TypingIndicator } from './TypingIndicator';
import { VoiceIcon } from './icons/VoiceIcon.tsx';
import { MicIcon } from './icons/MicIcon.tsx';
import { PhoneOffIcon } from './icons/PhoneOffIcon.tsx';
import { CloseIcon } from './icons/CloseIcon.tsx';
import { MenuVerticalIcon } from './icons/MenuVerticalIcon.tsx';
import { UserIcon } from './icons/UserIcon.tsx';
import { TrashIcon } from './icons/TrashIcon.tsx';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon.tsx';
import { LinkIcon } from './icons/LinkIcon.tsx';
import { GlobeIcon } from './icons/GlobeIcon.tsx';
import { MicOffIcon } from './icons/MicOffIcon.tsx';
import { PaperclipIcon } from './icons/PaperclipIcon.tsx';
import { VoiceBarIcon } from './icons/VoiceBarIcon.tsx';
import { CCIcon } from './icons/CCIcon.tsx';
import { ClockIcon } from './icons/ClockIcon.tsx';
import { AlertTriangleIcon } from './icons/AlertTriangleIcon';
import { CalendarIcon } from './icons/CalendarIcon';
import { PlusIcon } from './icons/PlusIcon.tsx';
import { MaximizeIcon } from './icons/MaximizeIcon.tsx';
import GreetingPreview from './GreetingPreview';

const safeUUID = () => {
    try {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    } catch (e) {}
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const bookingTool: FunctionDeclaration = {
    name: 'book_appointment',
    description: 'Call this ONLY after confirm user name, phone, address, date and time.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            title: { type: Type.STRING, description: 'Purpose of meeting' },
            customer_name: { type: Type.STRING, description: 'Full name of the user' },
            phone: { type: Type.STRING, description: 'Active phone number of the user' },
            date: { type: Type.STRING, description: 'Format YYYY-MM-DD' },
            time: { type: Type.STRING, description: 'Format HH:MM' },
            location: { type: Type.STRING, description: 'Full physical address or meeting link' }
        },
        required: ['title', 'customer_name', 'phone', 'date', 'time', 'location']
    }
};

const ChatbotPreview: React.FC<any> = ({ viewMode = 'mobile', agentId, workspaceId, onMinimize, isMinimized, mode = 'builder', onBookingClick, onGreetingVisibilityChange }) => {
    const { config } = useConfig();
    const [messages, setMessages] = useState<TranscriptEntry[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [activeTab, setActiveTab] = useState<'chat' | 'voice' | 'history'>('chat');
    const [isTyping, setIsTyping] = useState(false);
    const [isCCEnabled, setIsCCEnabled] = useState(false);
    const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
    
    const [isFormSubmitted, setIsFormSubmitted] = useState(false);
    const [guestName, setGuestName] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

    const [historyList, setHistoryList] = useState<any[]>([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const activeConvIdRef = useRef<string | null>(null);
    const guestEmailRef = useRef<string>('');

    useEffect(() => {
        const savedEmail = localStorage.getItem('coreply_last_email');
        const savedName = localStorage.getItem('coreply_last_name');
        if (savedEmail && savedName) {
            setGuestEmail(savedEmail);
            guestEmailRef.current = savedEmail;
            setGuestName(savedName);
            handleStartConversation(savedEmail, savedName);
        }
    }, [agentId]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsHeaderMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchHistory = async () => {
        if (!guestEmail) return;
        setIsLoadingHistory(true);
        try {
            const { data } = await supabase
                .from('inbox_conversations')
                .select('*, calendar_events(*)')
                .eq('email', guestEmail.toLowerCase())
                .eq('agent_id', agentId)
                .order('updated_at', { ascending: false });
            if (data) setHistoryList(data);
        } catch (e) {} finally { setIsLoadingHistory(false); }
    };

    useEffect(() => {
        if (activeTab === 'history' && guestEmail) fetchHistory();
    }, [activeTab, guestEmail]);

    const systemPromptWithName = useMemo(() => {
        if (!guestName) return config.systemPrompt;
        return `${config.systemPrompt}\n\nUSER IDENTITY: Talking to "${guestName}". Mention their name naturally.`;
    }, [config.systemPrompt, guestName]);

    const handleSaveMessage = async (role: 'user' | 'assistant', text: string) => {
        const msgId = safeUUID();
        const newMessage = { id: msgId, role, text, timestamp: Date.now() };
        
        // Optimistic UI
        setMessages(prev => [...prev, newMessage]);
        
        const currentConvId = activeConvIdRef.current;
        if (currentConvId) {
            try {
                await supabase.from('inbox_messages').insert({ 
                    conversation_id: currentConvId, 
                    role: role === 'user' ? 'user' : 'agent', 
                    content: text 
                });
                await supabase.from('inbox_conversations').update({ 
                    last_message_preview: text, 
                    updated_at: new Date().toISOString(),
                    unread: role === 'user'
                }).eq('id', currentConvId);
            } catch (e) {
                console.error("Persist Error:", e);
            }
        }
        return newMessage;
    };

    const handleToolCall = async (toolCalls: any[]) => {
        const responses = [];
        for (const call of toolCalls) {
            if (call.name === 'book_appointment') {
                const { title, date, time, location, phone, customer_name } = call.args;
                const currentConvId = activeConvIdRef.current;
                const currentEmail = guestEmailRef.current;

                try {
                    // 1. Calendar Write
                    await supabase.from('calendar_events').insert({ 
                        workspace_id: workspaceId || 'preview-ws', 
                        agent_id: agentId, 
                        conversation_id: currentConvId, 
                        title, 
                        event_date: date, 
                        event_time: time, 
                        location: location, 
                        customer_name: customer_name || guestName || 'Guest', 
                        appointment_id: `APT-${Math.floor(1000 + Math.random() * 9000)}`, 
                        color: 'bg-indigo-100 text-indigo-700' 
                    });

                    // 2. Sidebar Metadata Sync (FIXES "UNKNOWN")
                    if (currentConvId) {
                        await supabase.from('inbox_conversations').update({
                            phone: phone,
                            location: location,
                            contact_name: customer_name || guestName
                        }).eq('id', currentConvId);
                    }

                    // 3. CRM Atomic Sync
                    const contactEmail = currentEmail?.toLowerCase() || `${phone.replace(/\D/g, '') || Date.now()}@phone.lead`;
                    await supabase.from('contacts').upsert({
                        workspace_id: workspaceId || 'preview-ws',
                        name: customer_name || guestName,
                        email: contactEmail,
                        phone: phone,
                        location: location,
                        status: 'Qualified',
                        last_contacted: new Date().toISOString(),
                        tags: ['AI Booked']
                    }, { onConflict: 'email' });

                    responses.push({ id: call.id, name: call.name, response: { result: 'SUCCESS: Record saved.' } });
                } catch (e) { 
                    console.error("Tool Execution Error:", e);
                    responses.push({ id: call.id, name: call.name, response: { result: 'ERROR: Storage failed.' } }); 
                }
            }
        }
        return responses;
    };

    const { connectionState, startChat, stopChat, isAssistantSpeaking, isMuted, toggleMute, callDuration, transcript } = useLiveChat(
        { ...config, systemPrompt: systemPromptWithName }, handleSaveMessage, messages, [bookingTool], handleToolCall
    );

    useEffect(() => { if (messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: 'smooth' }); }, [messages, transcript, isTyping]);

    const handleStartConversation = async (emailOverride?: string, nameOverride?: string) => {
        const email = (emailOverride || guestEmail).toLowerCase();
        const name = nameOverride || guestName;
        if (!email || !name) return;
        setIsTyping(true);
        try {
            localStorage.setItem('coreply_last_email', email);
            localStorage.setItem('coreply_last_name', name);
            guestEmailRef.current = email;
            
            await supabase.from('contacts').upsert({
                workspace_id: workspaceId || 'preview-ws',
                name: name, email: email, status: 'New', last_contacted: new Date().toISOString(), tags: ['Web Lead']
            }, { onConflict: 'email' });

            const { data: existingConv } = await supabase.from('inbox_conversations').select('*').eq('agent_id', agentId).eq('email', email).order('updated_at', { ascending: false }).limit(1).maybeSingle();
            
            if (existingConv) {
                setActiveConversationId(existingConv.id);
                activeConvIdRef.current = existingConv.id;
                const { data: oldMsgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', existingConv.id).order('created_at', { ascending: true }).limit(20);
                if (oldMsgs) setMessages(oldMsgs.map(m => ({ id: m.id, role: m.role === 'user' ? 'user' : 'assistant', text: m.content, timestamp: new Date(m.created_at).getTime() })));
                setIsFormSubmitted(true);
            } else {
                const { data } = await supabase.from('inbox_conversations').insert({ 
                    workspace_id: workspaceId || 'preview-ws', agent_id: agentId, contact_name: name, email: email, channel: 'web', status: 'New', unread: true
                }).select().single();
                if (data) {
                    setActiveConversationId(data.id);
                    activeConvIdRef.current = data.id;
                }
                setIsFormSubmitted(true);
            }
        } catch (e) {} finally { setIsTyping(false); }
    };

    const handleSendText = async (textOverride?: string) => {
        const userTxt = (textOverride || inputValue).trim();
        if (!userTxt || isTyping) return;
        if (!textOverride) setInputValue('');
        
        setIsTyping(true);
        
        // 1. SANITIZE HISTORY (Fixes 'Failed to fetch')
        const aiHistory = messages.map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }]
        }));

        await handleSaveMessage('user', userTxt);
        
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const contents: any[] = [
                ...aiHistory,
                { role: 'user', parts: [{ text: userTxt }] }
            ];

            // 2. TURN 1: Check for Tool Call
            let response = await ai.models.generateContent({ 
                model: config.llmModel || 'gemini-3-flash-preview', 
                contents: contents,
                config: { 
                    systemInstruction: systemPromptWithName, 
                    tools: [{ functionDeclarations: [bookingTool] }] 
                } 
            });

            // 3. RECURSIVE HANDSHAKE (Fixes Consecutive Bookings)
            if (response.functionCalls && response.functionCalls.length > 0) {
                const toolResults = await handleToolCall(response.functionCalls);
                
                contents.push({ role: 'model', parts: response.functionCalls.map(fc => ({ functionCall: fc })) });
                contents.push({ role: 'user', parts: toolResults.map(tr => ({ functionResponse: tr })) });

                const finalResponse = await ai.models.generateContent({
                    model: config.llmModel || 'gemini-3-flash-preview',
                    contents: contents,
                    config: { systemInstruction: systemPromptWithName }
                });
                
                await handleSaveMessage('assistant', finalResponse.text || "Confirmed. Your second booking is saved.");
            } else {
                await handleSaveMessage('assistant', response.text || "I didn't quite catch that. Can you repeat?");
            }
        } catch (e) {
            console.error("AI Workflow Error:", e);
            await handleSaveMessage('assistant', "System Error: Failed to reach AI. Please retry.");
        } finally {
            setIsTyping(false);
        }
    };

    const handleNewChat = () => {
        stopChat();
        setMessages([]);
        setActiveConversationId(null);
        activeConvIdRef.current = null;
        setIsFormSubmitted(false);
        setIsHeaderMenuOpen(false);
        setActiveTab('chat');
        localStorage.removeItem('coreply_last_email');
        localStorage.removeItem('coreply_last_name');
        setGuestEmail('');
        setGuestName('');
        guestEmailRef.current = '';
    };

    const getContainerStyles = () => {
        if (mode === 'widget') return { width: '100%', height: '100%', borderRadius: '20px' };
        if (viewMode === 'desktop') return { width: '100%', height: '100%', borderRadius: '0' };
        const widths = { 'Minimal': 330, 'Compact': 375, 'Full': 420 };
        const heights = { 'Minimal': 560, 'Compact': 640, 'Full': 740 };
        const scale = config.mobileSize === 'Small' ? 0.9 : config.mobileSize === 'Large' ? 1.1 : 1;
        // Mobile-responsive: Use max-width on small screens
        return { 
            width: `min(${(widths[config.layout] || 375) * scale}px, 100%)`, 
            maxWidth: '100vw',
            height: `${(heights[config.layout] || 640) * scale}px`, 
            borderRadius: '32px' 
        };
    };

    if (isMinimized) {
        if (connectionState === 'active') {
            return (
                <div className="relative w-full h-full pointer-events-none">
                    <div style={{ position: 'absolute', bottom: '24px', [config.launcherPosition === 'Left' ? 'left' : 'right']: '24px' }} className="pointer-events-auto">
                        <div className="bg-[#6366F1] flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-3 rounded-full shadow-2xl animate-in slide-in-from-bottom-4 duration-500 border border-white/20">
                            <div className="relative shrink-0">
                                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white/50">
                                    <img src={config.avatarUrl} className="w-full h-full object-cover" alt="Avatar" />
                                </div>
                                <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-[#6366F1]"></div>
                            </div>
                            <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-white font-black text-sm uppercase tracking-tight leading-none truncate max-w-[100px]">{config.assistantName}</h4>
                                    <span className="bg-white/20 px-1.5 py-0.5 rounded text-[7px] font-bold text-white uppercase tracking-tighter">AI</span>
                                </div>
                                <p className="text-[9px] text-white/70 font-bold uppercase tracking-widest mt-1 truncate">{config.role || 'Support Agent'}</p>
                            </div>
                            <div className="mx-2">
                                <span className="text-yellow-400 font-mono font-black text-sm tracking-widest">{formatDuration(callDuration)}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <button onClick={() => onMinimize(false)} className="p-2.5 sm:p-2 text-white/90 hover:text-white transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"><MaximizeIcon className="w-5 h-5" /></button>
                                <button onClick={stopChat} className="p-2.5 sm:p-2 text-white/90 hover:text-white transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"><CloseIcon className="w-5 h-5" /></button>
                            </div>
                        </div>
                    </div>
                </div>
            );
        }
        return (
            <div className="relative w-full h-full pointer-events-none">
                <div style={{ position: 'absolute', bottom: '16px', [config.launcherPosition === 'Left' ? 'left' : 'right']: '16px' }} className="pointer-events-auto group">
                    <GreetingPreview
                        onOpen={() => onMinimize(false)}
                        onGreetingButtonClick={(text) => { onMinimize(false); setTimeout(() => handleSendText(text), 500); }}
                        onGreetingVisibilityChange={onGreetingVisibilityChange}
                    />
                </div>
            </div>
        );
    }

    return (
        <div style={getContainerStyles()} className="relative flex flex-col bg-white dark:bg-[#0B0C10] shadow-2xl overflow-hidden border border-gray-200 dark:border-white/10 transition-all">
            <div className="pt-3 pb-2 px-4 flex items-end gap-3 shrink-0 z-20 relative transition-all duration-300" style={{ backgroundColor: config.headerColor }}>
                <div className={`relative z-10 transition-all duration-500 ${isCCEnabled && connectionState === 'active' ? 'scale-75 origin-top-left -mb-4' : '-mb-2.5 -ml-1'}`}>
                    <img src={config.avatarUrl} className="h-20 w-auto max-w-[100px] object-contain object-bottom drop-shadow-md" alt="Avatar" />
                </div>
                <div className="relative z-10 flex-1 min-w-0 pb-1.5 text-left">
                    <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="text-base font-black text-white uppercase tracking-tight leading-none">{config.assistantName}</h3>
                        <span className="bg-white/20 px-1.5 py-0.5 rounded-[4px] text-[7px] font-bold text-white uppercase">AI</span>
                    </div>
                    <p className="text-[10px] text-white/90 font-medium tracking-wide truncate">{config.role || 'Support Agent'}</p>
                </div>
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <div className="relative" ref={menuRef}>
                        <button onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)} className={`min-w-[44px] min-h-[44px] w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:scale-105 transition-all ${isHeaderMenuOpen ? 'ring-2 ring-indigo-500' : ''}`}><MenuVerticalIcon className="w-4 h-4" /></button>
                        {isHeaderMenuOpen && (
                            <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 py-1 overflow-hidden animate-in fade-in zoom-in-95 origin-top-right">
                                <button onClick={handleNewChat} className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 flex items-center gap-2 transition-colors"><PlusIcon className="w-4 h-4" /> New Chat</button>
                            </div>
                        )}
                    </div>
                    <button onClick={() => onMinimize(true)} className="min-w-[44px] min-h-[44px] w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:scale-105 transition-all"><CloseIcon className="w-4 h-4" /></button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative flex flex-col bg-gray-50 dark:bg-[#0B0C10]">
                {config.enablePreChat && !isFormSubmitted ? (
                    <div className="flex-1 p-8 flex flex-col animate-in fade-in duration-500 text-left">
                        <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase mb-2 tracking-tight">{config.preChatTitle || 'Welcome'}</h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">{config.preChatDisclaimer || 'Fill details to start.'}</p>
                        <div className="space-y-4">
                            {config.requireName && (
                                <div>
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Full Name</label>
                                    <input value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="John Doe" />
                                </div>
                            )}
                            {config.requireEmail && (
                                <div>
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Email Address</label>
                                    <input type="email" value={guestEmail} onChange={e => setGuestEmail(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="john@example.com" />
                                </div>
                            )}
                        </div>
                        <button disabled={(config.requireName && !guestName) || (config.requireEmail && !guestEmail) || isTyping} onClick={() => handleStartConversation()} className="mt-auto w-full bg-indigo-600 text-white font-black py-4 rounded-2xl uppercase text-[10px] tracking-[0.2em] shadow-xl active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2" style={{ backgroundColor: config.headerColor }}>{isTyping && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}Start Conversation</button>
                    </div>
                ) : (
                    activeTab === 'chat' ? (
                        <>
                            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin text-left">
                                {messages.length === 0 && config.welcomeMessage && (
                                    <div className="flex flex-col gap-3 animate-in fade-in">
                                        <div className="flex items-start gap-2">
                                            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>
                                            <div className="bg-white dark:bg-[#1A1D23] px-4 py-2.5 text-[13px] rounded-2xl shadow-sm border border-gray-100 dark:border-white/5 font-medium">{config.welcomeMessage}</div>
                                        </div>
                                        {config.showButtons && config.greetingButtons && config.greetingButtons.length > 0 && (
                                            <div className="ml-10 flex flex-wrap gap-2 animate-in slide-in-from-left-2 duration-700">
                                                {config.greetingButtons.map(btn => (
                                                    <button key={btn.id} onClick={() => handleSendText(btn.text)} className="px-4 py-2 rounded-xl bg-white dark:bg-[#1A1D23] border border-gray-100 dark:border-white/5 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 shadow-sm hover:scale-105 active:scale-95 transition-all">{btn.text}</button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                                {messages.map(m => (
                                    <div key={m.id} className={`flex items-end gap-2 mb-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        {m.role === 'assistant' && <div className="w-6 h-6 rounded-full overflow-hidden shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>}
                                        <div className={`px-4 py-2 text-sm rounded-2xl ${m.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white dark:bg-[#1A1D23] dark:text-white border border-gray-100 dark:border-white/5 rounded-bl-none'}`}>{m.text}</div>
                                    </div>
                                ))}
                                {isTyping && <div className="p-4"><TypingIndicator /></div>}
                                <div ref={messagesEndRef} />
                            </div>
                            <div className="p-4 bg-white dark:bg-[#0B0C10] border-t border-gray-100 dark:border-white/5 flex items-center gap-2">
                                <input value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendText()} placeholder="Type here..." className="flex-1 bg-gray-100 dark:bg-white/5 rounded-xl px-4 py-2.5 text-sm outline-none dark:text-white" />
                                <button onClick={() => handleSendText()} disabled={!inputValue.trim() || isTyping} className="min-w-[44px] min-h-[44px] w-12 h-12 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center disabled:opacity-50" style={{ backgroundColor: config.headerColor }}><SendIcon className="w-4 h-4" /></button>
                            </div>
                        </>
                    ) : activeTab === 'voice' ? (
                        <div className="flex-1 flex flex-col relative bg-white dark:bg-[#0B0C10] overflow-hidden">
                            {isCCEnabled && connectionState === 'active' && (
                                <div className="absolute inset-x-0 bottom-32 px-6 z-20 pointer-events-none flex flex-col items-center justify-end gap-2">
                                    {transcript.slice(-2).map((t, i) => (
                                        <div key={t.id} className={`p-4 rounded-[20px] text-xs font-bold shadow-2xl backdrop-blur-md border animate-in slide-in-from-bottom-2 duration-300 max-w-[90%] ${t.role === 'assistant' ? 'bg-black/60 text-white border-white/10 self-start' : 'bg-indigo-600/80 text-white border-indigo-400/20 self-end'}`}>{t.text}</div>
                                    ))}
                                </div>
                            )}
                            {connectionState === 'active' ? (
                                <div className="flex-1 flex flex-col h-full overflow-hidden">
                                    <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                                        <div className="h-full flex flex-col items-center justify-center">
                                            <div className="mb-6"><span className="text-2xl font-mono font-black text-indigo-600 tracking-widest">{formatDuration(callDuration)}</span></div>
                                            <div className="w-40 h-40 rounded-full overflow-hidden border-4 border-white shadow-2xl relative bg-gray-100 mb-8">
                                                <img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" />
                                                {isAssistantSpeaking && <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center gap-1"><div className="w-1.5 h-12 bg-white rounded-full animate-bounce"></div><div className="w-1.5 h-16 bg-white rounded-full animate-bounce delay-100"></div><div className="w-1.5 h-12 bg-white rounded-full animate-bounce delay-200"></div></div>}
                                            </div>
                                            <h3 className="text-3xl font-black text-gray-900 dark:text-white uppercase tracking-tighter">{config.assistantName}</h3>
                                        </div>
                                    </div>
                                    <div className="shrink-0 p-4 sm:p-6 flex items-center justify-center gap-3 sm:gap-4 bg-gray-50/50 dark:bg-white/[0.02] border-t border-gray-100 dark:border-white/5 z-30">
                                        <button onClick={toggleMute} className={`min-w-[48px] min-h-[48px] p-3 rounded-full border shadow-lg ${isMuted ? 'bg-red-500 text-white' : 'bg-white text-indigo-600'}`}>{isMuted ? <MicOffIcon className="w-5 h-5" /> : <MicIcon className="w-5 h-5" />}</button>
                                        <button onClick={() => setIsCCEnabled(!isCCEnabled)} className={`min-w-[48px] min-h-[48px] w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-colors ${isCCEnabled ? 'bg-indigo-600 text-white' : 'bg-white text-gray-400'}`}><CCIcon className="w-5 h-5" /></button>
                                        <button onClick={stopChat} className="min-w-[52px] min-h-[52px] w-14 h-14 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl border-4 border-white/20 active:scale-95"><PhoneOffIcon className="w-6 h-6" /></button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center">
                                    <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-2xl mb-8"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>
                                    <h3 className="text-2xl font-black text-gray-900 dark:text-white uppercase mb-8">{config.assistantName}</h3>
                                    <button onClick={startChat} className="w-24 h-24 bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-2xl relative active:scale-95"><span className="absolute inset-0 rounded-full bg-indigo-600 animate-ping opacity-20"></span><MicIcon className="w-10 h-10 z-10" /></button>
                                </div>
                            )}
                        </div>
                    ) : (
                         <div className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-[#0B0C10] space-y-4 custom-scrollbar text-left">
                            <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Session History</h3>
                            {isLoadingHistory ? (<div className="text-center py-10"><div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div></div>) : (
                                <div className="space-y-3">
                                    {historyList.map((item, idx) => (
                                        <div key={idx} className="bg-white dark:bg-[#1A1D23] p-4 rounded-xl border border-gray-100 dark:border-white/5 hover:border-indigo-500/30 transition-all shadow-sm cursor-pointer group">
                                            <div className="flex justify-between items-start mb-2"><div className="flex items-center gap-2"><div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600"><MessageSquareIcon className="w-3 h-3" /></div><h4 className="text-xs font-bold text-gray-900 dark:text-white truncate uppercase tracking-tight group-hover:text-indigo-600 transition-colors">Session #{idx+1}</h4></div><span className="text-[9px] text-gray-400 font-medium whitespace-nowrap ml-2">{new Date(item.updated_at).toLocaleDateString()}</span></div>
                                            <p className="text-[10px] text-gray-500 truncate leading-relaxed mb-3">{item.last_message_preview}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                         </div>
                    )
                )}
            </div>

            <div className="bg-white dark:bg-[#0B0C10] border-t border-gray-50 dark:border-white/5 shrink-0">
                <div className="h-16 flex items-center justify-around relative">
                    <button onClick={() => setActiveTab('chat')} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'chat' ? 'text-indigo-600' : 'text-gray-400'}`}><MessageSquareIcon className="w-5 h-5" /><span className="text-[9px] font-black uppercase">Chat</span></button>
                    <button onClick={() => setActiveTab('voice')} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'voice' ? 'text-indigo-600' : 'text-gray-400'}`}><VoiceBarIcon className="w-5 h-5" /><span className="text-[9px] font-black uppercase">Voice</span></button>
                    <button onClick={() => setActiveTab('history')} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'history' ? 'text-indigo-600' : 'text-gray-400'}`}><ClockIcon className="w-5 h-5" /><span className="text-[9px] font-black uppercase">History</span></button>
                </div>
                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest text-center pb-2 opacity-50">Powered by coreply.my</p>
            </div>
        </div>
    );
};
export default ChatbotPreview;
