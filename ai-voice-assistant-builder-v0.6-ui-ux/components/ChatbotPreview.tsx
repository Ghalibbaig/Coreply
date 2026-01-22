
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { GoogleGenAI, Type, FunctionDeclaration, GenerateContentResponse } from '@google/genai';
import { TranscriptEntry } from '../types';
import { useLiveChat } from '../hooks/useLiveChat';
import { MessageSquareIcon } from './icons/MessageSquareIcon';
import { useConfig } from '../context/ConfigContext';
import { MinimizeIcon } from './icons/MinimizeIcon';
import { SendIcon } from './icons/SendIcon';
import { supabase } from '../lib/supabase';
import { TypingIndicator } from './TypingIndicator';
import { VoiceIcon } from './icons/VoiceIcon';
import { MicIcon } from './icons/MicIcon';
import { PhoneOffIcon } from './icons/PhoneOffIcon';
import { CloseIcon } from './icons/CloseIcon';
import { MenuVerticalIcon } from './icons/MenuVerticalIcon';
import { UserIcon } from './icons/UserIcon';
import { HistoryIcon } from './icons/HistoryIcon';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { VoiceBarIcon } from './icons/VoiceBarIcon';
import { PlusIcon } from './icons/PlusIcon';
import { CCIcon } from './icons/CCIcon';
import { TrashIcon } from './icons/TrashIcon';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';
import { LinkIcon } from './icons/LinkIcon';
import { ExternalLinkIcon } from './icons/ExternalLinkIcon';
import { GlobeIcon } from './icons/GlobeIcon';
import { MicOffIcon } from './icons/MicOffIcon';

// --- AI TOOLS DEFINITION ---
const checkAvailabilityTool: FunctionDeclaration = {
    name: 'check_availability',
    parameters: {
        type: Type.OBJECT,
        description: 'Check the calendar database for open slots on a specific date.',
        properties: {
            date: { type: Type.STRING, description: 'The date to check in YYYY-MM-DD format.' },
        },
        required: ['date']
    },
};

const updateCustomerProfileTool: FunctionDeclaration = {
    name: 'update_customer_profile',
    parameters: {
        type: Type.OBJECT,
        description: 'Update lead details in CRM. Call this IMMEDIATELY when you learn the user Name, Phone, Email or Location.',
        properties: {
            name: { type: Type.STRING, description: 'Customer full name.' },
            phone: { type: Type.STRING, description: 'Customer phone.' },
            email: { type: Type.STRING, description: 'Customer email.' },
            location: { type: Type.STRING, description: 'Customer city/location.' },
        },
    },
};

const bookAppointmentTool: FunctionDeclaration = {
    name: 'book_appointment',
    parameters: {
        type: Type.OBJECT,
        description: 'Book or Update an appointment. If the user is rescheduling, use this too (it updates existing bookings).',
        properties: {
            title: { type: Type.STRING, description: 'Meeting title.' },
            date: { type: Type.STRING, description: 'The date in strictly YYYY-MM-DD format (e.g. 2024-12-31).' },
            time: { type: Type.STRING, description: 'The time in strictly HH:MM:00 24-hour format (e.g. 14:00:00).' },
            customerName: { type: Type.STRING, description: 'The FULL NAME of the user.' },
            location: { type: Type.STRING },
            customerEmail: { type: Type.STRING, description: 'The email of the user.' },
            customerPhone: { type: Type.STRING, description: 'The phone number of the user.' },
        },
        required: ['title', 'date', 'time', 'customerName'],
    },
};

const rescheduleAppointmentTool: FunctionDeclaration = {
    name: 'reschedule_appointment',
    parameters: {
        type: Type.OBJECT,
        description: 'Explicitly move an existing appointment to a new date/time.',
        properties: {
            newDate: { type: Type.STRING, description: 'The NEW date in strictly YYYY-MM-DD format.' },
            newTime: { type: Type.STRING, description: 'The NEW time in strictly HH:MM:00 24-hour format.' },
            customerName: { type: Type.STRING, description: 'The customer name to find the booking.' },
        },
        required: ['newDate', 'newTime'],
    },
};

// --- DATA NORMALIZATION HELPERS ---

const normalizeDate = (dateStr: string): string => {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const normalizeTime = (timeStr: string): string => {
    const lower = timeStr.toLowerCase().trim();
    if (/^\d{1,2}(am|pm)$/.test(lower)) {
        let h = parseInt(lower.replace(/(am|pm)/, ''));
        const isPm = lower.includes('pm');
        if (isPm && h < 12) h += 12;
        if (!isPm && h === 12) h = 0;
        return `${String(h).padStart(2, '0')}:00:00`;
    }
    const parts = lower.match(/(\d{1,2})[:.]?(\d{2})?\s*(am|pm)?/);
    if (!parts) return "09:00:00"; 

    let hours = parseInt(parts[1]);
    let minutes = parts[2] ? parseInt(parts[2]) : 0;
    const meridian = parts[3];

    if (meridian) {
        if (meridian === 'pm' && hours < 12) hours += 12;
        if (meridian === 'am' && hours === 12) hours = 0;
    }

    const hStr = String(hours).padStart(2, '0');
    const mStr = String(minutes).padStart(2, '0');
    return `${hStr}:${mStr}:00`; 
};

const parseMessageContent = (text: string) => {
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    const parts = [];
    let lastIndex = 0;
    let match;
    const links: { text: string; url: string }[] = [];

    while ((match = linkRegex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push({ type: 'text', content: text.substring(lastIndex, match.index) });
        }
        parts.push({ type: 'link', content: match[1], url: match[2] });
        links.push({ text: match[1], url: match[2] });
        lastIndex = linkRegex.lastIndex;
    }
    if (lastIndex < text.length) {
        parts.push({ type: 'text', content: text.substring(lastIndex) });
    }
    return { parts, links };
};

const LinkCard: React.FC<{ title: string; url: string }> = ({ title, url }) => {
    let domain = '';
    try { domain = new URL(url).hostname.replace('www.', ''); } catch(e) {}

    return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="block mt-3 mb-1 bg-white dark:bg-[#25282e] border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 w-full max-w-[280px]">
            <div className="h-32 bg-gray-100 dark:bg-white/5 relative flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-400 via-purple-500 to-pink-500"></div>
                <img src={`https://image.thum.io/get/width/600/crop/800/noanimate/${url}`} alt={title} className="w-full h-full object-cover object-top opacity-0 transition-opacity duration-700 group-hover:scale-105" onLoad={(e) => e.currentTarget.classList.remove('opacity-0')} onError={(e) => e.currentTarget.style.display = 'none'} />
                <div className="absolute inset-0 flex items-center justify-center -z-10"><GlobeIcon className="w-8 h-8 text-gray-300 dark:text-gray-600" /></div>
                <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10"><ExternalLinkIcon className="w-3 h-3 text-white" /></div>
            </div>
            <div className="p-3">
                <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100 truncate">{title}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate flex items-center gap-1"><LinkIcon className="w-3 h-3" /> {domain}</p>
                <div className="mt-3 w-full py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest text-center rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-colors">Visit Page</div>
            </div>
        </a>
    )
}

const ChatMessage: React.FC<any> = ({ entry, avatarUrl, isMinimal }) => {
    const isUser = entry.role === 'user';
    let messageText = '';
    if (entry.text && typeof entry.text === 'object') { try { messageText = JSON.stringify(entry.text); } catch { messageText = '...'; } } else { messageText = String(entry.text || ''); }
    if (messageText === '[object Object]') messageText = 'Sent a message';
    const timeString = entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const { parts, links } = parseMessageContent(messageText);

    return (
        <div className={`flex items-end gap-2 my-4 ${isUser ? 'justify-end' : 'justify-start'} animate-slide-up`}>
            {!isUser && (
                <div className={`${isMinimal ? 'w-6 h-6' : 'w-8 h-8'} rounded-full overflow-hidden border border-white dark:border-white/10 shadow-sm shrink-0`}>
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                </div>
            )}
            <div className="flex flex-col max-w-[85%]">
                <div className={`px-4 py-3 text-[13px] rounded-[18px] shadow-md leading-relaxed font-medium ${isUser ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white dark:bg-[#1A1D23] text-gray-900 dark:text-white border border-gray-100 dark:border-white/5 rounded-bl-none'}`}>
                    {parts.map((part, idx) => ( part.type === 'link' ? ( <a key={idx} href={part.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 font-bold hover:opacity-80">{part.content}</a> ) : ( <span key={idx}>{part.content}</span> ) ))}
                </div>
                {!isUser && links.length > 0 && (
                    <div className="mt-1 space-y-2">{links.map((link, i) => ( <LinkCard key={i} title={link.text} url={link.url} /> ))}</div>
                )}
                {timeString && <span className={`text-[9px] mt-1 px-1 opacity-40 font-bold ${isUser ? 'text-right' : 'text-left'}`}>{timeString}</span>}
            </div>
            {isUser && (
                <div className={`${isMinimal ? 'w-6 h-6' : 'w-8 h-8'} rounded-full bg-gray-200 flex items-center justify-center shrink-0 border border-white shadow-sm overflow-hidden`}><img src="https://api.dicebear.com/7.x/avataaars/svg?seed=preview-guest" /></div>
            )}
        </div>
    )
}

const ChatbotPreview: React.FC<any> = ({ viewMode = 'mobile', agentId, workspaceId, onMinimize, isMinimized, isParentSidebarOpen, channel = 'web' }) => {
    const { config } = useConfig();
    const [messages, setMessages] = useState<TranscriptEntry[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [activeTab, setActiveTab] = useState<'chat' | 'voice' | 'history'>('chat');
    const [voiceState, setVoiceState] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle');
    const [isTyping, setIsTyping] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [dbConversationId, setDbConversationId] = useState<string | null>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isCCEnabled, setIsCCEnabled] = useState(false);
    const [historyList, setHistoryList] = useState<any[]>([]);
    const [viewingHistoryConversation, setViewingHistoryConversation] = useState<any | null>(null);
    const [historyMessages, setHistoryMessages] = useState<TranscriptEntry[]>([]);

    const scrollRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const dbConvIdRef = useRef<string | null>(null);
    
    // --- SESSION CONTEXT MEMORY (The Brain) ---
    // This persists user details across turns so they aren't lost if the AI forgets to pass them in one function call
    const userContextRef = useRef<{name?: string; email?: string; phone?: string; location?: string}>({});

    useEffect(() => { dbConvIdRef.current = dbConversationId; }, [dbConversationId]);

    const visibleTabs = useMemo(() => {
        const tabs: ('chat' | 'voice' | 'history')[] = [];
        if (config.enableChat) tabs.push('chat');
        if (config.enableVoice) tabs.push('voice');
        if (config.enableHistory !== false) tabs.push('history');
        return tabs;
    }, [config.enableChat, config.enableVoice, config.enableHistory]);

    useEffect(() => {
        if (visibleTabs.length > 0 && !visibleTabs.includes(activeTab)) { setActiveTab(visibleTabs[0]); }
    }, [visibleTabs, activeTab]);

    const ensureConversationExists = async (): Promise<string | null> => {
        if (dbConvIdRef.current && !dbConvIdRef.current.startsWith('local-')) return dbConvIdRef.current;
        
        if (workspaceId && agentId) {
            const guestId = Math.floor(Math.random() * 10000);
            try {
                // Check if we have a name in context to use immediately
                const contactName = userContextRef.current.name || `Visitor ${guestId}`;
                
                const { data, error } = await supabase.from('inbox_conversations').insert({
                    workspace_id: workspaceId, 
                    agent_id: agentId, 
                    contact_name: contactName, // Use actual name if available
                    email: userContextRef.current.email,
                    phone: userContextRef.current.phone,
                    location: userContextRef.current.location,
                    channel, 
                    status: 'New', 
                    unread: true, 
                    last_message_preview: 'Started new conversation'
                }).select().single();
                
                if (data && !error) {
                    setDbConversationId(data.id);
                    dbConvIdRef.current = data.id;
                    // Force refresh inbox
                    window.dispatchEvent(new Event('force_refresh_data'));
                    return data.id;
                }
            } catch (e) {
                console.error("Critical error creating conversation:", e);
            }
        }
        
        const localId = `local-${Date.now()}`;
        setDbConversationId(localId);
        dbConvIdRef.current = localId;
        return localId;
    }

    const handleSaveMessage = async (role: 'user' | 'assistant', text: string) => {
        setMessages(prev => [...prev, { id: `msg-${Date.now()}-${Math.random()}`, role: role, text: text, timestamp: Date.now() }]);
        
        // --- DEEP SCAN: Implicitly capture phone/email from text if AI misses it ---
        if (role === 'user') {
            // Updated Regex: Handles international format, spaces, dashes, periods
            const phoneMatch = text.match(/[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}/);
            if (phoneMatch && !userContextRef.current.phone) {
                console.log("Deep Scan: Captured Phone from text", phoneMatch[0]);
                const capturedPhone = phoneMatch[0].trim();
                userContextRef.current.phone = capturedPhone;
                
                // IMMEDIATE DB WRITE: Force update conversation so UI updates instantly
                if (workspaceId && dbConversationId && !dbConversationId.startsWith('local-')) {
                     await supabase.from('inbox_conversations')
                        .update({ phone: capturedPhone })
                        .eq('id', dbConversationId);
                     window.dispatchEvent(new Event('force_refresh_data'));
                }
            }
            const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
            if (emailMatch && !userContextRef.current.email) {
                console.log("Deep Scan: Captured Email from text", emailMatch[0]);
                userContextRef.current.email = emailMatch[0].trim();
                
                if (workspaceId && dbConversationId && !dbConversationId.startsWith('local-')) {
                     await supabase.from('inbox_conversations')
                        .update({ email: emailMatch[0].trim() })
                        .eq('id', dbConversationId);
                     window.dispatchEvent(new Event('force_refresh_data'));
                }
            }
        }
        // --------------------------------------------------------------------------

        let convId = await ensureConversationExists();

        if (convId && !convId.startsWith('local-')) {
            await supabase.from('inbox_messages').insert({ conversation_id: convId, role: role === 'user' ? 'user' : 'agent', content: text });
            await supabase.from('inbox_conversations').update({ last_message_preview: text.slice(0, 100), unread: role === 'user', updated_at: new Date().toISOString() }).eq('id', convId);
        }
    };

    const handleToolCalls = async (functionCalls: any[]) => {
        const results: any[] = [];
        let currentConvId = await ensureConversationExists();

        for (const fc of functionCalls) {
            console.log("Executing Tool:", fc.name, fc.args);
            
            // 1. CAPTURE CONTEXT (SAFE MERGE)
            // Only overwrite if the new value is truthy (not empty string)
            if (fc.args.name && fc.args.name.trim()) userContextRef.current.name = fc.args.name;
            if (fc.args.customerName && fc.args.customerName.trim()) userContextRef.current.name = fc.args.customerName;
            
            if (fc.args.email && fc.args.email.trim()) userContextRef.current.email = fc.args.email;
            if (fc.args.customerEmail && fc.args.customerEmail.trim()) userContextRef.current.email = fc.args.customerEmail;
            
            if (fc.args.phone && fc.args.phone.trim()) userContextRef.current.phone = fc.args.phone;
            if (fc.args.customerPhone && fc.args.customerPhone.trim()) userContextRef.current.phone = fc.args.customerPhone;
            
            if (fc.args.location && fc.args.location.trim()) userContextRef.current.location = fc.args.location;

            if (fc.name === 'update_customer_profile') {
                const { name, email, phone, location } = fc.args;
                
                // Aggressive CRM Update (SAFE: No Upsert Error)
                if (workspaceId) {
                    const effectiveEmail = email || userContextRef.current.email || (phone ? `${phone.replace(/\D/g,'')}@phone.lead` : null);
                    
                    if (effectiveEmail) {
                        // FIX: Use Select then Insert/Update to avoid 42P10 error (missing unique constraint on email)
                        const { data: existingContact } = await supabase
                            .from('contacts')
                            .select('id')
                            .eq('workspace_id', workspaceId)
                            .eq('email', effectiveEmail)
                            .maybeSingle();

                        const contactData = {
                            workspace_id: workspaceId, 
                            name: name || userContextRef.current.name || 'Valued Customer', 
                            email: effectiveEmail, 
                            phone: phone || userContextRef.current.phone || '', 
                            location: location || userContextRef.current.location || '', 
                            status: 'New', 
                            last_contacted: new Date().toISOString()
                        };

                        if (existingContact) {
                            await supabase.from('contacts').update(contactData).eq('id', existingContact.id);
                        } else {
                            await supabase.from('contacts').insert(contactData);
                        }
                    }
                }

                if (currentConvId && !currentConvId.startsWith('local-')) {
                    await supabase.from('inbox_conversations').update({ 
                        contact_name: name || userContextRef.current.name || undefined, 
                        email: email || userContextRef.current.email || undefined, 
                        phone: phone || userContextRef.current.phone || undefined, 
                        location: location || userContextRef.current.location || undefined 
                    }).eq('id', currentConvId);
                }

                results.push({ name: fc.name, id: fc.id, response: { status: 'success', message: 'Profile updated.' } });
                setTimeout(() => window.dispatchEvent(new Event('force_refresh_data')), 500);
            } 
            else if (fc.name === 'check_availability') {
                const { date } = fc.args;
                const checkDate = normalizeDate(date);
                let availableSlots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

                if (workspaceId) {
                    const { data: bookedSlots } = await supabase.from('calendar_events').select('event_time').eq('workspace_id', workspaceId).eq('event_date', checkDate);
                    const busyTimes = new Set((bookedSlots || []).map(b => b.event_time.slice(0,5))); 
                    availableSlots = availableSlots.filter(slot => !busyTimes.has(slot));
                }
                results.push({ name: fc.name, id: fc.id, response: { status: 'success', date: checkDate, available_slots: availableSlots.length > 0 ? availableSlots : 'None', message: availableSlots.length > 0 ? `Slots available: ${availableSlots.join(', ')}` : 'Fully booked.' } });
            }
            else if (fc.name === 'book_appointment') {
                // MERGE ARGS: Combine current args with Session Memory
                const mergedArgs = { ...userContextRef.current, ...fc.args };
                // Ensure we use the memory value if the arg is empty string
                if (!fc.args.customerPhone && userContextRef.current.phone) mergedArgs.customerPhone = userContextRef.current.phone;
                if (!fc.args.customerEmail && userContextRef.current.email) mergedArgs.customerEmail = userContextRef.current.email;

                const { title, date, time, customerName, location, customerEmail, customerPhone } = mergedArgs;
                
                const safeName = customerName || userContextRef.current.name || 'Valued Customer';
                const normalizedDate = normalizeDate(date);
                const normalizedTime = normalizeTime(time);
                
                let dbSuccess = false;
                let failureReason = '';
                let actionType = 'booked';

                if (workspaceId) {
                    try {
                        const contactEmail = customerEmail || (customerPhone ? `${customerPhone.replace(/\D/g, '')}@phone.lead` : `guest-${Date.now()}@no-email.com`);
                        
                        // FIX: Use Select then Insert/Update to avoid 42P10 error
                        const { data: existingContact } = await supabase
                            .from('contacts')
                            .select('id')
                            .eq('workspace_id', workspaceId)
                            .eq('email', contactEmail)
                            .maybeSingle();
                        
                        const contactPayload = {
                            workspace_id: workspaceId,
                            name: safeName,
                            email: contactEmail,
                            phone: customerPhone || '',
                            status: 'New',
                            last_contacted: new Date().toISOString()
                        };

                        if (existingContact) {
                            await supabase.from('contacts').update(contactPayload).eq('id', existingContact.id);
                        } else {
                            await supabase.from('contacts').insert(contactPayload);
                        }

                        let validConvId = (currentConvId && !currentConvId.startsWith('local-')) ? currentConvId : null;
                        
                        if (!validConvId) {
                             const { data: newConv } = await supabase.from('inbox_conversations').insert({
                                workspace_id: workspaceId, 
                                agent_id: agentId || null, 
                                contact_name: safeName,
                                email: customerEmail || undefined,
                                phone: customerPhone || undefined,
                                channel: 'web', 
                                status: 'New', 
                                unread: true, 
                                last_message_preview: `Booking: ${title}`
                            }).select().single();
                            if (newConv) validConvId = newConv.id;
                        }

                        // CHECK FOR EXISTING BOOKING TO UPDATE (Handle "Reschedule" via "Book" tool)
                        let existingBookingId = null;
                        if (validConvId) {
                            const { data: existing } = await supabase.from('calendar_events')
                                .select('id')
                                .eq('conversation_id', validConvId)
                                .gt('event_date', new Date().toISOString().split('T')[0])
                                .maybeSingle();
                            if (existing) existingBookingId = existing.id;
                        }

                        if (existingBookingId) {
                            // UPDATE MODE
                            const { error: updateError } = await supabase.from('calendar_events').update({
                                title: title || 'Rescheduled Appointment',
                                event_date: normalizedDate,
                                event_time: normalizedTime
                            }).eq('id', existingBookingId);
                            
                            if (updateError) throw updateError;
                            dbSuccess = true;
                            actionType = 'rescheduled';
                        } else {
                            // CREATE MODE
                            const uniqueApptId = `APT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                            const bookingPayload = {
                                workspace_id: workspaceId,
                                conversation_id: validConvId,
                                appointment_id: uniqueApptId,
                                title: title || 'AI Consultation',
                                customer_name: safeName,
                                event_date: normalizedDate,
                                event_time: normalizedTime,
                                location: location || 'Online',
                                color: 'bg-indigo-100 text-indigo-700'
                            };
                            
                            const { error: bookingError } = await supabase.from('calendar_events').insert(bookingPayload);
                            if (bookingError) throw bookingError;
                            dbSuccess = true;
                        }

                        if (validConvId) {
                            await supabase.from('inbox_conversations').update({ 
                                contact_name: safeName, 
                                email: customerEmail || undefined, 
                                phone: customerPhone || undefined 
                            }).eq('id', validConvId);
                        }

                    } catch (err: any) {
                        console.error("Booking flow critical error:", err);
                        failureReason = err.message;
                    }
                } else {
                    failureReason = "Workspace context missing.";
                }

                if (dbSuccess) {
                    results.push({ name: fc.name, id: fc.id, response: { status: 'success', message: `Appointment ${actionType} successfully.`, details: { date: normalizedDate, time: normalizedTime, customerName: safeName } } });
                    setTimeout(() => window.dispatchEvent(new Event('force_refresh_data')), 500);
                    setTimeout(() => window.dispatchEvent(new Event('force_refresh_data')), 1500);
                } else {
                    results.push({ name: fc.name, id: fc.id, response: { status: 'error', message: `Database insert failed: ${failureReason}.` } });
                }
            }
            else if (fc.name === 'reschedule_appointment') {
                const { newDate, newTime, customerName } = fc.args;
                const normalizedDate = normalizeDate(newDate);
                const normalizedTime = normalizeTime(newTime);
                let rescheduleSuccess = false;
                let errorMsg = '';

                if (workspaceId) {
                    try {
                        let existingBooking = null;
                        
                        // STRATEGY 1: Lookup by Conversation ID (Most Reliable)
                        if (currentConvId && !currentConvId.startsWith('local-')) {
                             const { data: byConv } = await supabase.from('calendar_events')
                                .select('id')
                                .eq('workspace_id', workspaceId)
                                .eq('conversation_id', currentConvId)
                                .gt('event_date', new Date().toISOString().split('T')[0])
                                .limit(1)
                                .maybeSingle();
                             if (byConv) existingBooking = byConv;
                        }

                        // STRATEGY 2: Fallback to Name
                        if (!existingBooking) {
                             const { data: byName } = await supabase.from('calendar_events')
                                .select('id')
                                .eq('workspace_id', workspaceId)
                                .ilike('customer_name', `%${customerName || userContextRef.current.name}%`)
                                .gt('event_date', new Date().toISOString().split('T')[0])
                                .order('created_at', { ascending: false })
                                .limit(1)
                                .maybeSingle();
                             existingBooking = byName;
                        }

                        if (existingBooking) {
                            const { error } = await supabase.from('calendar_events').update({
                                event_date: normalizedDate,
                                event_time: normalizedTime
                            }).eq('id', existingBooking.id);

                            if (!error) rescheduleSuccess = true;
                            else errorMsg = error.message;
                        } else {
                            // Fallback: If no existing booking found, create new one
                            console.log("Reschedule: No existing booking found, creating new one.");
                            const uniqueApptId = `APT-RES-${Date.now()}`;
                            const { error: insertError } = await supabase.from('calendar_events').insert({
                                workspace_id: workspaceId,
                                conversation_id: (currentConvId && !currentConvId.startsWith('local-')) ? currentConvId : null,
                                appointment_id: uniqueApptId,
                                title: 'Rescheduled Appointment',
                                customer_name: customerName || userContextRef.current.name || 'Valued Customer',
                                event_date: normalizedDate,
                                event_time: normalizedTime,
                                location: userContextRef.current.location || 'Online',
                                color: 'bg-purple-100 text-purple-700'
                            });
                            if (!insertError) rescheduleSuccess = true;
                            else errorMsg = insertError.message;
                        }
                    } catch (e: any) {
                        errorMsg = e.message;
                    }
                }

                if (rescheduleSuccess) {
                    results.push({ name: fc.name, id: fc.id, response: { status: 'success', message: `Rescheduled to ${normalizedDate} at ${normalizedTime}.` } });
                    setTimeout(() => window.dispatchEvent(new Event('force_refresh_data')), 500);
                } else {
                    results.push({ name: fc.name, id: fc.id, response: { status: 'error', message: `Reschedule failed: ${errorMsg}` } });
                }
            }
        }
        return results;
    };

    const tools = [checkAvailabilityTool, updateCustomerProfileTool, bookAppointmentTool, rescheduleAppointmentTool];
    const { connectionState, startChat, stopChat, isAssistantSpeaking, isMuted, toggleMute, audioVisualizerData, error, callDuration, transcript } = useLiveChat(config, handleSaveMessage, messages, tools, handleToolCalls);

    useEffect(() => {
        if (isCCEnabled && messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }, [transcript, isCCEnabled]);

    useEffect(() => {
        setHistoryList([]); 
        const fetchCurrentHistory = async () => {
            if (!agentId || !workspaceId) return;
            // Get existing conversation or create fresh state
            const { data: conv } = await supabase.from('inbox_conversations').select('id, contact_name, email, phone').eq('workspace_id', workspaceId).eq('agent_id', agentId).order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (conv) {
                setDbConversationId(conv.id);
                dbConvIdRef.current = conv.id;
                // Pre-fill memory from existing chat
                if(conv.contact_name) userContextRef.current.name = conv.contact_name;
                if(conv.email) userContextRef.current.email = conv.email;
                if(conv.phone) userContextRef.current.phone = conv.phone;

                const { data: msgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', conv.id).order('created_at', { ascending: true });
                if (msgs && msgs.length > 0) {
                    setMessages(msgs.map(m => ({ id: m.id.toString(), role: m.role === 'agent' ? 'assistant' : 'user', text: m.content, timestamp: new Date(m.created_at).getTime() })));
                } else if (config.welcomeMessage) {
                    setMessages([{ id: 'welcome', role: 'assistant', text: config.welcomeMessage, timestamp: Date.now() }]);
                }
            } else if (config.welcomeMessage) {
                setMessages([{ id: 'welcome', role: 'assistant', text: config.welcomeMessage, timestamp: Date.now() }]);
            }
        };
        fetchCurrentHistory();
    }, [agentId, workspaceId, config.welcomeMessage]);

    useEffect(() => {
        const fetchHistory = async () => {
            if (activeTab === 'history' && agentId && workspaceId) {
                setViewingHistoryConversation(null); 
                const { data } = await supabase.from('inbox_conversations').select('*').eq('workspace_id', workspaceId).eq('agent_id', agentId).order('created_at', { ascending: false });
                if (data) {
                    setHistoryList(data.map(c => ({
                        id: c.id, agent: c.contact_name || config.assistantName, preview: c.last_message_preview, time: new Date(c.created_at).toLocaleDateString() + ' ' + new Date(c.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})
                    })));
                }
            }
        };
        fetchHistory();
    }, [activeTab, agentId, workspaceId, config.assistantName]);

    const handleStartCall = () => { startChat(); setVoiceState('active'); setIsCCEnabled(false); };
    const handleEndCall = () => { stopChat(); setVoiceState('ended'); setIsCCEnabled(false); };
    const formatDuration = (seconds: number) => { const m = Math.floor(seconds / 60); const s = seconds % 60; return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`; };

    const callAIWithRetry = async (history: any[], userText: string, retries = 3): Promise<GenerateContentResponse> => {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const currentDate = new Date().toLocaleDateString('en-CA');
        const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        
        const knowledgeBaseContent = config.knowledgeSources.filter(source => source.status === 'ready' && source.content).map(source => `Source (${source.type}: ${source.name}):\n${source.content}`).join('\n\n---\n\n');

        const systemInstructionWithDate = `
${config.systemPrompt}
[SYSTEM CONTEXT]
- Today's Date: ${currentDate} (YYYY-MM-DD)
- Current Time: ${currentTime}
- When checking availability, use "${currentDate}" if the user says "today".
- When booking, ALWAYS use YYYY-MM-DD format for dates and HH:MM:00 (24hr) for times.
[CRITICAL INSTRUCTION]
- ALWAYS call "update_customer_profile" IMMEDIATELY when you learn the user's name, email, phone, or location. Do not wait for booking to do this.
- You MUST collect the user's FULL NAME before booking.
- If the user wants to RESCHEDULE or CHANGE TIME, prefer using the "reschedule_appointment" tool. However, if you use "book_appointment" with a new time, the system will handle it.
- If the user says "ok", "yes", "confirm", or "go ahead", interpret this as confirmation to proceed.
- If you know the user's details from previous messages, INCLUDE them in the tool calls.
CONTEXT DATA:
---
${knowledgeBaseContent}
---
`;
        try {
            const response = await ai.models.generateContent({
                model: config.llmModel || 'gemini-3-flash-preview',
                contents: [...history, { role: 'user', parts: [{ text: userText }] }],
                config: { systemInstruction: systemInstructionWithDate, tools: [{ functionDeclarations: [checkAvailabilityTool, updateCustomerProfileTool, bookAppointmentTool, rescheduleAppointmentTool] }] }
            });

            if (response.functionCalls && response.functionCalls.length > 0) {
                const toolResults = await handleToolCalls(response.functionCalls);
                return await ai.models.generateContent({
                    model: config.llmModel || 'gemini-3-flash-preview',
                    contents: [ ...history, { role: 'user', parts: [{ text: userText }] }, { role: 'model', parts: response.candidates[0].content.parts }, { role: 'user', parts: toolResults.map(tr => ({ functionResponse: tr })) } ],
                    config: { systemInstruction: systemInstructionWithDate }
                });
            }
            return response;
        } catch (error: any) {
            const errorMsg = error.message || JSON.stringify(error);
            if (errorMsg.includes('429') && retries > 0) { await new Promise(r => setTimeout(r, 1000)); return callAIWithRetry(history, userText, retries - 1); }
            throw error;
        }
    };

    const handleSend = async () => {
        if (!inputValue.trim() || cooldown > 0 || isTyping) return;
        const userText = inputValue.trim();
        setInputValue(''); setIsTyping(true);
        if (inputRef.current) inputRef.current.focus();
        await handleSaveMessage('user', userText);

        try {
            const history = messages.filter(m => m.id !== 'welcome').map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: typeof m.text === 'object' ? JSON.stringify(m.text) : String(m.text || '') }] }));
            const response = await callAIWithRetry(history, userText);
            const finalReply = response.text || "Confirmed. I've updated the records.";
            setIsTyping(false);
            await handleSaveMessage('assistant', finalReply);
        } catch (err: any) { 
            console.error(err); setIsTyping(false);
            setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', text: "Service temporarily unavailable.", timestamp: Date.now() }]);
        }
    };

    useEffect(() => { if (scrollRef.current) setTimeout(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, 100); }, [messages, isTyping, activeTab]);

    const handleClearChat = () => {
        setMessages(config.welcomeMessage ? [{ id: 'welcome', role: 'assistant', text: config.welcomeMessage, timestamp: Date.now() }] : []);
        setDbConversationId(null); dbConvIdRef.current = null; setIsMenuOpen(false); 
        userContextRef.current = {}; // Clear session memory
    };

    const handleHistoryItemClick = async (item: any) => {
        setViewingHistoryConversation(item);
        const { data: msgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', item.id).order('created_at', { ascending: true });
        if (msgs) setHistoryMessages(msgs.map(m => ({ id: m.id.toString(), role: m.role === 'agent' ? 'assistant' : 'user', text: m.content, timestamp: new Date(m.created_at).getTime() })));
    };

    const isMinimal = config.layout === 'Minimal';
    const getLayoutStyles = () => {
        if (viewMode === 'desktop') return 'w-full h-full rounded-none';
        switch (config.layout) {
            case 'Minimal': return 'w-[360px] h-[580px] rounded-[28px]';
            case 'Full': return 'w-[400px] h-[700px] rounded-[40px]';
            default: return 'w-[375px] h-[640px] rounded-[32px]';
        }
    };

    if (isMinimized) return (
        <button onClick={() => onMinimize(false)} className={`fixed bottom-12 w-16 h-16 rounded-full shadow-2xl flex items-center justify-center z-[400] transition-all duration-500 hover:scale-110 ${isParentSidebarOpen ? 'right-[380px]' : 'right-12'}`} style={{ backgroundColor: config.headerColor }}><img src={config.avatarUrl} className="w-full h-full object-cover rounded-full" /></button>
    );

    return (
        <div className={`relative flex flex-col bg-white dark:bg-[#0B0C10] shadow-2xl overflow-hidden border border-gray-200 dark:border-white/10 transition-all ${getLayoutStyles()}`}>
            <div className="pt-6 pb-4 px-5 flex items-end gap-3 shrink-0 z-20 relative bg-cover bg-center transition-all duration-300" style={{ backgroundColor: config.headerColor }}>
                <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/40 pointer-events-none"></div>
                {activeTab !== 'voice' && ( <div className="relative z-10 -mb-2 -ml-2"><img src={config.avatarUrl} className="w-24 h-24 object-cover object-top drop-shadow-xl filter" style={{ background: 'transparent' }} /></div> )}
                {activeTab !== 'voice' && ( <div className="relative z-10 flex-1 min-w-0 pb-1"><div className="flex items-center gap-2 mb-1"><h3 className="text-lg text-white font-black uppercase tracking-tight leading-none shadow-sm">{config.assistantName}</h3><span className="bg-white/20 backdrop-blur-md px-1.5 py-0.5 rounded-md text-[7px] font-bold text-white uppercase border border-white/10">AI</span></div><p className="text-[10px] text-white/90 font-medium tracking-wide shadow-sm truncate">{config.role || 'Support Agent'}</p></div> )}
                {activeTab === 'voice' && <div className="flex-1"></div>}
                <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                    <div className="relative">
                        <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="w-8 h-8 flex items-center justify-center rounded-full bg-black/10 hover:bg-black/20 text-white transition-colors backdrop-blur-sm"><MenuVerticalIcon className="w-4 h-4" /></button>
                        {isMenuOpen && (
                            <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-[#1A1D23] rounded-xl shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 origin-top-right overflow-hidden border border-gray-100 dark:border-white/5">
                                <button onClick={handleClearChat} className="w-full text-left px-4 py-2.5 text-[10px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"><TrashIcon className="w-3 h-3 text-red-500" /> Clear Chat</button>
                                <div className="h-px bg-gray-100 dark:bg-white/5"></div>
                                <button onClick={() => setIsMenuOpen(false)} className="w-full text-left px-4 py-2.5 text-[10px] font-bold text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"><CloseIcon className="w-3 h-3" /> Close</button>
                            </div>
                        )}
                    </div>
                    <button onClick={() => onMinimize(true)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:bg-gray-100 transition-colors"><CloseIcon className="w-4 h-4" /></button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative flex flex-col bg-gray-50 dark:bg-[#0B0C10]">
                {activeTab === 'chat' && (
                    <>
                        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 scrollbar-thin">
                            {config.showGreeting && messages.length <= 1 && (
                                <div className="flex gap-2 mb-4 justify-start">
                                    {config.greetingButtons?.map((btn: any) => (
                                        <button key={btn.id} onClick={() => { setInputValue(btn.text); handleSend(); }} className="text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/10 px-3 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">{btn.text}</button>
                                    ))}
                                </div>
                            )}
                            {messages.map(m => <ChatMessage key={m.id} entry={m} avatarUrl={config.avatarUrl} isMinimal={isMinimal} />)}
                            {isTyping && (
                                <div className={`flex items-end gap-2 my-4 justify-start animate-fade-in`}>
                                    {!isMinimal && ( <div className="w-8 h-8 rounded-full overflow-hidden border border-white dark:border-white/10 shadow-sm shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" /></div> )}
                                    <div className="bg-white dark:bg-[#1A1D23] border border-gray-100 dark:border-white/5 px-4 py-3 rounded-[18px] rounded-bl-none shadow-md"><TypingIndicator /></div>
                                </div>
                            )}
                        </div>
                        <div className="p-4 bg-transparent">
                            <div className="bg-[#f0ece9] dark:bg-[#1A1D23] rounded-2xl p-2 flex items-center shadow-sm">
                                <button className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white transition-colors" disabled={isTyping}><PaperclipIcon className="w-5 h-5" /></button>
                                {/* FIXED: Disabled is always false so user can type while bot is thinking */}
                                <input ref={inputRef} value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} placeholder={isTyping ? "Assistant is typing..." : "Type here"} disabled={false} className="flex-1 bg-transparent border-none text-sm text-gray-900 dark:text-white px-2 py-1 outline-none ring-0 placeholder-gray-400/80 disabled:opacity-50" />
                                {inputValue.trim() || !config.enableVoice ? (
                                    <button onClick={handleSend} disabled={!inputValue.trim() || isTyping} className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-md hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:bg-gray-400"><SendIcon className="w-4 h-4" /></button>
                                ) : (
                                    <button onClick={() => { setActiveTab('voice'); }} className="w-10 h-10 rounded-full bg-[#ff6b4a] flex items-center justify-center text-white shadow-md hover:brightness-110 transition-all"><VoiceBarIcon className="w-5 h-5" /></button>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {activeTab === 'voice' && (
                    <div className="absolute inset-0 bg-white dark:bg-[#0B0C10] flex flex-col items-center relative overflow-hidden">
                        {(voiceState === 'active' || voiceState === 'connecting') && (
                            <button onClick={() => setIsCCEnabled(!isCCEnabled)} className={`absolute top-6 right-6 w-10 h-10 rounded-full flex items-center justify-center transition-all z-20 shadow-md ${isCCEnabled ? 'bg-[#6c2e08] text-white' : 'bg-gray-100 dark:bg-white/10 text-[#6c2e08] dark:text-[#ff9f75]'}`} title="Toggle Captions"><CCIcon className="w-5 h-5" /></button>
                        )}
                        <div className="flex-1 w-full flex flex-col items-center justify-center overflow-y-auto scrollbar-hide p-6">
                            {voiceState === 'idle' && (
                                <div className="flex-1 flex flex-col items-center justify-center w-full animate-in fade-in zoom-in-95 duration-500">
                                    <div className="w-40 h-40 rounded-full overflow-hidden border-4 border-white dark:border-[#1A1D23] shadow-2xl relative z-10 bg-[#001540] mb-6"><img src={config.avatarUrl} className="w-full h-full object-cover" /></div>
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{config.assistantName}</h2>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 font-bold mb-10 uppercase tracking-widest">{config.role || 'AI Assistant'}</p>
                                    <button onClick={handleStartCall} className="bg-[#ff6b4a] hover:bg-[#ff856b] text-white px-10 py-4 rounded-full font-bold text-lg shadow-[0_10px_40px_-10px_rgba(255,107,74,0.5)] transition-all transform hover:scale-105 active:scale-95 flex items-center gap-3"><VoiceBarIcon className="w-6 h-6" /> Talk to {config.assistantName.split(' ')[0]}</button>
                                </div>
                            )}
                            {voiceState !== 'idle' && (
                                <>
                                    {isCCEnabled ? (
                                        <div className="flex-1 w-full overflow-y-auto space-y-3 px-4 scrollbar-thin animate-in fade-in duration-300 pt-4">
                                            {transcript.length === 0 && ( <p className="text-center text-gray-400 text-xs italic mt-10">Listening...</p> )}
                                            {transcript.map((entry) => ( <ChatMessage key={entry.id} entry={entry} avatarUrl={config.avatarUrl} isMinimal={isMinimal} /> ))}
                                            <div ref={messagesEndRef} />
                                        </div>
                                    ) : (
                                        <div className="flex-1 flex flex-col items-center justify-center w-full">
                                            <div className="relative mb-8">
                                                {voiceState === 'active' && ( <div className="absolute inset-0 rounded-full animate-ping opacity-20 bg-[#6c2e08] dark:bg-[#ff9f75]"></div> )}
                                                <div className="w-40 h-40 rounded-full overflow-hidden border-4 border-white dark:border-[#1A1D23] shadow-2xl relative z-10 bg-[#001540]"><img src={config.avatarUrl} className="w-full h-full object-cover" /></div>
                                            </div>
                                            <h2 className="text-2xl font-bold text-[#6c2e08] dark:text-[#ff9f75] flex items-center gap-2 mb-1">{config.assistantName}</h2>
                                            <p className="text-sm text-[#6c2e08] dark:text-[#ff9f75] opacity-60 font-medium mb-8 uppercase tracking-widest">{config.role || 'AI Assistant'}</p>
                                            {voiceState === 'active' && (
                                                <div className="flex flex-col items-center gap-2">
                                                    <div className="flex items-center gap-3 text-[#6c2e08] dark:text-[#ff9f75] font-medium text-lg">
                                                        {isAssistantSpeaking ? ( <span className="flex items-center gap-2 animate-pulse text-indigo-500 dark:text-indigo-400">Assistant Speaking...</span> ) : ( <span className="flex items-center gap-1">Listening...</span> )}
                                                    </div>
                                                    <span className="font-mono text-sm font-bold opacity-50 text-[#6c2e08] dark:text-[#ff9f75]">{formatDuration(callDuration)}</span>
                                                </div>
                                            )}
                                            {voiceState === 'ended' && (
                                                <div className="flex flex-col items-center gap-2 mb-10"><div className="flex items-center gap-2 text-[#6c2e08] dark:text-[#ff9f75] font-bold text-lg"><PhoneOffIcon className="w-5 h-5" /> Call Ended</div><span className="font-mono text-xl font-bold text-[#6c2e08] dark:text-[#ff9f75]">{formatDuration(callDuration)}</span></div>
                                            )}
                                            {voiceState === 'connecting' && ( <div className="text-[#6c2e08] dark:text-[#ff9f75] animate-pulse mb-12 font-bold tracking-widest uppercase text-xs">Connecting Secure Line...</div> )}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                        {voiceState !== 'idle' && (
                            <div className="w-full px-6 pb-6 pt-2 shrink-0 z-30 flex flex-col items-center justify-end">
                                {(voiceState === 'active' || voiceState === 'connecting') && (
                                    <div className="flex items-center gap-4">
                                        <button onClick={toggleMute} disabled={isAssistantSpeaking} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-lg ${isMuted || isAssistantSpeaking ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-50' : 'bg-white dark:bg-white/10 text-[#6c2e08] dark:text-[#ff9f75] hover:bg-gray-100 dark:hover:bg-white/20'}`}>{isMuted ? <MicOffIcon className="w-5 h-5" /> : <MicIcon className="w-5 h-5" />}</button>
                                        <button onClick={handleEndCall} className="w-14 h-14 rounded-full bg-[#d32f2f] text-white flex items-center justify-center shadow-xl hover:bg-[#b71c1c] transition-all transform hover:scale-105"><CloseIcon className="w-6 h-6" /></button>
                                    </div>
                                )}
                                {voiceState === 'ended' && (
                                    <div className="flex gap-3 w-full">
                                        <button onClick={handleStartCall} className="flex-1 py-2.5 rounded-full border border-[#6c2e08]/20 text-[#6c2e08] dark:text-[#ff9f75] dark:border-white/20 font-bold hover:bg-[#6c2e08]/5 transition-colors flex items-center justify-center gap-2 text-xs"><PhoneOffIcon className="w-3.5 h-3.5 rotate-180" /> Call Again</button>
                                        <button onClick={() => { setActiveTab('chat'); setVoiceState('idle'); }} className="flex-1 py-2.5 rounded-full bg-[#fcf8f5] dark:bg-white/5 border border-[#f0ece9] dark:border-white/10 text-[#6c2e08] dark:text-[#ff9f75] font-bold hover:bg-white dark:hover:bg-white/10 shadow-sm transition-colors flex items-center justify-center gap-2 text-xs"><MessageSquareIcon className="w-3.5 h-3.5" /> Back to Chat</button>
                                    </div>
                                )}
                                <p className="text-[9px] text-center text-gray-400 opacity-50 mt-3">Powered by Gemini 2.5 Flash Audio</p>
                            </div>
                        )}
                    </div>
                )}
                {activeTab === 'history' && (
                    <div className="absolute inset-0 bg-white dark:bg-[#0B0C10] flex flex-col animate-in fade-in duration-300">
                        {viewingHistoryConversation ? (
                            <div className="flex flex-col h-full">
                                <div className="p-3 border-b border-gray-100 dark:border-white/5 flex items-center gap-2 bg-white dark:bg-[#0B0C10] sticky top-0 z-10">
                                    <button onClick={() => setViewingHistoryConversation(null)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"><ArrowLeftIcon className="w-4 h-4 text-gray-600 dark:text-gray-300" /></button>
                                    <div><h3 className="font-bold text-sm text-gray-900 dark:text-white">{viewingHistoryConversation.agent}</h3><p className="text-[10px] text-gray-400">{viewingHistoryConversation.time}</p></div>
                                </div>
                                <div className="flex-1 overflow-y-auto p-4 scrollbar-thin space-y-2">
                                     {historyMessages.length === 0 ? ( <div className="flex justify-center items-center h-full"><div className="animate-spin w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full"></div></div> ) : ( historyMessages.map(m => <ChatMessage key={m.id} entry={m} avatarUrl={config.avatarUrl} isMinimal={isMinimal} />) )}
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col h-full">
                                <div className="p-4 border-b border-gray-100 dark:border-white/5"><h2 className="text-lg font-bold text-gray-900 dark:text-white">Previous Chats</h2></div>
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    {historyList.length === 0 && <p className="text-center text-gray-400 text-xs mt-10">No history found.</p>}
                                    {historyList.map((item) => (
                                        <div key={item.id} onClick={() => handleHistoryItemClick(item)} className="flex gap-3 cursor-pointer p-2 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-colors">
                                            <div className="w-10 h-10 rounded-full bg-[#6c2e08] flex items-center justify-center text-white shrink-0"><MessageSquareIcon className="w-5 h-5" /></div>
                                            <div className="flex-1 border-b border-gray-100 dark:border-white/5 pb-2">
                                                <div className="flex justify-between items-start mb-1"><h4 className="font-bold text-sm text-gray-900 dark:text-white">{item.agent}</h4><span className="text-[10px] text-gray-400">{item.time}</span></div>
                                                <p className="text-xs text-gray-500 line-clamp-2">{item.preview}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div className="h-16 bg-white dark:bg-[#0B0C10] border-t border-gray-100 dark:border-white/5 flex items-center justify-around shrink-0 z-20 relative">
                {visibleTabs.length > 0 && ( <div className="absolute top-0 h-0.5 bg-[#6c2e08] dark:bg-[#ff9f75] transition-all duration-300" style={{ width: `${100 / visibleTabs.length}%`, left: `${(visibleTabs.indexOf(activeTab)) * (100 / visibleTabs.length)}%` }}></div> )}
                {visibleTabs.map(tab => ( <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 h-full flex flex-col justify-center items-center gap-1 transition-colors ${activeTab === tab ? 'text-[#6c2e08] dark:text-[#ff9f75]' : 'text-gray-400 hover:text-gray-600'}`}>{tab === 'chat' && <MessageSquareIcon className="w-5 h-5" />}{tab === 'voice' && <VoiceBarIcon className="w-5 h-5" />}{tab === 'history' && <UserIcon className="w-5 h-5" />}<span className="text-[10px] font-bold capitalize">{tab}</span></button> ))}
            </div>
            <div className="bg-[#fcf8f5] dark:bg-[#15171c] py-2 text-center border-t border-gray-100 dark:border-white/5"><p className="text-[10px] text-gray-400 font-medium flex items-center justify-center gap-1">Powered by <span className="font-bold text-gray-600 dark:text-gray-300 flex items-center gap-0.5">⚡ CoReply</span></p></div>
        </div>
    );
};
export default ChatbotPreview;
