
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Captions, Minus } from 'lucide-react';
import { AssistantText } from './AssistantText';
import { ProductCards } from './ProductCards';
import { BookingReview, bookingFields, type BookingFields } from './BookingReview';
import { PreviewTheme, TranscriptEntry } from '../types';
import { useLiveChat } from '../hooks/useLiveChat';
import { MessageSquareIcon } from './icons/MessageSquareIcon.tsx';
import { useConfig } from '../context/ConfigContext';
import { SendIcon } from './icons/SendIcon.tsx';
import { supabase } from '../lib/supabase';
import { apiUrl } from '../lib/apiBase';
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
import { ClockIcon } from './icons/ClockIcon.tsx';
import { AlertTriangleIcon } from './icons/AlertTriangleIcon';
import { CalendarIcon } from './icons/CalendarIcon';
import { PlusIcon } from './icons/PlusIcon.tsx';
import { MaximizeIcon } from './icons/MaximizeIcon.tsx';
import GreetingPreview from './GreetingPreview';

type SharedPreviewSession = {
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

type SharedPreviewSessionSetter = (update: SharedPreviewSession | ((prev: SharedPreviewSession) => SharedPreviewSession)) => void;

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

const formatRelativeDate = (value: string) => {
    const target = new Date(value).getTime();
    const diffMs = target - Date.now();
    const diffMinutes = Math.round(diffMs / 60000);
    const absMinutes = Math.abs(diffMinutes);

    if (absMinutes < 1) return 'just now';
    if (absMinutes < 60) return `${Math.abs(diffMinutes)}m ago`;

    const diffHours = Math.round(diffMinutes / 60);
    if (Math.abs(diffHours) < 24) return `${Math.abs(diffHours)}h ago`;

    const diffDays = Math.round(diffHours / 24);
    if (Math.abs(diffDays) < 7) return `${Math.abs(diffDays)}d ago`;

    return new Date(value).toLocaleDateString();
};

const formatIsoDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const normalizeBookingDateInput = (raw?: string) => {
    const value = (raw || '').trim();
    if (!value) return '';
    const lower = value.toLowerCase();

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

    const dmySlash = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmySlash) return `${dmySlash[3]}-${dmySlash[2].padStart(2, '0')}-${dmySlash[1].padStart(2, '0')}`;

    const dmyDash = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (dmyDash) return `${dmyDash[3]}-${dmyDash[2].padStart(2, '0')}-${dmyDash[1].padStart(2, '0')}`;

    if (lower === 'today') return formatIsoDate(new Date());
    if (lower === 'tomorrow') {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return formatIsoDate(d);
    }

    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
        return formatIsoDate(parsed);
    }

    return '';
};

const normalizeBookingTimeInput = (raw?: string) => {
    const value = (raw || '').trim().replace(/[.,]$/, '');
    if (!value) return '';

    if (/^\d{2}:\d{2}$/.test(value)) return value;

    const hm = value.match(/^(\d{1,2}):(\d{2})$/);
    if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}`;

    const ampm = value.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
    if (ampm) {
        let h = parseInt(ampm[1], 10);
        const m = ampm[2] || '00';
        if (ampm[3].toLowerCase() === 'pm' && h < 12) h += 12;
        if (ampm[3].toLowerCase() === 'am' && h === 12) h = 0;
        return `${String(h).padStart(2, '0')}:${m}`;
    }

    return '';
};

const normalizePhone = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return '';
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return '';
    return digits;
};

const getConversationPreviewIdentity = (email: string, phone: string, name: string, address?: string) => ({
    email: email && !email.includes('@preview.local') ? email : undefined,
    phone: normalizePhone(phone) || undefined,
    name: name.trim() || 'Guest',
    address: (address || '').trim() || undefined,
});

const isRealEmail = (value: string) => value.includes('@') && !value.includes('@preview.local');

const bookingTool = {
    name: 'book_appointment',
    description: 'Call this to save a booking after you have confirmed: customer name, date, time, and location. Phone is optional.',
    parameters: {
        type: 'object',
        properties: {
            title: { type: 'string', description: 'Service or purpose of the appointment' },
            customer_name: { type: 'string', description: 'Full name of the customer' },
            phone: { type: 'string', description: 'Phone number of the customer (optional)' },
            date: { type: 'string', description: 'Date in YYYY-MM-DD format, e.g. 2026-04-14' },
            time: { type: 'string', description: 'Time in HH:MM 24h format, e.g. 17:00' },
            location: { type: 'string', description: 'Full address or meeting location' }
        },
        required: ['title', 'customer_name', 'date', 'time', 'location']
    }
};

const rescheduleTool = {
    name: 'reschedule_appointment',
    description: 'Call this to change an existing booking date/time after user confirmation.',
    parameters: {
        type: 'object',
        properties: {
            booking_id: { type: 'string', description: 'calendar_events.id or appointment_id (APT-xxxx)' },
            new_date: { type: 'string', description: 'New date in YYYY-MM-DD format, e.g. 2026-04-14' },
            new_time: { type: 'string', description: 'New time in HH:MM 24h format, e.g. 17:00' },
        },
        required: ['booking_id', 'new_date', 'new_time']
    }
};

const endCallTool = {
    name: 'end_call',
    description: 'Call this when the user wants to end the conversation. Provide a summary and any closing message.',
    parameters: {
        type: 'object',
        properties: {
            reason: { type: 'string', description: 'Brief reason why the call is ending (e.g. "user_requested", "appointment_booked", "issue_resolved")' },
            closing_message: { type: 'string', description: 'Optional closing message to show to the user' }
        },
        required: ['reason']
    }
};


const getNetworkFailureMessage = (err: unknown) => {
    const message = String((err as any)?.message || '').toLowerCase();
    const secureOrigin = typeof window !== 'undefined' && window.location.protocol === 'https:';
    if (message.includes('ai_provider_suspended') || message.includes('provider is unavailable') || message.includes('consumer_suspended')) {
        return 'AI is temporarily unavailable because the configured provider key is suspended. Please update the AI provider key, then retry.';
    }
    if (message.includes('ai_model_unavailable') || message.includes('model is no longer available')) {
        return 'The configured AI model is no longer available. Choose a supported model, then retry.';
    }
    if (message.includes('quota') || message.includes('429') || message.includes('too many requests') || message.includes('resource_exhausted') || message.includes('over capacity')) {
        return "I'm temporarily over capacity. Please try again in a moment.";
    }
    if (secureOrigin && (message.includes('failed to fetch') || message.includes('networkerror'))) {
        return 'Network/TLS Error: Could not reach AI endpoint securely. Your SSL certificate for this domain appears invalid or untrusted. Fix HTTPS certificate chain, then retry.';
    }
    return 'System Error: Failed to reach AI. Please retry.';
};

// ─────────────────────────────────────────────────────────
// SOCIAL CHANNEL PREVIEW MOCKUPS
// ─────────────────────────────────────────────────────────
const SocialChannelPreview: React.FC<{ channel: string; viewMode: string; mode: string }> = ({ channel, viewMode, mode }) => {
    const { config } = useConfig();
    const agentName = config.assistantName || 'Agent';
    const avatar = config.avatarUrl;
    const [input, setInput] = React.useState('');

    const getWrapperStyles = () => {
        if (mode === 'widget') return { width: '100%', height: '100%', minHeight: '100%', borderRadius: '20px', overflow: 'hidden' } as React.CSSProperties;
        if (viewMode === 'desktop') return { width: '100%', maxWidth: mode === 'builder' ? '100%' : undefined, height: mode === 'builder' ? '100%' : '100%', borderRadius: mode === 'builder' ? '20px' : '0' } as React.CSSProperties;
        const widths: Record<string, number> = { 'Minimal': 330, 'Compact': 375, 'Full': 420 };
        const heights: Record<string, number> = { 'Minimal': 560, 'Compact': 640, 'Full': 740 };
        const scale = config.mobileSize === 'Small' ? 0.9 : config.mobileSize === 'Large' ? 1.1 : 1;
        return {
            width: '100%',
            maxWidth: mode === 'builder' ? '100%' : '100vw',
            height: '100%',
            minHeight: '320px',
            borderRadius: '20px',
            overflow: 'hidden',
        } as React.CSSProperties;
    };

    const sampleConvo = [
        { from: 'agent', text: config.welcomeMessage || `Hi! I'm ${agentName}. How can I help you today? 😊` },
        { from: 'user', text: 'Hey! I have a question about your services.' },
        { from: 'agent', text: 'Of course! I\'d be happy to help. What would you like to know?' },
    ];

    if (channel === 'whatsapp') {
        return (
            <div style={getWrapperStyles()} className="flex flex-col shadow-2xl">
                {/* Status bar */}
                <div className="bg-[#075E54] px-4 pt-2 pb-0 flex items-center justify-between shrink-0">
                    <span className="text-white text-[10px] font-bold">9:41</span>
                    <span className="text-white text-[10px]">▐▐▐ WiFi 🔋</span>
                </div>
                {/* Header */}
                <div className="bg-[#075E54] px-3 py-2 flex items-center gap-3 shrink-0 shadow-md">
                    <button className="text-white p-1"><svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button>
                    <div className="relative">
                        <img src={avatar} className="w-9 h-9 rounded-full object-cover border-2 border-white/30" alt="agent" />
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-[#075E54]"></span>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-white text-[13px] font-bold leading-tight truncate">{agentName}</p>
                        <p className="text-green-200 text-[10px] leading-tight">online</p>
                    </div>
                    <div className="flex gap-4 text-white">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M17 10.5V7a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1v-3.5l4 4v-11l-4 4z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                    </div>
                </div>
                {/* Chat area */}
                <div className="flex-1 overflow-y-auto px-2 sm:px-3 py-2 sm:py-3 space-y-2" style={{ backgroundColor: '#E5DDD5', backgroundImage: 'radial-gradient(circle, rgba(164,148,126,0.28) 1.5px, transparent 1.5px)', backgroundSize: '18px 18px' }}>
                    <div className="text-center my-2"><span className="bg-[#DFE4E9] text-gray-600 text-[10px] font-bold px-3 py-1 rounded-full">TODAY</span></div>
                    {sampleConvo.map((msg, i) => (
                        <div key={i} className={`flex ${msg.from === 'agent' ? 'justify-start' : 'justify-end'}`}>
                            <div className={`max-w-[90vw] sm:max-w-[75%] px-2 sm:px-3 py-2 rounded-2xl shadow-sm text-sm sm:text-[12px] leading-snug ${
                                msg.from === 'agent'
                                    ? 'bg-white text-gray-800 rounded-tl-sm'
                                    : 'bg-[#DCF8C6] text-gray-800 rounded-tr-sm'
                            }`}>
                                {msg.text}
                                <span className="block text-right text-[10px] text-gray-400 mt-0.5">{i === 2 ? '9:41 ✓✓' : '9:40 ✓✓'}</span>
                            </div>
                        </div>
                    ))}
                </div>
                {/* Input bar */}
                <div className="bg-[#F0F0F0] px-1 sm:px-2 py-1.5 sm:py-2 flex items-center gap-1 sm:gap-2 shrink-0 sticky bottom-0 z-10">
                    <div className="flex-1 bg-white rounded-full flex items-center px-2 sm:px-4 py-2 gap-1 sm:gap-2 shadow-sm">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400 shrink-0"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm4.24 16L12 15.45 7.77 18l1.12-4.81-3.73-3.23 4.92-.42L12 5l1.92 4.53 4.92.42-3.73 3.23L16.23 18z"/></svg>
                        <input id="whatsappMessageInput" name="message" autoComplete="off" aria-label="WhatsApp message input" value={input} onChange={e => setInput(e.target.value)} placeholder="Message" className="flex-1 text-sm outline-none bg-transparent text-gray-700 min-h-[44px]" />
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400 shrink-0"><path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/></svg>
                    </div>
                    <button className="w-10 h-10 min-h-[44px] rounded-full bg-[#25D366] flex items-center justify-center shadow-md">
                        <svg viewBox="0 0 24 24" fill="white" className="w-5 h-5"><path d="M12 14c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-7 0h2c0 2.21 1.79 4 4 4v2c-3.31 0-6-2.69-6-6zm12 0c0 3.31-2.69 6-6 6v-2c2.21 0 4-1.79 4-4h2z"/></svg>
                    </button>
                </div>
            </div>
        );
    }

    if (channel === 'facebook') {
        return (
            <div style={getWrapperStyles()} className="flex flex-col shadow-2xl bg-white">
                <div className="px-4 pt-3 pb-2 flex items-center gap-3 border-b border-gray-100 shrink-0" style={{ background: 'linear-gradient(135deg, #0668E1 0%, #1877F2 100%)' }}>
                    <button className="text-white p-1"><svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button>
                    <div className="relative">
                        <img src={avatar} className="w-9 h-9 rounded-full object-cover border-2 border-white/50" alt="agent" />
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-blue-600"></span>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-white text-[13px] font-bold truncate">{agentName}</p>
                        <p className="text-blue-100 text-[10px]">Active now</p>
                    </div>
                    <div className="flex gap-3 text-white">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M17 10.5V7a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1v-3.5l4 4v-11l-4 4z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-white">
                    {sampleConvo.map((msg, i) => (
                        <div key={i} className={`flex items-end gap-2 ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {msg.from === 'agent' && <img src={avatar} className="w-6 h-6 rounded-full object-cover shrink-0" alt="agent" />}
                            <div className={`max-w-[70%] px-3.5 py-2.5 rounded-2xl text-[12px] leading-snug ${
                                msg.from === 'agent'
                                    ? 'bg-gray-100 text-gray-800 rounded-bl-sm'
                                    : 'text-white rounded-br-sm'
                            }`} style={msg.from === 'user' ? { background: 'linear-gradient(135deg,#0099FF,#1877F2)' } : {}}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                    <p className="text-[9px] text-gray-400 text-right pr-2">Seen · 9:41 AM</p>
                </div>
                <div className="px-3 py-2.5 flex items-center gap-2 border-t border-gray-100 bg-white shrink-0">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 36 36" fill="white" className="w-5 h-5"><path d="M15 13.41L20.59 19 15 24.59 16.41 26l7-7-7-7z"/></svg>
                    </div>
                    <div className="flex-1 bg-gray-100 rounded-full flex items-center px-4 py-2">
                        <input id="facebookMessageInput" name="message" autoComplete="off" aria-label="Facebook message input" value={input} onChange={e => setInput(e.target.value)} placeholder="Aa" className="flex-1 text-[12px] outline-none bg-transparent" />
                    </div>
                    <div className="flex gap-2 text-blue-500">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm4.24 16L12 15.45 7.77 18l1.12-4.81-3.73-3.23 4.92-.42L12 5l1.92 4.53 4.92.42-3.73 3.23L16.23 18z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>
                    </div>
                </div>
            </div>
        );
    }

    if (channel === 'instagram') {
        return (
            <div style={getWrapperStyles()} className="flex flex-col shadow-2xl bg-white dark:bg-black">
                <div className="px-4 pt-3 pb-2.5 flex items-center gap-3 border-b border-gray-200 dark:border-gray-800 shrink-0 bg-white dark:bg-black">
                    <button className="text-gray-900 dark:text-white p-1"><svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button>
                    <div className="relative">
                        <div className="p-0.5 rounded-full" style={{ background: 'linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)' }}>
                            <img src={avatar} className="w-8 h-8 rounded-full object-cover border-2 border-white dark:border-black" alt="agent" />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-gray-900 dark:text-white text-[13px] font-bold truncate">{agentName}</p>
                        <p className="text-gray-400 text-[10px]">Active now</p>
                    </div>
                    <div className="flex gap-4 text-gray-900 dark:text-white">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/></svg>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5"><path d="M17 10.5V7a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1v-3.5l4 4v-11l-4 4z"/></svg>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-6 space-y-3 bg-white dark:bg-black">
                    <div className="flex flex-col items-center my-4 gap-2">
                        <div className="p-1 rounded-full" style={{ background: 'linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)' }}>
                            <img src={avatar} className="w-16 h-16 rounded-full object-cover border-3 border-white dark:border-black" alt="agent" />
                        </div>
                        <p className="text-[13px] font-bold text-gray-900 dark:text-white">{agentName}</p>
                        <p className="text-[10px] text-gray-400">Instagram · Business</p>
                    </div>
                    {sampleConvo.map((msg, i) => (
                        <div key={i} className={`flex items-end gap-2 ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {msg.from === 'agent' && <img src={avatar} className="w-6 h-6 rounded-full object-cover shrink-0" alt="agent" />}
                            <div className={`max-w-[70%] px-3.5 py-2.5 rounded-[20px] text-[12px] leading-snug ${
                                msg.from === 'agent'
                                    ? 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-white rounded-bl-sm'
                                    : 'text-white rounded-br-sm'
                            }`} style={msg.from === 'user' ? { background: 'linear-gradient(135deg,#833ab4,#fd1d1d,#fcb045)' } : {}}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="px-3 py-2.5 flex items-center gap-2 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-black shrink-0">
                    <div className="flex-1 rounded-full border border-gray-300 dark:border-gray-700 flex items-center px-4 py-2 gap-2">
                        <input id="instagramMessageInput" name="message" autoComplete="off" aria-label="Instagram message input" value={input} onChange={e => setInput(e.target.value)} placeholder="Message..." className="flex-1 text-[12px] outline-none bg-transparent text-gray-900 dark:text-white" />
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-gray-400"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                    </div>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-6 h-6 text-gray-500"><path d="M14.5 10c-.83 0-1.5-.67-1.5-1.5v-5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5z"/><path d="M20.5 10H19V8.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M9.5 14c.83 0 1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5S8 21.33 8 20.5v-5c0-.83.67-1.5 1.5-1.5z"/><path d="M3.5 14H5v1.5c0 .83-.67 1.5-1.5 1.5S2 16.33 2 15.5 2.67 14 3.5 14z"/><path d="M14 14.5c0-.83.67-1.5 1.5-1.5h5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-5c-.83 0-1.5-.67-1.5-1.5z"/><path d="M15.5 19H14v1.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5-.67-1.5-1.5-1.5z"/><path d="M10 9.5C10 8.67 9.33 8 8.5 8h-5C2.67 8 2 8.67 2 9.5S2.67 11 3.5 11h5c.83 0 1.5-.67 1.5-1.5z"/><path d="M8.5 5H10V3.5C10 2.67 9.33 2 8.5 2S7 2.67 7 3.5 7.67 5 8.5 5z"/></svg>
                    <svg viewBox="0 0 24 24" fill="none" stroke="url(#igGrad)" strokeWidth="2" className="w-6 h-6">
                        <defs><linearGradient id="igGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#833ab4"/><stop offset="100%" stopColor="#fcb045"/></linearGradient></defs>
                        <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" stroke="url(#igGrad)"/>
                    </svg>
                </div>
            </div>
        );
    }

    if (channel === 'telegram') {
        return (
            <div style={getWrapperStyles()} className="flex flex-col shadow-2xl">
                <div className="bg-[#2AABEE] px-4 pt-3 pb-3 flex items-center gap-3 shrink-0 shadow-md">
                    <button className="text-white p-1"><svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button>
                    <div className="relative">
                        <img src={avatar} className="w-9 h-9 rounded-full object-cover" alt="agent" />
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-[#2AABEE]"></span>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-white text-[13px] font-bold truncate">{agentName}</p>
                        <p className="text-blue-100 text-[10px]">online</p>
                    </div>
                    <div className="flex gap-3 text-white">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/></svg>
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-[#F0F0F0] dark:bg-[#212121]">
                    <div className="text-center my-2"><span className="bg-white/60 dark:bg-black/30 text-gray-600 dark:text-gray-300 text-[10px] font-bold px-3 py-1 rounded-full">Today</span></div>
                    {sampleConvo.map((msg, i) => (
                        <div key={i} className={`flex ${msg.from === 'agent' ? 'justify-start' : 'justify-end'}`}>
                            <div className={`max-w-[75%] px-3.5 py-2.5 text-[12px] leading-snug shadow-sm ${
                                msg.from === 'agent'
                                    ? 'bg-white dark:bg-[#333] text-gray-800 dark:text-white rounded-2xl rounded-tl-sm'
                                    : 'text-white rounded-2xl rounded-tr-sm'
                            }`} style={msg.from === 'user' ? { background: 'linear-gradient(135deg,#2AABEE,#229ED9)' } : {}}>
                                {msg.text}
                                <span className="block text-right text-[9px] mt-0.5" style={{ color: msg.from === 'user' ? 'rgba(255,255,255,0.7)' : '#999' }}>9:41</span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="bg-white dark:bg-[#212121] border-t border-gray-200 dark:border-gray-700 px-2 py-2 flex items-center gap-2 shrink-0">
                    <button className="p-2 text-[#2AABEE]"><svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/></svg></button>
                    <div className="flex-1 bg-gray-100 dark:bg-[#333] rounded-full flex items-center px-4 py-2.5">
                        <input id="telegramMessageInput" name="message" autoComplete="off" aria-label="Telegram message input" value={input} onChange={e => setInput(e.target.value)} placeholder="Message" className="flex-1 text-[12px] outline-none bg-transparent text-gray-800 dark:text-white" />
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-gray-400"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm4.24 16L12 15.45 7.77 18l1.12-4.81-3.73-3.23 4.92-.42L12 5l1.92 4.53 4.92.42-3.73 3.23L16.23 18z"/></svg>
                    </div>
                    <button className="w-9 h-9 rounded-full bg-[#2AABEE] flex items-center justify-center shadow-md">
                        <svg viewBox="0 0 24 24" fill="white" className="w-4 h-4"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>
                    </button>
                </div>
            </div>
        );
    }

    if (channel === 'tiktok') {
        return (
            <div style={{ ...getWrapperStyles(), background: '#000' }} className="flex flex-col shadow-2xl">
                {/* Video section */}
                <div className="relative flex-1 min-h-0 bg-black overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60"></div>
                    {/* Fake video bg */}
                    <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%)' }}></div>
                    {/* Username top-left */}
                    <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
                        <span className="text-white font-bold text-[13px]">@{agentName.toLowerCase().replace(/\s/g,'_')}</span>
                    </div>
                    {/* Right icons */}
                    <div className="absolute right-3 top-16 flex flex-col items-center gap-5 z-10">
                        <div className="flex flex-col items-center gap-1">
                            <div className="p-0.5 rounded-full" style={{ background: 'linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366)' }}>
                                <img src={avatar} className="w-10 h-10 rounded-full border-2 border-black object-cover" alt="agent" />
                            </div>
                            <div className="w-4 h-4 rounded-full bg-[#FE2C55] flex items-center justify-center -mt-2"><svg viewBox="0 0 24 24" fill="white" className="w-2.5 h-2.5"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/></svg></div>
                        </div>
                        {[{icon:'❤️',count:'24.3K'},{icon:'💬',count:'1,204'},{icon:'🔖',count:'8.1K'},{icon:'↗️',count:'Share'}].map(item => (
                            <div key={item.count} className="flex flex-col items-center gap-0.5">
                                <span className="text-2xl leading-none">{item.icon}</span>
                                <span className="text-white text-[9px] font-bold">{item.count}</span>
                            </div>
                        ))}
                    </div>
                    {/* Bottom info */}
                    <div className="absolute bottom-4 left-4 right-14 z-10">
                        <p className="text-white font-black text-[13px]">@{agentName.toLowerCase().replace(/\s/g,'_')}</p>
                        <p className="text-white/80 text-[11px] mt-1 line-clamp-2">{config.welcomeMessage || `AI-powered 24/7 support — ask me anything! 🤖✨`}</p>
                        <div className="flex items-center gap-2 mt-2">
                            <div className="w-4 h-4 rounded-full bg-white/20 border border-white/40"></div>
                            <span className="text-white/70 text-[10px]">Original Sound — {agentName}</span>
                        </div>
                    </div>
                </div>
                {/* Comments section */}
                <div className="bg-[#1A1A1A] flex-none" style={{ maxHeight: '45%' }}>
                    <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                        <span className="text-white font-bold text-[13px]">Comments 1,204</span>
                        <svg viewBox="0 0 24 24" fill="white" className="w-5 h-5"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                    </div>
                    <div className="px-4 py-3 space-y-3 overflow-y-auto" style={{ maxHeight: '200px' }}>
                        {[{u:'user1',t:'This is so helpful! 🔥',likes:132},{u:'user2',t:config.welcomeMessage||'Amazing AI agent!',likes:87},{u:'user3',t:'Replying to all comments 💯',likes:45}].map(c=>(
                            <div key={c.u} className="flex items-start gap-2">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-pink-500 to-purple-500 shrink-0"></div>
                                <div className="flex-1">
                                    <span className="text-gray-400 text-[10px] font-bold">{c.u} </span>
                                    <span className="text-white text-[11px]">{c.t}</span>
                                    <div className="flex items-center gap-3 mt-1">
                                        <span className="text-gray-500 text-[9px]">2h</span>
                                        <span className="text-gray-500 text-[9px]">Reply</span>
                                        <span className="text-gray-400 text-[9px]">{c.likes} ❤️</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="px-4 py-2.5 flex items-center gap-2 border-t border-white/10">
                        <img src={avatar} className="w-7 h-7 rounded-full object-cover shrink-0" alt="agent" />
                        <div className="flex-1 bg-[#333] rounded-full px-4 py-2 text-[11px] text-gray-400">
                            <input id="tiktokCommentInput" name="comment" autoComplete="off" aria-label="TikTok comment input" value={input} onChange={e=>setInput(e.target.value)} placeholder="Add comment..." className="w-full bg-transparent outline-none text-white" />
                        </div>
                        <span className="text-[18px] leading-none">{input ? '🔴' : '❤️'}</span>
                    </div>
                </div>
            </div>
        );
    }

    if (channel === 'email') {
        const emails = [
            { from: 'customer@example.com', subject: 'Question about your service', preview: 'Hi, I wanted to ask...', time: '9:41 AM', unread: true },
            { from: 'john.smith@gmail.com', subject: 'Booking Confirmation', preview: 'I would like to confirm...', time: 'Yesterday', unread: false },
            { from: 'info@company.com', subject: 'Re: Support Request', preview: 'Thank you for reaching out.', time: 'Mon', unread: false },
        ];
        return (
            <div style={getWrapperStyles()} className="flex flex-col shadow-2xl bg-white dark:bg-[#1C1C1E]">
                {/* Email app header */}
                <div className="px-4 pt-3 pb-2.5 flex items-center justify-between border-b border-gray-200 dark:border-gray-700 shrink-0 bg-white dark:bg-[#1C1C1E]">
                    <div>
                        <p className="text-[11px] text-gray-400 uppercase tracking-widest font-bold">Inbox</p>
                        <p className="text-[18px] font-black text-gray-900 dark:text-white">{agentName}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-primary-600"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        </div>
                        <img src={avatar} className="w-8 h-8 rounded-full object-cover" alt="agent" />
                    </div>
                </div>
                {/* Filter chips */}
                <div className="flex gap-2 px-4 py-2.5 overflow-x-auto shrink-0 border-b border-gray-100 dark:border-gray-700 scrollbar-hide">
                    {['All Mail','Unread','Starred','Sent'].map((f,i)=>(
                        <span key={f} className={`text-[10px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap ${
                            i===0?'bg-primary-600 text-white':'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                        }`}>{f}</span>
                    ))}
                </div>
                {/* Email list */}
                <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/50">
                    {emails.map((email, i) => (
                        <div key={i} className={`px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-white/[0.02] cursor-pointer ${email.unread ? 'bg-primary-50/40 dark:bg-indigo-950/20' : ''}`}>
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center shrink-0 text-white font-black text-sm">
                                {email.from[0].toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-center mb-0.5">
                                    <p className={`text-[12px] truncate max-w-[140px] ${email.unread ? 'font-black text-gray-900 dark:text-white' : 'font-medium text-gray-600 dark:text-gray-300'}`}>{email.from}</p>
                                    <span className="text-[9px] text-gray-400 shrink-0 ml-2">{email.time}</span>
                                </div>
                                <p className={`text-[11px] truncate ${email.unread ? 'font-bold text-gray-800 dark:text-gray-100' : 'text-gray-600 dark:text-gray-400'}`}>{email.subject}</p>
                                <p className="text-[10px] text-gray-400 truncate">{email.preview}</p>
                            </div>
                            {email.unread && <div className="w-2 h-2 rounded-full bg-primary-600 mt-1.5 shrink-0"></div>}
                        </div>
                    ))}
                </div>
                {/* Compose button */}
                <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex justify-end shrink-0 bg-white dark:bg-[#1C1C1E]">
                    <button className="flex items-center gap-2 bg-primary-600 text-white px-5 py-2.5 rounded-full text-[11px] font-black shadow-lg">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                        Compose
                    </button>
                </div>
            </div>
        );
    }

    if (channel === 'voice') {
        return (
            <div className="flex flex-col shadow-2xl overflow-hidden" style={{ ...getWrapperStyles(), background: 'linear-gradient(160deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%)' }}>
                {/* Status bar */}
                <div className="px-5 pt-3 pb-1 flex items-center justify-between shrink-0">
                    <span className="text-white/70 text-[10px] font-bold">9:41</span>
                    <span className="text-white/50 text-[10px]">▌▌▌ WiFi 🔋</span>
                </div>

                {/* Call label */}
                <div className="text-center pt-6 pb-2 shrink-0">
                    <p className="text-white/60 text-[11px] font-bold uppercase tracking-[0.25em]">AI Voice Call</p>
                </div>

                {/* Agent identity */}
                <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8">
                    {/* Pulsing avatar rings */}
                    <div className="relative flex items-center justify-center">
                        <div className="absolute w-36 h-36 rounded-full bg-primary-500/10 animate-ping" style={{ animationDuration: '2s' }}></div>
                        <div className="absolute w-28 h-28 rounded-full bg-primary-500/20 animate-ping" style={{ animationDuration: '2s', animationDelay: '0.5s' }}></div>
                        <img
                            src={avatar}
                            alt={agentName}
                            className="w-24 h-24 rounded-full object-cover border-4 border-white/20 shadow-2xl relative z-10"
                        />
                    </div>

                    <div className="text-center">
                        <h2 className="text-white text-2xl font-black tracking-tight">{agentName}</h2>
                        <p className="text-white/50 text-[11px] font-bold mt-1 uppercase tracking-widest">{config.role || 'AI Support Specialist'}</p>
                        {/* Animated "calling" dots */}
                        <div className="flex items-center justify-center gap-1.5 mt-3">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-bounce" style={{ animationDelay: '0ms' }}></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-bounce" style={{ animationDelay: '150ms' }}></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            <span className="text-green-400 text-[10px] font-bold ml-1 uppercase tracking-widest">Calling…</span>
                        </div>
                    </div>

                    {/* Call info pill */}
                    <div className="bg-white/5 border border-white/10 rounded-2xl px-5 py-3 flex items-center gap-3 w-full max-w-[220px]">
                        <div className="w-7 h-7 rounded-full bg-green-500/20 flex items-center justify-center shrink-0">
                            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-green-400">
                                <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/>
                            </svg>
                        </div>
                        <div>
                            <p className="text-white/40 text-[9px] font-bold uppercase tracking-widest">Powered by</p>
                            <p className="text-white text-[11px] font-black">Gemini Voice AI</p>
                        </div>
                    </div>
                </div>

                {/* Call controls */}
                <div className="px-8 pb-10 pt-4 shrink-0">
                    <div className="flex items-center justify-center gap-6 mb-6">
                        {/* Mute */}
                        <div className="flex flex-col items-center gap-1.5">
                            <button className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center active:scale-95 transition-all hover:bg-white/20">
                                <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-white">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5z"/>
                                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
                                </svg>
                            </button>
                            <span className="text-white/50 text-[9px] font-bold uppercase tracking-wider">Mute</span>
                        </div>
                        {/* Speaker */}
                        <div className="flex flex-col items-center gap-1.5">
                            <button className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center active:scale-95 transition-all hover:bg-white/20">
                                <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-white">
                                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                                </svg>
                            </button>
                            <span className="text-white/50 text-[9px] font-bold uppercase tracking-wider">Speaker</span>
                        </div>
                        {/* Keypad */}
                        <div className="flex flex-col items-center gap-1.5">
                            <button className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center active:scale-95 transition-all hover:bg-white/20">
                                <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-white">
                                    <circle cx="6" cy="6" r="1.5"/><circle cx="12" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.5"/>
                                    <circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>
                                    <circle cx="6" cy="18" r="1.5"/><circle cx="12" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/>
                                </svg>
                            </button>
                            <span className="text-white/50 text-[9px] font-bold uppercase tracking-wider">Keypad</span>
                        </div>
                    </div>

                    {/* End call */}
                    <div className="flex justify-center">
                        <div className="flex flex-col items-center gap-2">
                            <button className="w-16 h-16 rounded-full flex items-center justify-center shadow-2xl active:scale-95 transition-all" style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)' }}>
                                <svg viewBox="0 0 24 24" fill="white" className="w-7 h-7 rotate-[135deg]">
                                    <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/>
                                </svg>
                            </button>
                            <span className="text-red-400 text-[9px] font-bold uppercase tracking-wider">End Call</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Generic / unknown custom channel
    return (
        <div style={getWrapperStyles()} className="flex flex-col shadow-2xl bg-white dark:bg-[#0F1115]">
            <div className="px-4 py-3 flex items-center gap-3 border-b border-gray-100 dark:border-white/5 shrink-0" style={{ backgroundColor: config.headerColor }}>
                <div className="relative">
                    <img src={avatar} className="w-9 h-9 rounded-full object-cover border-2 border-white/30" alt="agent" />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-white/50"></span>
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-white text-[13px] font-bold truncate">{agentName}</p>
                    <p className="text-white/70 text-[10px] capitalize">{channel} · Active</p>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50 dark:bg-[#0F1115]">
                {sampleConvo.map((msg, i) => (
                    <div key={i} className={`flex ${msg.from === 'agent' ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-[12px] leading-snug shadow-sm ${
                            msg.from === 'agent'
                                ? 'bg-white dark:bg-gray-800 text-gray-800 dark:text-white'
                                : 'text-white'
                        }`} style={msg.from === 'user' ? { backgroundColor: config.headerColor } : {}}>
                            {msg.text}
                        </div>
                    </div>
                ))}
            </div>
            <div className="px-3 py-2.5 flex items-center gap-2 border-t border-gray-100 dark:border-white/5 bg-white dark:bg-[#0F1115] shrink-0">
                <div className="flex-1 bg-gray-100 dark:bg-white/5 rounded-full flex items-center px-4 py-2.5">
                    <input id="smsMessageInput" name="message" autoComplete="off" aria-label="SMS message input" value={input} onChange={e => setInput(e.target.value)} placeholder="Message..." className="flex-1 text-[12px] outline-none bg-transparent text-gray-800 dark:text-white" />
                </div>
                <button className="w-9 h-9 rounded-full flex items-center justify-center shadow-md" style={{ backgroundColor: config.headerColor }}>
                    <svg viewBox="0 0 24 24" fill="white" className="w-4 h-4"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>
                </button>
            </div>
        </div>
    );
};

const ChatbotPreview: React.FC<any> = ({ channel = 'web', viewMode = 'mobile', agentId, workspaceId, onMinimize, isMinimized, mode = 'builder', onBookingClick, onGreetingVisibilityChange, onMinimizedCallChange, previewSession, setPreviewSession }) => {
    const { config } = useConfig();
    const isBuilderPreview = mode === 'builder';
    const previewTheme = (config.previewTheme || 'coreply') as PreviewTheme;
    const isJotformTheme = previewTheme === 'style2' || previewTheme === 'jotform';
    const isStyle3Theme = previewTheme === 'style3';
    const accentColor = config.headerColor || '#006ED5';
    const [booking, setBooking] = useState<BookingFields | null>(null);
    const [productSearch, setProductSearch] = useState<string | null>(null);
    const followChat = useRef(true);
    const visitorKey = (field: string) => `coreply:${workspaceId}:${agentId}:${field}`;

    // Debug logging for launcher position
    useEffect(() => {
        console.log('[ChatbotPreview] Config loaded:', {
            agentId,
            launcherPosition: config.launcherPosition,
            layout: config.layout,
            assistantName: config.assistantName,
            mode,
            channel
        });
    }, [config.launcherPosition, config.layout, config.assistantName, agentId, mode, channel]);

    const [localMessages, setLocalMessages] = useState<TranscriptEntry[]>([]);
    const [localInputValue, setLocalInputValue] = useState('');
    const [activeTab, setActiveTab] = useState<'chat' | 'voice' | 'history' | 'bookings'>('chat');

    // If the currently active tab gets disabled by the builder, switch to the next enabled one
    useEffect(() => {
        if (activeTab === 'chat' && config.enableChat === false) {
            if (config.enableVoice !== false) setActiveTab('voice');
            else setActiveTab('bookings');
        }
        if (activeTab === 'voice' && config.enableVoice === false) {
            if (config.enableChat !== false) setActiveTab('chat');
            else setActiveTab('bookings');
        }
        if (activeTab === 'history' && config.enableHistory === false) {
            setActiveTab('bookings');
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [config.enableChat, config.enableVoice, config.enableHistory]);
    const [isTyping, setIsTyping] = useState(false);
    const [isCCEnabled, setIsCCEnabled] = useState(false);
    const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
    const [attachedFile, setAttachedFile] = useState<{ name: string; dataUrl: string; type: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    
    const [localIsFormSubmitted, setLocalIsFormSubmitted] = useState(false);
    const [localGuestName, setLocalGuestName] = useState('');
    const [localGuestEmail, setLocalGuestEmail] = useState('');
    const [localGuestPhone, setLocalGuestPhone] = useState('');
    const shouldSkipDemoWrite = () => {
        if ((import.meta as any).env?.DEV) return false;
        if (!workspaceId) return false;
        try { return String(workspaceId).startsWith('mock-'); } catch { return false; }
    };
    const [localGuestAddress, setLocalGuestAddress] = useState('');
    const [localActiveConversationId, setLocalActiveConversationId] = useState<string | null>(null);

    const [localHistoryList, setLocalHistoryList] = useState<any[]>([]);
    const [bookingList, setBookingList] = useState<any[]>([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const voiceTranscriptEndRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const activeConvIdRef = useRef<string | null>(null);
    const guestEmailRef = useRef<string>('');
    const hasStartedRef = useRef<boolean>(false);

    const sharedPreviewSession = previewSession as SharedPreviewSession | undefined;
    const sharedPreviewSessionSetter = setPreviewSession as SharedPreviewSessionSetter | undefined;
    const updateSharedPreviewSession = <K extends keyof SharedPreviewSession>(
        key: K,
        value: React.SetStateAction<SharedPreviewSession[K]>
    ) => {
        if (!sharedPreviewSessionSetter) return;
        sharedPreviewSessionSetter((prev) => ({
            ...prev,
            [key]: typeof value === 'function'
                ? (value as (prevValue: SharedPreviewSession[K]) => SharedPreviewSession[K])(prev[key])
                : value,
        }));
    };

    const messages = sharedPreviewSession ? sharedPreviewSession.messages : localMessages;
    const setMessages: React.Dispatch<React.SetStateAction<TranscriptEntry[]>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('messages', value)
        : setLocalMessages;
    const inputValue = sharedPreviewSession ? sharedPreviewSession.inputValue : localInputValue;
    const setInputValue: React.Dispatch<React.SetStateAction<string>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('inputValue', value)
        : setLocalInputValue;
    const isFormSubmitted = sharedPreviewSession ? sharedPreviewSession.isFormSubmitted : localIsFormSubmitted;
    const setIsFormSubmitted: React.Dispatch<React.SetStateAction<boolean>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('isFormSubmitted', value)
        : setLocalIsFormSubmitted;
    const guestName = sharedPreviewSession ? sharedPreviewSession.guestName : localGuestName;
    const setGuestName: React.Dispatch<React.SetStateAction<string>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('guestName', value)
        : setLocalGuestName;
    const guestEmail = sharedPreviewSession ? sharedPreviewSession.guestEmail : localGuestEmail;
    const setGuestEmail: React.Dispatch<React.SetStateAction<string>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('guestEmail', value)
        : setLocalGuestEmail;
    const guestPhone = sharedPreviewSession ? sharedPreviewSession.guestPhone : localGuestPhone;
    const setGuestPhone: React.Dispatch<React.SetStateAction<string>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('guestPhone', value)
        : setLocalGuestPhone;
    const guestAddress = sharedPreviewSession ? sharedPreviewSession.guestAddress : localGuestAddress;
    const setGuestAddress: React.Dispatch<React.SetStateAction<string>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('guestAddress', value)
        : setLocalGuestAddress;
    const activeConversationId = sharedPreviewSession ? sharedPreviewSession.activeConversationId : localActiveConversationId;
    const setActiveConversationId: React.Dispatch<React.SetStateAction<string | null>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('activeConversationId', value)
        : setLocalActiveConversationId;
    const historyList = sharedPreviewSession ? sharedPreviewSession.historyList : localHistoryList;
    const setHistoryList: React.Dispatch<React.SetStateAction<any[]>> = sharedPreviewSession
        ? (value) => updateSharedPreviewSession('historyList', value)
        : setLocalHistoryList;

    useEffect(() => {
        activeConvIdRef.current = activeConversationId;
    }, [activeConversationId]);

    useEffect(() => {
        guestEmailRef.current = guestEmail || '';
    }, [guestEmail]);

    useEffect(() => {
        hasStartedRef.current = isFormSubmitted;
    }, [isFormSubmitted]);

    useEffect(() => {
        // Guard: only auto-start once per component mount
        if (hasStartedRef.current) return;
        if (isBuilderPreview) {
            if (!config.enablePreChat) {
                hasStartedRef.current = true;
                setIsFormSubmitted(true);
            }
            return;
        }
        const savedEmail = sessionStorage.getItem(visitorKey('email'));
        const savedPhone = sessionStorage.getItem(visitorKey('phone'));
        const savedName = sessionStorage.getItem(visitorKey('name'));
        const savedAddress = sessionStorage.getItem(visitorKey('address'));
        const savedConversationId = sessionStorage.getItem(visitorKey('conversation'));
        const hasRealEmail = savedEmail && !savedEmail.includes('@preview.local');
        if (savedConversationId) {
            setActiveConversationId(savedConversationId);
            activeConvIdRef.current = savedConversationId;
        }
        if (savedName && (hasRealEmail || savedPhone)) {
            hasStartedRef.current = true;
            if (hasRealEmail) { setGuestEmail(savedEmail!); guestEmailRef.current = savedEmail!; }
            if (savedPhone) setGuestPhone(savedPhone);
            if (savedAddress) setGuestAddress(savedAddress);
            setGuestName(savedName);
            handleStartConversation(hasRealEmail ? savedEmail! : undefined, savedName, savedAddress || undefined, savedPhone || undefined);
        } else if (!config.enablePreChat) {
            // No pre-chat form required — auto-start with a guest identity
            hasStartedRef.current = true;
            handleStartConversation();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

    useEffect(() => {
        if (isBuilderPreview) return;
        if (activeConversationId) {
            sessionStorage.setItem(visitorKey('conversation'), activeConversationId);
        } else {
            sessionStorage.removeItem(visitorKey('conversation'));
        }
    }, [activeConversationId, isBuilderPreview]);

    const fetchHistory = async () => {
        const normalizedPhone = normalizePhone(guestPhone);
        const normalizedEmail = guestEmail.toLowerCase().trim();
        if (!workspaceId || (!normalizedPhone && !normalizedEmail && !activeConversationId)) return;
        setIsLoadingHistory(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (isBuilderPreview || mode === 'widget' || !session?.access_token) {
                const response = await fetch(apiUrl('/api/public/conversation/history'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        workspace_id: workspaceId,
                        conversation_id: activeConversationId,
                        phone: normalizedPhone || null,
                        email: normalizedEmail || null,
                    }),
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(payload.error || 'Could not load history');
                setHistoryList(Array.isArray(payload.conversations) ? payload.conversations : []);
                setBookingList(Array.isArray(payload.bookings) ? payload.bookings : []);
                return;
            }

            let query = supabase
                .from('inbox_conversations')
                .select('*, calendar_events(*)')
                .eq('workspace_id', workspaceId)
                .order('updated_at', { ascending: false });

            if (normalizedPhone) {
                query = query.eq('phone', normalizedPhone);
            } else if (normalizedEmail) {
                query = query.eq('email', normalizedEmail);
            } else if (activeConversationId) {
                query = query.eq('id', activeConversationId);
            }

            const { data } = await query;

            // If we only resolved one active conversation by id, expand to related history.
            if ((!normalizedPhone && !normalizedEmail) && activeConversationId && data && data.length === 1) {
                const conv = data[0] as any;
                const convPhone = normalizePhone(conv.phone || '');
                const convEmail = String(conv.email || '').toLowerCase().trim();

                if (convPhone || convEmail) {
                    let relatedQuery = supabase
                        .from('inbox_conversations')
                        .select('*, calendar_events(*)')
                        .eq('workspace_id', workspaceId)
                        .order('updated_at', { ascending: false });

                    if (convPhone) relatedQuery = relatedQuery.eq('phone', convPhone);
                    else relatedQuery = relatedQuery.eq('email', convEmail);

                    const { data: relatedData } = await relatedQuery;
                    if (relatedData) {
                        setHistoryList(relatedData);
                        return;
                    }
                }
            }

            if (data) {
                setHistoryList(data);

                // Bookings list should not rely only on nested relation; fetch directly as well.
                const conversationIds = data.map((d: any) => d.id).filter(Boolean);
                let bookingQuery = supabase
                    .from('calendar_events')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .order('created_at', { ascending: false })
                    .limit(50);

                if (conversationIds.length > 0) {
                    bookingQuery = bookingQuery.in('conversation_id', conversationIds);
                } else if (normalizedPhone) {
                    bookingQuery = bookingQuery.eq('customer_phone', normalizedPhone);
                }

                const { data: directBookings } = await bookingQuery;
                setBookingList(directBookings || []);
            }
        } catch (e) {
            console.error('[ChatbotPreview] fetchHistory error:', e);
        } finally { setIsLoadingHistory(false); }
    };

    useEffect(() => {
        if ((activeTab === 'history' || activeTab === 'bookings') && (guestEmail || guestPhone || activeConversationId)) fetchHistory();
    }, [activeTab, guestEmail, guestPhone, activeConversationId]);

    useEffect(() => {
        if (mode !== 'widget' || (activeTab !== 'history' && activeTab !== 'bookings')) return;
        let cancelled = false;
        const loadPublicWidgetHistory = async () => {
            const phone = normalizePhone(guestPhone);
            const email = guestEmail.toLowerCase().trim();
            if (!workspaceId || (!phone && !email && !activeConversationId)) return;
            try {
                const response = await fetch(apiUrl('/api/public/conversation/history'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        workspace_id: workspaceId,
                        conversation_id: activeConversationId,
                        phone: phone || null,
                        email: email || null,
                    }),
                });
                const payload = await response.json().catch(() => ({}));
                if (cancelled || !response.ok) return;
                setHistoryList(Array.isArray(payload.conversations) ? payload.conversations : []);
                setBookingList(Array.isArray(payload.bookings) ? payload.bookings : []);
            } catch (error) {
                console.error('[ChatbotPreview] public tab history refresh error:', error);
            }
        };
        void loadPublicWidgetHistory();
        const interval = window.setInterval(loadPublicWidgetHistory, 3000);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [activeTab, activeConversationId, guestEmail, guestPhone, workspaceId, mode]);

    const loadConversationMessages = async (conversationId: string) => {
        const { data: { session } } = await supabase.auth.getSession();
        if (isBuilderPreview || mode === 'widget' || !session?.access_token) {
            const response = await fetch(apiUrl('/api/public/conversation/messages'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    workspace_id: workspaceId,
                    conversation_id: conversationId,
                }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || 'Could not load conversation');
            const msgs = Array.isArray(payload.messages) ? payload.messages : [];
            setMessages(msgs.map((m: any) => ({
                id: m.id,
                role: m.role === 'user' ? 'user' : 'assistant',
                text: m.content,
                timestamp: new Date(m.created_at).getTime(),
            })));
            return;
        }

        const { data: msgs, error } = await supabase
            .from('inbox_messages')
            .select('*')
            .eq('conversation_id', conversationId)
            .order('created_at', { ascending: true })
            .limit(100);

        if (error) throw error;
        if (msgs) {
            setMessages(msgs.map(m => ({
                id: m.id,
                role: m.role === 'user' ? 'user' : 'assistant',
                text: m.content,
                timestamp: new Date(m.created_at).getTime(),
            })));
        }
    };

    const openHistoryConversation = async (item: any) => {
        try {
            const convId = String(item?.id || '');
            if (!convId) return;
            setActiveConversationId(convId);
            activeConvIdRef.current = convId;

            const identity = {
                name: String(item.contact_name || ''), email: String(item.email || ''),
                phone: normalizePhone(String(item.phone || '')) || '', address: String(item.location || ''),
            };
            setGuestName(identity.name);
            setGuestEmail(identity.email);
            guestEmailRef.current = identity.email;
            setGuestPhone(identity.phone);
            setGuestAddress(identity.address);
            for (const [key, value] of Object.entries(identity)) sessionStorage.setItem(visitorKey(key), value);

            await loadConversationMessages(convId);
            setActiveTab('chat');
        } catch (err) {
            console.error('[ChatbotPreview] openHistoryConversation error:', err);
        }
    };

    const handleSaveMessage = async (role: 'user' | 'assistant', text: string) => {
        const msgId = safeUUID();
        const newMessage = { id: msgId, role, text, timestamp: Date.now() };
        
        // Optimistic UI
        setMessages(prev => [...prev, newMessage]);
        if (isBuilderPreview) {
            let currentConvId = activeConvIdRef.current;
            if (!currentConvId) {
                currentConvId = await ensureConversationExists();
            }
            if (currentConvId && !currentConvId.startsWith('mock-conv-')) {
                try {
                    await fetch(apiUrl('/api/public/conversation/message'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            workspace_id: workspaceId,
                            agent_id: agentId,
                            conversation_id: currentConvId,
                            role: role === 'user' ? 'user' : 'agent',
                            content: text,
                        }),
                    });
                } catch (e) {
                    console.error('Builder preview history persist error:', e);
                }
            }
            return newMessage;
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (isBuilderPreview || mode === 'widget' || !session?.access_token) {
            let currentConvId = activeConvIdRef.current;
            if (!currentConvId) {
                currentConvId = await ensureConversationExists();
            }
            if (currentConvId && !currentConvId.startsWith('mock-conv-')) {
                try {
                    await fetch(apiUrl('/api/public/conversation/message'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            workspace_id: workspaceId,
                            agent_id: agentId,
                            conversation_id: currentConvId,
                            role: role === 'user' ? 'user' : 'agent',
                            content: text,
                        }),
                    });
                } catch (e) {
                    console.error('Public history persist error:', e);
                }
            }
            return newMessage;
        }
        
        let currentConvId = activeConvIdRef.current;
        if (currentConvId) {
            try {
                if (!shouldSkipDemoWrite()) {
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
                } else {
                    console.warn('Skipping message persist for demo workspace in non-DEV environment.');
                }
            } catch (e) {
                console.error("Persist Error:", e);
            }
        } else if (workspaceId && agentId) {
            try {
                currentConvId = await ensureConversationExists();
                if (currentConvId) {
                    if (!shouldSkipDemoWrite()) {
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
                    } else {
                        console.warn('Skipping message persist for demo workspace in non-DEV environment.');
                    }
                }
            } catch (e) {
                console.error("Persist Error:", e);
            }
        }
        return newMessage;
    };

    const handleToolCall = async (toolCalls: any[]) => {
        const responses = [];
        const canPersist = Boolean(workspaceId && agentId);
        for (const call of toolCalls) {
            if (call.name === 'book_appointment') {
                const { title, date, time, location, phone, customer_name } = call.args;
                let currentConvId = activeConvIdRef.current;
                const currentEmail = guestEmailRef.current;
                const normalizedPhone = normalizePhone(String(phone || ''));
                const fallbackPhone = normalizePhone(String(guestPhone || ''));
                const resolvedPhone = normalizedPhone || fallbackPhone;
                const bookingName = String(customer_name || guestName || 'Guest').trim() || 'Guest';
                const bookingEmail = isRealEmail(currentEmail) ? currentEmail : '';
                const normalizedDate = normalizeBookingDateInput(String(date || ''));
                const normalizedTime = normalizeBookingTimeInput(String(time || ''));
                const bookingTitle = String(title || 'Appointment').trim() || 'Appointment';

                try {
                    if (!canPersist) {
                        responses.push({ id: call.id, name: call.name, response: { result: 'ERROR: No connected agent.' } });
                        continue;
                    }

                    if (!normalizedDate || !normalizedTime) {
                        responses.push({
                            id: call.id,
                            name: call.name,
                            response: {
                                result: 'ERROR: Booking date/time format invalid. Please provide a clear date (YYYY-MM-DD or e.g. April 12) and time (HH:MM or 2 PM).',
                            },
                        });
                        continue;
                    }

                    if (resolvedPhone) {
                        setGuestPhone(resolvedPhone);
                        sessionStorage.setItem(visitorKey('phone'), resolvedPhone);
                    }
                    sessionStorage.setItem(visitorKey('name'), bookingName);

                    if (!currentConvId) {
                        currentConvId = await ensureConversationExists(
                            bookingName,
                            bookingEmail || undefined,
                            resolvedPhone || guestPhone,
                            guestAddress || undefined,
                        );
                    }

                    // Route through the secure server endpoint (C-2 fix: no direct DB writes from browser)
                    const { data: sessionData } = await supabase.auth.getSession();
                    const token = sessionData?.session?.access_token;

                    // Use authenticated endpoint for logged-in users, public endpoint for visitors
                    const bookEndpoint = mode === 'widget' ? '/api/public/book' : (token ? '/api/bookings/book' : '/api/public/book');
                    const bookHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
                    if (token) {
                        bookHeaders['Authorization'] = `Bearer ${token}`;
                        bookHeaders['x-workspace-id'] = workspaceId as string;
                    }

                    const bookRes = await fetch(bookEndpoint, {
                        method: 'POST',
                        headers: bookHeaders,
                        body: JSON.stringify({
                            title: bookingTitle,
                            date: normalizedDate,
                            time: normalizedTime,
                            location: location || null,
                            phone: resolvedPhone || null,
                            customer_name: bookingName,
                            workspace_id: workspaceId,
                            agent_id: agentId || null,
                            conversation_id: currentConvId || null,
                            email: bookingEmail || null,
                        }),
                    });

                    if (bookRes.ok) {
                        const successBody = await bookRes.json().catch(() => ({}));
                        if (!successBody.calendar_event_id || !successBody.appointment_id) throw new Error('Missing booking receipt');
                        
                        // Immediately add booking to UI without waiting for fetchHistory
                        const newBooking = {
                            id: successBody.calendar_event_id,
                            workspace_id: workspaceId,
                            agent_id: agentId || null,
                            conversation_id: currentConvId || null,
                            title: bookingTitle,
                            date: normalizedDate,
                            time: normalizedTime,
                            event_date: normalizedDate,
                            event_time: normalizedTime,
                            location: location || null,
                            contact_name: bookingName,
                            customer_name: bookingName,
                            customer_phone: resolvedPhone || null,
                            appointment_id: successBody.appointment_id,
                            color: 'bg-primary-100 text-primary-700',
                            created_at: new Date().toISOString(),
                        };
                        setBookingList(prev => [newBooking, ...prev]);
                        
                        // Also refresh from server for consistency
                        void fetchHistory();
                        responses.push({ id: call.id, name: call.name, response: { result: 'SUCCESS: Appointment booked.' } });
                    } else if (bookRes.status === 409) {
                        const body = await bookRes.json();
                        console.warn('[BookingTool] CONFLICT:', body);
                        responses.push({ id: call.id, name: call.name, response: { result: `CONFLICT: ${body.error || 'Time slot already booked. Please choose another time.'}` } });
                    } else {
                        const body = await bookRes.json().catch(() => ({}));
                        console.error('[BookingTool] ERROR:', bookRes.status, body);
                        const details = body?.details ? ` ${JSON.stringify(body.details)}` : '';
                        responses.push({ id: call.id, name: call.name, response: { result: `ERROR: ${body.error || 'Booking failed.'}${details}` } });
                    }
                } catch (e) { 
                    console.error('[BookingTool] Exception:', e);
                    responses.push({ id: call.id, name: call.name, response: { result: 'ERROR: Could not complete booking.' } }); 
                }
                continue;
            }

            if (call.name === 'reschedule_appointment') {
                const { booking_id, new_date, new_time } = call.args;
                const bookingId = String(booking_id || '').trim();
                const normalizedDate = normalizeBookingDateInput(String(new_date || ''));
                const normalizedTime = normalizeBookingTimeInput(String(new_time || ''));

                if (!bookingId || !normalizedDate || !normalizedTime) {
                    responses.push({
                        id: call.id,
                        name: call.name,
                        response: { result: 'ERROR: Missing booking_id or invalid new_date/new_time format.' },
                    });
                    continue;
                }

                try {
                    const { data: sessionData } = await supabase.auth.getSession();
                    const token = sessionData?.session?.access_token;
                    const endpoint = mode === 'widget'
                        ? `/api/public/book/${encodeURIComponent(bookingId)}`
                        : (token ? `/api/bookings/book/${encodeURIComponent(bookingId)}` : `/api/public/book/${encodeURIComponent(bookingId)}`);
                    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                    if (token) {
                        headers['Authorization'] = `Bearer ${token}`;
                        headers['x-workspace-id'] = workspaceId as string;
                    }

                    const res = await fetch(endpoint, {
                        method: 'PATCH',
                        headers,
                        body: JSON.stringify({
                            workspace_id: workspaceId,
                            date: normalizedDate,
                            time: normalizedTime,
                        }),
                    });

                    if (res.ok) {
                        void fetchHistory();
                        responses.push({ id: call.id, name: call.name, response: { result: 'SUCCESS: Appointment rescheduled.' } });
                    } else if (res.status === 409) {
                        const body = await res.json().catch(() => ({}));
                        responses.push({ id: call.id, name: call.name, response: { result: `CONFLICT: ${body.error || 'Requested new time is already booked.'}` } });
                    } else {
                        const body = await res.json().catch(() => ({}));
                        responses.push({ id: call.id, name: call.name, response: { result: `ERROR: ${body.error || 'Could not reschedule appointment.'}` } });
                    }
                } catch (e) {
                    console.error('[RescheduleTool] Exception:', e);
                    responses.push({ id: call.id, name: call.name, response: { result: 'ERROR: Could not complete reschedule request.' } });
                }
                continue;
            }

            if (call.name === 'end_call') {
                const { reason, closing_message } = call.args;
                console.log('[EndCallTool] Ending call:', reason, closing_message);
                responses.push({ id: call.id, name: call.name, response: { result: 'SUCCESS: Call ending.' } });
                // Trigger graceful stop after short delay to allow agent to finish speaking
                setTimeout(() => {
                    console.log('[EndCallTool] Triggering stopChat');
                    stopChat();
                }, 500);
                continue;
            }

            responses.push({
                id: call.id,
                name: call.name,
                response: { result: `ERROR: Unsupported tool \"${call.name}\".` },
            });
        }
        return responses;
    };

    const { connectionState, startChat, stopChat, resetConnection, isAssistantSpeaking, isMuted, toggleMute, callDuration, transcript, captions, endedForInactivity, error: voiceError } = useLiveChat(
        config,
        handleSaveMessage,
        messages,
        [bookingTool, rescheduleTool, endCallTool],
        handleToolCall,
        { workspaceId, agentId, userData: { name: guestName, email: isRealEmail(guestEmail) ? guestEmail : '', phone: guestPhone, address: guestAddress } }
    );

    const minimizedCallWasActiveRef = useRef(false);
    useEffect(() => {
        const active = isMinimized && connectionState === 'active';
        if (active) onMinimizedCallChange?.(true);
        else if (isMinimized && minimizedCallWasActiveRef.current) onMinimizedCallChange?.(false);
        minimizedCallWasActiveRef.current = active;
    }, [isMinimized, connectionState, onMinimizedCallChange]);

    useEffect(() => {
        if (followChat.current && !booking) messagesEndRef.current?.scrollIntoView({ block: 'nearest' });
    }, [messages, transcript, isTyping, booking]);

    useEffect(() => {
        if (booking) messagesEndRef.current?.previousElementSibling?.scrollIntoView({ block: 'start' });
    }, [booking]);

    useEffect(() => { setBooking(null); setProductSearch(null); }, [agentId, activeConversationId]);

    const liveVoiceTranscript = useMemo(() => {
        const merged: TranscriptEntry[] = [...transcript.filter((entry) => entry.text.trim())];

        for (const caption of captions) {
            if (!caption.text.trim()) continue;
            const last = merged[merged.length - 1];
            const isDuplicate = last
                && last.role === caption.role
                && last.text.trim() === caption.text.trim();

            if (!isDuplicate) {
                merged.push({
                    ...caption,
                    id: `${caption.id}-live`,
                });
            }
        }

        return merged.slice(-30);
    }, [captions, transcript]);

    useEffect(() => {
        if (isCCEnabled && connectionState === 'active' && voiceTranscriptEndRef.current) {
            voiceTranscriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [connectionState, isCCEnabled, liveVoiceTranscript]);

    const isVoiceTab = activeTab === 'voice';
    const universalVoiceRole = 'Support Specialist';
    const showHeaderPortrait = !isVoiceTab;
    const headerStyle = isStyle3Theme
        ? { background: `linear-gradient(135deg, ${accentColor} 0%, #7c83f7 55%, #6870df 100%)` }
        : isJotformTheme
            ? { background: `linear-gradient(135deg, ${accentColor} 0%, #1e2b61 100%)` }
            : { backgroundColor: accentColor };
    const outerShellClass = mode === 'widget'
        ? 'chat-widget-shell relative flex flex-col bg-white dark:bg-[#0B0C10] overflow-hidden transition-all'
        : isStyle3Theme
            ? 'chat-widget-shell relative flex flex-col bg-[#f7f8ff] overflow-hidden transition-all'
            : isJotformTheme
                ? 'chat-widget-shell relative flex flex-col bg-[#fffdf9] overflow-hidden transition-all'
                : 'chat-widget-shell relative flex flex-col bg-white dark:bg-[#0B0C10] overflow-hidden transition-all';
    const mainSurfaceClass = isStyle3Theme
        ? 'flex-1 min-h-0 overflow-hidden relative flex flex-col bg-[#f7f8ff]'
        : isJotformTheme
            ? 'flex-1 min-h-0 overflow-hidden relative flex flex-col bg-[#fffaf6]'
            : 'flex-1 min-h-0 overflow-hidden relative flex flex-col bg-gray-50 dark:bg-[#0B0C10]';
    const footerShellClass = isJotformTheme
        ? 'bg-[#fffdf9] border-t border-[#ead9cf] shrink-0'
        : 'bg-white dark:bg-[#0B0C10] border-t border-gray-50 dark:border-white/5 shrink-0';
    const historyCardClass = isJotformTheme
        ? 'bg-white p-4 rounded-[24px] border border-[#ecd8cd] hover:border-[#d6b6a5] transition-all shadow-sm cursor-pointer group'
        : 'bg-white dark:bg-[#1A1D23] p-4 rounded-xl border border-gray-100 dark:border-white/5 hover:border-primary-500/30 transition-all shadow-sm cursor-pointer group';
    const assistantBubbleClass = isStyle3Theme
        ? 'bg-white text-[#30356a] border border-[#e7e9ff] rounded-[22px] rounded-bl-md shadow-sm'
        : isJotformTheme
            ? 'bg-white text-[#5f2c12] border border-[#ecd8cd] rounded-[22px] rounded-bl-md shadow-sm'
            : 'bg-white dark:bg-[#1A1D23] dark:text-white border border-gray-100 dark:border-white/5 rounded-bl-none';
    const inputSurfaceClass = isStyle3Theme
        ? 'p-4 bg-white border-t border-[#edf0ff] flex items-center gap-2'
        : isJotformTheme
            ? 'p-4 bg-[#fffdf9] border-t border-[#ead9cf] flex items-center gap-2'
            : 'p-4 bg-white dark:bg-[#0B0C10] border-t border-gray-100 dark:border-white/5 flex items-center gap-2';
    const textInputClass = isStyle3Theme
        ? 'flex-1 bg-[#eef1ff] rounded-2xl px-4 py-3 text-sm outline-none text-[#30356a] placeholder:text-[#7c86b8]'
        : isJotformTheme
            ? 'flex-1 bg-[#f6ece5] rounded-2xl px-4 py-3 text-sm outline-none text-[#6a3112] placeholder:text-[#bf9f8f]'
            : 'flex-1 bg-gray-100 dark:bg-white/5 rounded-xl px-4 py-2.5 text-sm outline-none dark:text-white';
    const navInactiveClass = isJotformTheme ? 'text-[#c19d8f]' : 'text-gray-400';
    const navActiveClass = isJotformTheme ? 'text-[#7b3416]' : 'text-primary-600';
    const voicePanelClass = isStyle3Theme
        ? 'flex-1 min-h-0 flex flex-col relative overflow-y-auto bg-[#f7f8ff]'
        : isJotformTheme
            ? 'flex-1 min-h-0 flex flex-col relative overflow-y-auto bg-[#fffaf6]'
            : 'flex-1 min-h-0 flex flex-col relative bg-white dark:bg-[#0B0C10] overflow-y-auto';
    const voiceCardClass = isStyle3Theme
        ? 'w-full max-w-[290px] rounded-[28px] border border-[#e5e8ff] bg-white/95 shadow-[0_24px_60px_rgba(74,82,170,0.12)] px-6 py-7 backdrop-blur-sm'
        : isJotformTheme
            ? 'w-full max-w-[290px] rounded-[28px] border border-[#ecd8cd] bg-white/90 shadow-[0_24px_60px_rgba(123,52,22,0.08)] px-6 py-7 backdrop-blur-sm'
            : 'w-full max-w-[290px] rounded-[30px] border border-gray-100 bg-white/90 shadow-[0_24px_60px_rgba(15,23,42,0.08)] px-6 py-7 backdrop-blur-sm dark:border-white/10 dark:bg-[#131720]/90';
    const voiceTranscriptPanelClass = isJotformTheme
        ? 'mx-4 mb-4 flex-1 overflow-y-auto rounded-[28px] border border-[#ead9cf] bg-white px-4 py-5 shadow-sm'
        : 'mx-4 mb-4 flex-1 overflow-y-auto rounded-[28px] border border-gray-100 bg-gray-50 px-4 py-5 shadow-sm dark:border-white/10 dark:bg-[#0f131b]';
    const isMinimalLayout = config.layout === 'Minimal';
    const activeVoiceHeaderClass = isMinimalLayout ? 'px-4 pt-3 pb-2 flex items-center justify-center gap-2 text-center shrink-0' : 'px-6 pt-6 pb-4 flex items-center justify-center gap-3 text-center shrink-0';
    const activeVoiceBodyClass = isMinimalLayout ? 'flex-1 min-h-0 px-4 pb-3 flex flex-col overflow-y-auto' : 'flex-1 min-h-0 px-6 pb-4 flex flex-col overflow-y-auto';
    const activeVoiceControlsClass = isMinimalLayout
        ? `shrink-0 px-4 pb-4 pt-3 flex items-center justify-center gap-3 z-30 ${isJotformTheme ? 'border-t border-[#ead9cf] bg-[#fffdf9]' : 'border-t border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02]'}`
        : `shrink-0 px-6 pb-8 pt-4 flex items-center justify-center gap-4 z-30 ${isJotformTheme ? 'border-t border-[#ead9cf] bg-[#fffdf9]' : 'border-t border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02]'}`;
    const activeVoiceCardClass = `${voiceCardClass} ${isMinimalLayout ? 'max-w-[250px] px-4 py-5' : ''}`;

    const restartVoiceChat = () => {
        resetConnection();
        void startChat();
    };

    const resolvePinnedConversationId = async (identity?: { phone?: string; email?: string }) => {
        if (!workspaceId) return null;

        const storedId = sessionStorage.getItem(visitorKey('conversation'));
        const candidates = Array.from(new Set([activeConvIdRef.current, storedId].filter(Boolean) as string[]));
        const normalizedIdentityPhone = normalizePhone(identity?.phone || '');
        const normalizedIdentityEmail = String(identity?.email || '').toLowerCase().trim();

        for (const candidateId of candidates) {
            const { data: conv } = await supabase
                .from('inbox_conversations')
                .select('id, phone, email')
                .eq('id', candidateId)
                .eq('workspace_id', workspaceId)
                .maybeSingle();

            if (!conv?.id) continue;

            const convPhone = normalizePhone(String(conv.phone || ''));
            const convEmail = String(conv.email || '').toLowerCase().trim();
            const identityMatches =
                (!normalizedIdentityPhone && !normalizedIdentityEmail)
                || (normalizedIdentityPhone && convPhone === normalizedIdentityPhone)
                || (normalizedIdentityEmail && convEmail === normalizedIdentityEmail);

            if (!identityMatches) continue;

            setActiveConversationId(conv.id);
            activeConvIdRef.current = conv.id;
            sessionStorage.setItem(visitorKey('conversation'), conv.id);
            return conv.id;
        }

        return null;
    };

    const ensureConversationExists = async (nameOverride?: string, emailOverride?: string, phoneOverride?: string, addressOverride?: string) => {
        if (!workspaceId || !agentId) {
            return null;
        }

        const identity = getConversationPreviewIdentity(
            emailOverride ?? guestEmailRef.current,
            phoneOverride ?? guestPhone,
            nameOverride ?? guestName,
            addressOverride ?? guestAddress,
        );

        const { data: { session } } = await supabase.auth.getSession();
        if (isBuilderPreview || mode === 'widget' || !session?.access_token) {
            try {
                const response = await fetch(apiUrl('/api/public/conversation/start'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        workspace_id: workspaceId,
                        agent_id: agentId,
                        name: identity.name,
                        email: identity.email || null,
                        phone: identity.phone || null,
                        address: identity.address || null,
                    }),
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok || !payload.conversation_id) {
                    throw new Error(payload.error || 'Could not create conversation');
                }
                setActiveConversationId(payload.conversation_id);
                activeConvIdRef.current = payload.conversation_id;
                sessionStorage.setItem(visitorKey('conversation'), payload.conversation_id);
                return payload.conversation_id;
            } catch (e) {
                console.error('[ChatbotPreview] public conversation create error:', e);
                return null;
            }
        }

        const pinnedId = await resolvePinnedConversationId({ phone: identity.phone, email: identity.email });
        if (pinnedId) {
            await supabase.from('inbox_conversations').update({
                contact_name: identity.name,
                ...(identity.phone ? { phone: identity.phone } : {}),
                ...(identity.email ? { email: identity.email } : {}),
                ...(identity.address ? { location: identity.address } : {}),
                updated_at: new Date().toISOString(),
            }).eq('id', pinnedId);
            return pinnedId;
        }

        let existingConv: { id: string } | null = null;
        if (identity.phone) {
            const { data } = await supabase.from('inbox_conversations').select('id')
                .eq('workspace_id', workspaceId).eq('phone', identity.phone)
                .order('updated_at', { ascending: false }).limit(1).maybeSingle();
            existingConv = data;
        }

        if (!existingConv && identity.email) {
            const { data } = await supabase.from('inbox_conversations').select('id')
                .eq('workspace_id', workspaceId).eq('email', identity.email)
                .order('updated_at', { ascending: false }).limit(1).maybeSingle();
            existingConv = data;
        }

        if (existingConv?.id) {
            await supabase.from('inbox_conversations').update({
                contact_name: identity.name,
                ...(identity.phone ? { phone: identity.phone } : {}),
                ...(identity.email ? { email: identity.email } : {}),
                ...(identity.address ? { location: identity.address } : {}),
                updated_at: new Date().toISOString(),
            }).eq('id', existingConv.id);
            setActiveConversationId(existingConv.id);
            activeConvIdRef.current = existingConv.id;
            return existingConv.id;
        }

        const convInsert: any = {
            workspace_id: workspaceId,
            agent_id: agentId,
            contact_name: identity.name,
            channel: 'web',
            status: 'New',
            unread: true,
        };

        if (identity.email) convInsert.email = identity.email;
        if (identity.phone) convInsert.phone = identity.phone;
        if (identity.address) convInsert.location = identity.address;

        if (shouldSkipDemoWrite()) {
            const fakeId = `mock-conv-${Date.now()}`;
            setActiveConversationId(fakeId);
            activeConvIdRef.current = fakeId;
            return fakeId;
        }

        const { data, error } = await supabase.from('inbox_conversations').insert(convInsert).select().single();
        if (error) {
            // Race-safe fallback for duplicate/conflict conversation creation.
            const errCode = String((error as any)?.code || '');
            const errStatus = Number((error as any)?.status || 0);
            const errMsg = String((error as any)?.message || '').toLowerCase();
            const isConflict = errCode === '23505' || errStatus === 409 || errMsg.includes('duplicate') || errMsg.includes('conflict');

            if (isConflict) {
                let fallbackConv: { id: string } | null = null;
                if (identity.phone) {
                    const { data: byPhone } = await supabase.from('inbox_conversations').select('id')
                        .eq('workspace_id', workspaceId).eq('phone', identity.phone).eq('channel', 'web')
                        .order('updated_at', { ascending: false }).limit(1).maybeSingle();
                    fallbackConv = byPhone;
                }
                if (!fallbackConv && identity.email) {
                    const { data: byEmail } = await supabase.from('inbox_conversations').select('id')
                        .eq('workspace_id', workspaceId).eq('email', identity.email).eq('channel', 'web')
                        .order('updated_at', { ascending: false }).limit(1).maybeSingle();
                    fallbackConv = byEmail;
                }
                if (!fallbackConv) {
                    const { data: byName } = await supabase.from('inbox_conversations').select('id')
                        .eq('workspace_id', workspaceId).eq('contact_name', identity.name).eq('channel', 'web')
                        .order('updated_at', { ascending: false }).limit(1).maybeSingle();
                    fallbackConv = byName;
                }
                if (fallbackConv?.id) {
                    setActiveConversationId(fallbackConv.id);
                    activeConvIdRef.current = fallbackConv.id;
                    return fallbackConv.id;
                }
            }
            throw error;
        }

        setActiveConversationId(data.id);
        activeConvIdRef.current = data.id;
        return data.id;
    };

    const handleStartConversation = async (emailOverride?: string, nameOverride?: string, addressOverride?: string, phoneOverride?: string) => {
        const ts = Date.now();
        const email = (emailOverride || guestEmail || `guest_${ts}@preview.local`).toLowerCase().trim();
        const name = (nameOverride || guestName || 'Guest').trim();
        const address = (addressOverride || guestAddress || '').trim();
        const canonicalPhone = normalizePhone(phoneOverride || guestPhone) || '';
        const hasRealEmail = isRealEmail(email);
        const phone = canonicalPhone || undefined;
        const canPersist = Boolean(workspaceId && agentId);
        const { data: { session } } = await supabase.auth.getSession();
        if (isBuilderPreview || mode === 'widget' || !session?.access_token) {
            const conversationId = await ensureConversationExists(name, hasRealEmail ? email : undefined, phone, address);
            setGuestEmail(email);
            setGuestName(name);
            setGuestAddress(address);
            setGuestPhone(canonicalPhone);
            guestEmailRef.current = email;
            setIsFormSubmitted(true);
            setIsTyping(false);
            if (conversationId) {
                try {
                    const response = await fetch(apiUrl('/api/public/conversation/history'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            workspace_id: workspaceId,
                            conversation_id: conversationId,
                            phone: canonicalPhone || null,
                            email: hasRealEmail ? email : null,
                        }),
                    });
                    const payload = await response.json().catch(() => ({}));
                    if (response.ok) {
                        setHistoryList(Array.isArray(payload.conversations) ? payload.conversations : []);
                        setBookingList(Array.isArray(payload.bookings) ? payload.bookings : []);
                    }
                } catch (historyError) {
                    console.error('[ChatbotPreview] public history refresh error:', historyError);
                }
            }
            void fetchHistory();
            return;
        }
        const canManageContacts = Boolean(session?.user);
        setIsTyping(true);
        try {
            if (hasRealEmail) {
                sessionStorage.setItem(visitorKey('email'), email);
                sessionStorage.setItem(visitorKey('name'), name);
            }
            if (phone) {
                sessionStorage.setItem(visitorKey('phone'), phone);
                if (!hasRealEmail) sessionStorage.setItem(visitorKey('name'), name);
            }
            if (address) {
                sessionStorage.setItem(visitorKey('address'), address);
            }
            guestEmailRef.current = email;
            setGuestEmail(email);
            setGuestName(name);
            setGuestAddress(address);
            setGuestPhone(canonicalPhone);

            if (!canPersist) {
                setActiveConversationId(null);
                activeConvIdRef.current = null;
                return;
            }

            // Upsert contact — only for real identifiers, no fake preview emails
            // Manual select→update/insert to avoid relying on unique constraints that may not exist
            if (canManageContacts && (hasRealEmail || phone)) {
                const contactPayload: any = {
                    workspace_id: workspaceId,
                    name, status: 'New', last_contacted: new Date().toISOString(), tags: ['Web Lead']
                };
                if (hasRealEmail) contactPayload.email = email;
                if (phone) contactPayload.phone = phone;
                if (address) contactPayload.location = address;

                // Try to find an existing contact by phone (preferred) or email
                let existingContactId: string | null = null;
                if (phone) {
                    const { data: byPhone } = await supabase.from('contacts')
                        .select('id').eq('workspace_id', workspaceId).eq('phone', phone).maybeSingle();
                    if (byPhone) existingContactId = byPhone.id;
                }
                if (!existingContactId && hasRealEmail) {
                    const { data: byEmail } = await supabase.from('contacts')
                        .select('id').eq('workspace_id', workspaceId).eq('email', email).maybeSingle();
                    if (byEmail) existingContactId = byEmail.id;
                }

                if (existingContactId) {
                    try {
                        await supabase.from('contacts').update(contactPayload).eq('id', existingContactId);
                    } catch (err) {
                        console.error('[ChatbotPreview] Update contact error:', err);
                    }
                } else {
                    try {
                        await supabase.from('contacts').insert(contactPayload);
                    } catch (err) {
                        console.error('[ChatbotPreview] Insert contact error:', err);
                    }
                }
            }

            // Look for existing conversation — phone first (most reliable for return visitors)
            let existingConv: any = null;
            const pinnedId = await resolvePinnedConversationId({ phone, email: hasRealEmail ? email : undefined });
            if (pinnedId) {
                const { data } = await supabase.from('inbox_conversations').select('*')
                    .eq('id', pinnedId)
                    .eq('workspace_id', workspaceId)
                    .maybeSingle();
                existingConv = data;
            }

            if (phone) {
                const { data } = await supabase.from('inbox_conversations').select('*')
                    .eq('workspace_id', workspaceId).eq('phone', phone)
                    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
                existingConv = existingConv || data;
            }
            if (!existingConv && hasRealEmail) {
                const { data } = await supabase.from('inbox_conversations').select('*')
                    .eq('workspace_id', workspaceId).eq('email', email)
                    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
                existingConv = data;
            }

            if (existingConv) {
                await supabase.from('inbox_conversations').update({
                    contact_name: name,
                    ...(phone ? { phone } : {}),
                    ...(hasRealEmail ? { email } : {}),
                    ...(address ? { location: address } : {}),
                    updated_at: new Date().toISOString(),
                }).eq('id', existingConv.id);

                setActiveConversationId(existingConv.id);
                activeConvIdRef.current = existingConv.id;
                const { data: oldMsgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', existingConv.id).order('created_at', { ascending: true }).limit(20);
                if (oldMsgs) setMessages(oldMsgs.map(m => ({ id: m.id, role: m.role === 'user' ? 'user' : 'assistant', text: m.content, timestamp: new Date(m.created_at).getTime() })));
            } else {
                setActiveConversationId(null);
                activeConvIdRef.current = null;
                setMessages([]);
            }
        } catch (e) {
            console.error('[ChatbotPreview] handleStartConversation error:', e);
        } finally {
            // Always unblock the chat UI regardless of DB success/failure
            setIsFormSubmitted(true);
            setIsTyping(false);
        }
    };

    const startBooking = (args: unknown = {}) => {
        setProductSearch(null);
        const result = bookingFields.partial().safeParse(args);
        const values = result.success ? result.data : {};
        setBooking({
            title: values.title || '',
            date: values.date ? normalizeBookingDateInput(values.date) || '' : '',
            time: values.time ? normalizeBookingTimeInput(values.time) || '' : '',
            customer_name: guestName && guestName !== 'Guest' ? guestName : values.customer_name || '',
            email: isRealEmail(guestEmail) ? guestEmail : values.email || '',
            phone: guestPhone || values.phone || '',
            location: values.location || guestAddress || '',
        });
    };

    const handleSendText = async (textOverride?: string) => {
        const userTxt = (textOverride || inputValue).trim();
        if (!userTxt || isTyping) return;
        followChat.current = true;
        if (!textOverride) setInputValue('');
        
        setIsTyping(true);

        await handleSaveMessage('user', userTxt);
        const catalogRequest = userTxt.match(/^(?:please )?(?:show(?: me)?|browse|find|search(?: for)?) (?:your |the |all )?(?:products?|catalog(?:ue)?|items?)(?: (?:for |matching )?(.{1,100}))?[.!?]?$/i);
        if (config.showProductCards && catalogRequest && !booking) {
            setProductSearch(catalogRequest[1] || '');
            setIsTyping(false);
            return;
        }
        setProductSearch(null);
        if (!booking && /^(?:i (?:want|need|would like) to )?(?:book (?:an? )?appointment|check availability|schedule (?:an? )?appointment)[.!?]?$/i.test(userTxt)) {
            startBooking();
            setIsTyping(false);
            return;
        }
        
        try {
            const canUseServerAi = Boolean(workspaceId && agentId);
            if (!canUseServerAi) {
                await handleSaveMessage('assistant', "Preview mode is active. Connect this agent to a workspace to enable AI responses.");
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // Use authenticated endpoint for logged-in users (admin/builder),
            // fall back to the public endpoint for anonymous website visitors.
            const chatEndpoint = mode === 'widget' ? '/api/public/chat' : (token ? '/api/gemini/chat' : '/api/public/chat');
            const chatHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            if (token) {
                chatHeaders['Authorization'] = `Bearer ${token}`;
                chatHeaders['x-workspace-id'] = workspaceId as string;
            }

            const response = await fetch(chatEndpoint, {
                method: 'POST',
                headers: chatHeaders,
                body: JSON.stringify({
                    workspace_id: workspaceId,
                    agent_id: agentId,
                    message: userTxt,
                    userData: {
                        name: guestName || null,
                        email: isRealEmail(guestEmail) ? guestEmail : null,
                        phone: normalizePhone(guestPhone) || null,
                        address: guestAddress || null,
                    },
                    conversationHistory: messages.slice(-20).map((m) => ({
                        role: m.role === 'user' ? 'user' : 'assistant',
                        content: m.text,
                    })),
                    tools: booking ? [] : [{
                        name: 'review_booking',
                        description: 'Open an editable appointment card. Include only details the visitor supplied. This does not reserve a slot.',
                        parameters: { type: 'object', properties: { ...bookingTool.parameters.properties, email: { type: 'string' } } },
                    }, rescheduleTool],
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const reason = [data.error, data.details].filter(Boolean).join(': ');
                throw new Error(reason || 'AI response failed');
            }

            if (data.tool_calls && data.tool_calls.length > 0) {
                if (booking) return;
                const review = data.tool_calls.find((call: { name: string }) => ['review_booking', 'book_appointment'].includes(call.name));
                if (review) {
                    startBooking(review.args);
                    return;
                }
                const toolResponses = await handleToolCall(data.tool_calls);
                const toolResultMsg = toolResponses.map((r: any) => `[Tool: ${r.name}] ${r.response.result}`).join('\n');

                const hasToolFailure = toolResponses.some((r: any) => {
                    const result = String(r?.response?.result || '');
                    return result.startsWith('ERROR:') || result.startsWith('CONFLICT:');
                });

                if (hasToolFailure) {
                    const firstFailure = toolResponses.find((r: any) => {
                        const result = String(r?.response?.result || '');
                        return result.startsWith('ERROR:') || result.startsWith('CONFLICT:');
                    });
                    const failureText = String(firstFailure?.response?.result || 'ERROR: Booking failed.');
                    await handleSaveMessage('assistant', failureText.replace(/^ERROR:\s*/, '').replace(/^CONFLICT:\s*/, ''));
                    return;
                }

                const finalRes = await fetch(chatEndpoint, {
                    method: 'POST',
                    headers: chatHeaders,
                    body: JSON.stringify({
                        workspace_id: workspaceId,
                        agent_id: agentId,
                        message: `Tool execution results: ${toolResultMsg}. Provide a friendly summary and ask if they need anything else.`,
                        userData: {
                            name: guestName || null,
                            email: isRealEmail(guestEmail) ? guestEmail : null,
                            phone: normalizePhone(guestPhone) || null,
                            address: guestAddress || null,
                        },
                        conversationHistory: messages.slice(-20).map((m) => ({
                            role: m.role === 'user' ? 'user' : 'assistant',
                            content: m.text,
                        })),
                    }),
                });
                const finalData = await finalRes.json().catch(() => ({}));
                if (!finalRes.ok) {
                    const reason = [finalData.error, finalData.details].filter(Boolean).join(': ');
                    throw new Error(reason || 'AI follow-up response failed');
                }
                await handleSaveMessage('assistant', finalData.response || toolResultMsg);
                void fetchHistory();
                return;
            }

            await handleSaveMessage('assistant', data.response || "I didn't quite catch that. Can you repeat?");
        } catch (e) {
            console.error("AI Workflow Error:", e);
            await handleSaveMessage('assistant', getNetworkFailureMessage(e));
        } finally {
            setIsTyping(false);
        }
    };

    const handleNewChat = () => {
        if (connectionState === 'active' || connectionState === 'connecting') {
            stopChat();
        }
        resetConnection();
        setBooking(null);
        setProductSearch(null);
        setMessages([]);
        setInputValue('');
        setHistoryList([]);
        setActiveConversationId(null);
        activeConvIdRef.current = null;
        hasStartedRef.current = false;
        setIsFormSubmitted(false);
        setIsHeaderMenuOpen(false);
        setIsCCEnabled(false);
        setActiveTab('chat');
        setAttachedFile(null);
        if (!isBuilderPreview) {
            for (const field of ['email','name','phone','address','conversation']) sessionStorage.removeItem(visitorKey(field));
        }
        setGuestEmail('');
        setGuestName('');
        setGuestPhone('');
        setGuestAddress('');
        guestEmailRef.current = '';
    };

    const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            setAttachedFile({ name: file.name, dataUrl: ev.target?.result as string, type: file.type });
        };
        reader.readAsDataURL(file);
        // reset input so same file can be re-selected
        e.target.value = '';
    };

    const getContainerStyles = () => {
        const shellStyles: React.CSSProperties = {
            boxSizing: 'border-box',
            borderRadius: '28px',
            overflow: 'hidden',
            border: '1px solid rgba(15, 23, 42, 0.06)',
        };
        if (mode === 'widget') return {
            ...shellStyles,
            width: '100%',
            height: '100dvh',
            maxHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column' as const,
        };
        const widths = { 'Minimal': 330, 'Compact': 375, 'Full': 420 };
        const heights = { Minimal: 560, Compact: 640, Full: 740 };
        const scale = config.mobileSize === 'Small' ? 0.9 : config.mobileSize === 'Large' ? 1.1 : 1;
        const layoutKey = (config.layout || 'Compact') as 'Minimal' | 'Compact' | 'Full';
        const baseHeight = heights[layoutKey] || heights.Compact;
        const builderShadow: React.CSSProperties = mode === 'builder'
            ? { boxShadow: '0 12px 40px rgba(15, 23, 42, 0.10)' }
            : {};

        const bounded = mode === 'builder';
        if (viewMode === 'desktop') {
            return {
                ...shellStyles,
                ...builderShadow,
                width: bounded ? '100%' : `${(widths[layoutKey] || widths.Compact) * scale}px`,
                maxWidth: bounded ? '100%' : 'calc(100vw - 220px)',
                height: bounded ? '100%' : `${baseHeight * scale}px`,
                maxHeight: bounded ? '100%' : 'calc(100dvh - 7rem)',
            };
        }

        return { 
            ...shellStyles,
            ...builderShadow,
            width: `min(${(widths[layoutKey] || 375) * scale}px, 100%)`, 
            maxWidth: bounded ? '100%' : '100vw',
            height: `${baseHeight * scale}px`, 
            maxHeight: bounded ? '100%' : 'calc(100dvh - 2rem)',
        };
    };

    // Social channels get their own native-app mockup — all hooks already called above
    if (channel && channel !== 'web' && channel !== 'flows') {
        return <SocialChannelPreview channel={channel} viewMode={viewMode} mode={mode} />;
    }

    if (isMinimized) {
        const isWidget = mode === 'widget';
        const anchor = config.launcherPosition === 'Left' ? 'left' : 'right';
        const callWrapperStyle: React.CSSProperties =
            { position: mode === 'builder' ? 'absolute' : 'fixed', inset: 0, pointerEvents: 'none' };

        if (connectionState === 'active') {
            return (
                <div style={callWrapperStyle}>
                    <div style={{ position: 'absolute', bottom: '24px', [anchor]: '24px', pointerEvents: 'auto' }}>
                        <div className="flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-3 rounded-full shadow-2xl animate-in slide-in-from-bottom-4 duration-500 border border-white/20" style={{ backgroundColor: config.headerColor || '#6366f1' }}>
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
                                <p className="text-[9px] text-white/70 font-bold uppercase tracking-widest mt-1 truncate">{universalVoiceRole}</p>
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
        // In widget mode the iframe body may have no height, so use fixed+inset-0 instead of relative h-full
        const wrapperStyle: React.CSSProperties =
            { position: mode === 'builder' ? 'absolute' : 'fixed', inset: 0, pointerEvents: 'none' };
        const innerStyle: React.CSSProperties = {
            position: 'absolute',
            bottom: '16px',
            [anchor]: '16px',
            pointerEvents: 'auto',
        };
        return (
            <div style={wrapperStyle}>
                <div style={innerStyle}>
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
        <div style={getContainerStyles()} className={outerShellClass}>
            <div ref={menuRef} className="pt-3 pb-2 px-4 flex items-end gap-3 shrink-0 z-20 relative transition-all duration-300" style={headerStyle}>
                {showHeaderPortrait ? (
                    <div className="relative z-10 -mb-2.5 -ml-1 transition-all duration-500">
                        <img src={config.avatarUrl} className="h-20 w-auto max-w-[100px] object-contain object-bottom drop-shadow-md" alt="Avatar" />
                    </div>
                ) : (
                    <div className={`relative z-10 mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border ${isJotformTheme ? 'border-white/20 bg-white/10 text-white' : 'border-white/15 bg-white/10 text-white'}`}>
                        <VoiceBarIcon className="w-5 h-5" />
                    </div>
                )}
                <div className={`relative z-10 flex-1 min-w-0 text-left ${showHeaderPortrait ? 'pb-1.5' : 'pb-1'}`}>
                    <div className="flex items-center gap-2 mb-0.5">
                        <h3 className={`font-black text-white leading-none ${isJotformTheme ? 'text-lg tracking-tight' : 'text-base uppercase tracking-tight'}`}>{config.assistantName}</h3>
                        <span className={`px-1.5 py-0.5 rounded-[4px] text-[7px] font-bold text-white uppercase ${isJotformTheme ? 'bg-white/15' : 'bg-white/20'}`}>AI</span>
                    </div>
                    <p className={`font-medium tracking-wide truncate ${isJotformTheme ? 'text-[11px] text-white/85' : 'text-[10px] text-white/90'}`}>{isVoiceTab ? universalVoiceRole : (config.role || universalVoiceRole)}</p>
                    {isVoiceTab && (
                        <p className={`mt-1 font-semibold tracking-wide ${isJotformTheme ? 'text-[10px] text-white/70' : 'text-[9px] text-white/70 uppercase'}`}>
                            {connectionState === 'active' ? (isAssistantSpeaking ? 'Talking now' : 'Listening now') : connectionState === 'connecting' ? 'Connecting voice session' : connectionState === 'ended' ? 'Call ended' : 'Voice assistant ready'}
                        </p>
                    )}
                </div>
                <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                    <button aria-label="Chat options" aria-expanded={isHeaderMenuOpen} onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)} className={`min-w-[44px] min-h-[44px] w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:scale-105 transition-all ${isHeaderMenuOpen ? 'ring-2 ring-primary-500' : ''}`}><MenuVerticalIcon className="w-4 h-4" /></button>
                    <button aria-label="Minimize chat" title="Minimize chat" onClick={() => onMinimize(true)} className="min-w-[44px] min-h-[44px] w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:scale-105 transition-all"><Minus className="w-4 h-4" /></button>
                </div>
                {isHeaderMenuOpen && (
                    <div className="absolute top-full right-3 z-20 mt-2 w-40 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 p-1 overflow-hidden fade-in zoom-in-95 origin-top-right">
                        <button onClick={handleNewChat} className="w-full min-h-[44px] text-left px-3 rounded-lg text-[10px] font-black uppercase tracking-widest text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 flex items-center gap-3 transition-colors"><PlusIcon className="w-4 h-4 shrink-0" /> New Chat</button>
                    </div>
                )}
            </div>

            <div className={mainSurfaceClass}>
                {config.enablePreChat && !isFormSubmitted ? (
                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col animate-in fade-in duration-500 text-left">
                        <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase mb-2 tracking-tight">{config.preChatTitle || 'Welcome'}</h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 sm:mb-8 leading-relaxed">{config.preChatDisclaimer || 'Fill details to start.'}</p>
                        <div className="space-y-4">
                            {config.requireName && (
                                <div>
                                    <label htmlFor="guestName" className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Full Name</label>
                                    <input id="guestName" name="name" autoComplete="name" value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="John Doe" />
                                </div>
                            )}
                            {config.requireEmail && (
                                <div>
                                    <label htmlFor="guestEmail" className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Email Address</label>
                                    <input id="guestEmail" name="email" type="email" autoComplete="email" value={guestEmail} onChange={e => setGuestEmail(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="john@example.com" />
                                </div>
                            )}
                            {config.requirePhone && (
                                <div>
                                    <label htmlFor="guestPhone" className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Phone Number</label>
                                    <input id="guestPhone" name="phone" type="tel" autoComplete="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="+1 234 567 8900" />
                                </div>
                            )}
                            {config.requireAddress && (
                                <div>
                                    <label htmlFor="guestAddress" className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Address</label>
                                    <input id="guestAddress" name="address" type="text" autoComplete="street-address" value={guestAddress} onChange={e => setGuestAddress(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl p-4 text-sm font-bold outline-none dark:text-white" placeholder="123 Main St, City" />
                                </div>
                            )}
                        </div>
                        <button disabled={(config.requireName && !guestName) || (config.requireEmail && !guestEmail) || (config.requirePhone && !guestPhone) || (config.requireAddress && !guestAddress) || isTyping} onClick={() => handleStartConversation(isRealEmail(guestEmail) ? guestEmail : undefined, guestName || undefined, guestAddress || undefined, guestPhone || undefined)} className="mt-auto w-full bg-primary-600 text-white font-black py-4 rounded-2xl uppercase text-[10px] tracking-[0.2em] shadow-xl active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2" style={{ backgroundColor: config.headerColor }}>{isTyping && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}Start Conversation</button>
                    </div>
                ) : (
                    activeTab === 'chat' ? (
                        <>
                            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin text-left" onScroll={e => {
                                const el = e.currentTarget;
                                followChat.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
                            }}>
                                {messages.length === 0 && config.welcomeMessage && (
                                    <div className="flex flex-col gap-3 animate-in fade-in">
                                        <div className="flex items-start gap-2">
                                            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>
                                            <div className="bg-white dark:bg-[#1A1D23] px-4 py-2.5 text-[13px] rounded-2xl shadow-sm border border-gray-100 dark:border-white/5 font-medium">{config.welcomeMessage}</div>
                                        </div>
                                        {config.showButtons && config.greetingButtons && config.greetingButtons.length > 0 && (
                                            <div className="ml-10 flex flex-wrap gap-2 motion-safe:animate-in motion-safe:fade-in duration-150">
                                                {config.greetingButtons.map(btn => (
                                                    <button key={btn.id} onClick={() => handleSendText(btn.text)} className="px-4 py-2 rounded-xl bg-white dark:bg-[#1A1D23] border border-gray-100 dark:border-white/5 text-[10px] font-black uppercase tracking-widest text-primary-600 dark:text-primary-400 shadow-sm hover:scale-105 active:scale-95 transition-all">{btn.text}</button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                                {messages.map(m => (
                                    <div key={m.id} className={`flex items-end gap-2 mb-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        {m.role === 'assistant' && <div className="w-6 h-6 rounded-full overflow-hidden shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>}
                                        <div
                                            className={`min-w-0 break-words px-4 py-2 text-sm rounded-2xl motion-safe:animate-in motion-safe:fade-in duration-150 ${m.role === 'user' ? 'text-white rounded-br-none' : assistantBubbleClass}`}
                                            style={m.role === 'user' ? { backgroundColor: config.headerColor } : {}}
                                        >{m.role === 'assistant' ? <AssistantText text={m.text} /> : m.text}</div>
                                    </div>
                                ))}
                                {isTyping && (
                                    <div className="mb-3 flex items-end gap-2 justify-start" aria-live="polite">
                                        <div className="h-6 w-6 shrink-0 overflow-hidden rounded-full">
                                            <img src={config.avatarUrl} className="h-full w-full object-cover" alt="" />
                                        </div>
                                        <div className="flex items-center gap-2 rounded-2xl rounded-bl-none border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-500 shadow-sm dark:border-white/5 dark:bg-white/5 dark:text-gray-300">
                                            <span>Typing</span>
                                            <TypingIndicator />
                                        </div>
                                    </div>
                                )}
                                {config.showProductCards && productSearch !== null && <ProductCards key={productSearch} workspace={workspaceId} agent={agentId} search={productSearch} preview={isBuilderPreview} close={() => setProductSearch(null)} />}
                                {config.showProductCards && config.showSuggestedActions !== false && !booking && !isTyping && productSearch === null &&
                                    (!messages.length || /products?|catalog|shop\b/i.test(messages.at(-1)?.text || '')) &&
                                    <button type="button" className="mr-1 rounded-full border border-primary-500 px-3 py-2 text-sm" onClick={() => setProductSearch('')}>Browse products</button>}
                                {!booking && !isTyping && config.showSuggestedActions !== false && config.bookingSchedule &&
                                    (!messages.length || /availability|schedule|appointment|book\b/i.test(messages.at(-1)?.text || '')) &&
                                    !/booking confirmed|preview only/i.test(messages.at(-1)?.text || '') &&
                                    <button type="button" className="rounded-full border border-primary-500 px-3 py-2 text-sm text-primary-600 dark:text-primary-300" onClick={() => startBooking()}>Check availability</button>}
                                {booking && <BookingReview key={activeConversationId || 'preview'} initial={booking} schedule={config.bookingSchedule}
                                    workspace={workspaceId} agent={agentId} conversation={activeConversationId} preview={false}
                                    cancel={() => setBooking(null)} complete={summary => {
                                        followChat.current = true;
                                        setBooking(null);
                                        void handleSaveMessage('assistant', summary);
                                        if (!isBuilderPreview) void fetchHistory();
                                    }} />}
                                <div ref={messagesEndRef} />
                            </div>
                            {attachedFile && (
                                <div className="px-4 py-2 bg-primary-50 dark:bg-primary-900/20 border-t border-primary-100 dark:border-primary-500/20 flex items-center gap-2">
                                    <PaperclipIcon className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                                    <span className="text-[10px] font-bold text-primary-700 dark:text-primary-300 truncate flex-1">{attachedFile.name}</span>
                                    <button onClick={() => setAttachedFile(null)} className="text-[9px] font-black text-red-500 hover:text-red-700 uppercase tracking-wider">✕</button>
                                </div>
                            )}
                            <div className={inputSurfaceClass}>
                                <input ref={fileInputRef} type="file" hidden accept="image/*,application/pdf,.doc,.docx,.txt" onChange={handleFileAttach} />
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className={`min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isJotformTheme ? 'bg-[#f6ece5] text-[#8d4c26] hover:bg-[#ecd9cc]' : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:text-primary-400 dark:hover:bg-primary-900/20'}`}
                                    title="Attach file"
                                >
                                    <PaperclipIcon className="w-4 h-4" />
                                </button>
                                <input id="widgetMessageInput" name="message" autoComplete="off" aria-label="Chat message input" value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendText()} placeholder="Type here..." className={textInputClass} />
                                <button onClick={() => handleSendText()} disabled={!inputValue.trim() || isTyping} className={`min-w-[44px] min-h-[44px] w-12 h-12 sm:w-10 sm:h-10 text-white flex items-center justify-center disabled:opacity-50 ${isJotformTheme ? 'rounded-2xl shadow-lg' : 'rounded-xl bg-primary-600'}`} style={{ backgroundColor: config.headerColor }}><SendIcon className="w-4 h-4" /></button>
                            </div>
                        </>
                    ) : activeTab === 'voice' ? (
                        <div className={voicePanelClass}>
                            {connectionState === 'active' ? (
                                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                                    {!isCCEnabled && <div className={activeVoiceHeaderClass}>
                                            <span className={`text-sm font-semibold ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-500 dark:text-gray-300'}`}>{isAssistantSpeaking ? 'Talking' : 'Listening'}</span>
                                            <div className="flex items-center gap-1.5">
                                                <div className={`w-2 h-2 rounded-full ${isJotformTheme ? 'bg-[#d9c8ff]' : 'bg-primary-300'} animate-bounce`}></div>
                                                <div className={`w-2 h-2 rounded-full ${isJotformTheme ? 'bg-[#c9b8ff]' : 'bg-primary-400'} animate-bounce`} style={{ animationDelay: '120ms' }}></div>
                                                <div className={`w-2 h-2 rounded-full ${isJotformTheme ? 'bg-[#b29aff]' : 'bg-primary-500'} animate-bounce`} style={{ animationDelay: '240ms' }}></div>
                                            </div>
                                            <span className={`text-xl font-mono font-black tracking-widest ${isJotformTheme ? 'text-[#7b3416]' : 'text-primary-600'}`}>{formatDuration(callDuration)}</span>
                                    </div>}
                                    <div className={`${activeVoiceBodyClass} ${isCCEnabled ? 'px-0 pb-0 pt-0' : ''}`}>
                                        {isCCEnabled ? (
                                            <div className={`${voiceTranscriptPanelClass} h-full mx-0 mb-0 rounded-none border-0 px-3 py-3`}>
                                                <div className={`mb-2 text-[10px] font-black uppercase tracking-[0.22em] ${isJotformTheme ? 'text-[#b08f80]' : 'text-gray-400'}`}>Live Transcript</div>
                                                <div className="space-y-3">
                                                    {liveVoiceTranscript.length === 0 ? (
                                                        <div className={`text-sm font-medium ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-500 dark:text-gray-400'}`}>Closed captions will appear here as the conversation happens.</div>
                                                    ) : liveVoiceTranscript.map((entry) => (
                                                        <div key={entry.id} className={`flex items-end gap-2 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                            {entry.role === 'assistant' && <div className="w-6 h-6 rounded-full overflow-hidden shrink-0"><img src={config.avatarUrl} className="w-full h-full object-cover" alt="avatar" /></div>}
                                                            <div
                                                                className={`max-w-[82%] px-4 py-2 text-sm rounded-2xl ${entry.role === 'user' ? 'text-white rounded-br-none' : assistantBubbleClass}`}
                                                                style={entry.role === 'user' ? { backgroundColor: config.headerColor } : {}}
                                                            >
                                                                {entry.text}
                                                            </div>
                                                        </div>
                                                    ))}
                                                    <div ref={voiceTranscriptEndRef} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="min-h-full flex items-center justify-center py-2">
                                                <div className={`${activeVoiceCardClass} text-center`}>
                                                    <div className={`relative mx-auto mb-6 flex items-center justify-center ${isMinimalLayout ? 'h-28 w-28' : 'h-40 w-40'}`}>
                                                        <div aria-hidden="true" className="absolute inset-0">
                                                            {Array.from({ length: 16 }, (_, index) => (
                                                                <div key={index} className="absolute inset-0" style={{ transform: `rotate(${index * 22.5}deg)` }}>
                                                                    <span className={`absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-primary-500 ${isAssistantSpeaking ? 'voice-particle h-2 w-2' : connectionState === 'active' ? 'voice-particle-listening h-1.5 w-1.5' : 'h-1.5 w-1.5 opacity-40'}`} style={{ backgroundColor: accentColor, animationDelay: `${index * 55}ms` }} />
                                                                </div>
                                                            ))}
                                                        </div>
                                                        <div className={`relative overflow-hidden rounded-full border-4 ${isMinimalLayout ? 'h-24 w-24' : 'h-32 w-32'} ${isJotformTheme ? 'border-[#f2e2d8] bg-[#f8ebe3]' : 'border-white bg-gray-100 dark:border-white/10'}`}>
                                                            <img src={config.avatarUrl} className="h-full w-full object-cover" alt="avatar" />
                                                        </div>
                                                    </div>
                                                    <p className={`mt-1 ${isMinimalLayout ? 'text-xs' : 'text-sm'} font-bold uppercase tracking-[0.16em] ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-400 dark:text-gray-400'}`}>{universalVoiceRole}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <div className={activeVoiceControlsClass}>
                                        <button aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={isMuted} onClick={toggleMute} className={`${isMinimalLayout ? 'min-w-[46px] min-h-[46px] w-12 h-12' : 'min-w-[56px] min-h-[56px] w-14 h-14'} flex items-center justify-center rounded-full border shadow-lg transition-all ${isMuted ? 'bg-red-500 text-white border-red-500' : isJotformTheme ? 'bg-[#eef0ff] text-[#4c5188] border-[#e0e4fb]' : 'bg-white text-primary-600 border-white dark:bg-[#151924] dark:border-white/10'}`}>{isMuted ? <MicOffIcon className={`${isMinimalLayout ? 'w-5 h-5' : 'w-6 h-6'}`} /> : <MicIcon className={`${isMinimalLayout ? 'w-5 h-5' : 'w-6 h-6'}`} />}</button>
                                        <button aria-label="Closed captions" aria-pressed={isCCEnabled} onClick={() => setIsCCEnabled(!isCCEnabled)} className={`${isMinimalLayout ? 'min-w-[46px] min-h-[46px] w-12 h-12' : 'min-w-[56px] min-h-[56px] w-14 h-14'} rounded-full flex items-center justify-center shadow-lg transition-colors ${isCCEnabled ? 'text-white' : isJotformTheme ? 'bg-white text-[#7b3416] border border-[#ead9cf]' : 'bg-white text-gray-400 border border-gray-100 dark:bg-[#151924] dark:border-white/10'}`} style={isCCEnabled ? { backgroundColor: accentColor } : {}}><Captions className={`${isMinimalLayout ? 'w-5 h-5' : 'w-6 h-6'}`} /></button>
                                        <button aria-label="End call" onClick={stopChat} className={`${isMinimalLayout ? 'min-w-[54px] min-h-[54px] w-14 h-14' : 'min-w-[64px] min-h-[64px] w-16 h-16'} bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl border-4 border-white/20 active:scale-95`}><PhoneOffIcon className={`${isMinimalLayout ? 'w-5 h-5' : 'w-6 h-6'}`} /></button>
                                    </div>
                                </div>
                            ) : connectionState === 'connecting' ? (
                                <div className="flex-1 flex flex-col items-center justify-center px-5 py-4 text-center">
                                    <div className={`${voiceCardClass} relative overflow-hidden text-center`}>
                                        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary-500/10 to-transparent pointer-events-none"></div>
                                        <div className="relative mx-auto mb-5 h-28 w-28">
                                            <div className="absolute inset-0 rounded-full border border-primary-300/60 animate-ping"></div>
                                            <div className="absolute inset-2 rounded-full border-2 border-primary-400/30 animate-pulse"></div>
                                            <div className="absolute inset-4 overflow-hidden rounded-full border-4 border-white shadow-xl"><img src={config.avatarUrl} className="h-full w-full object-cover" alt="avatar" /></div>
                                        </div>
                                        <div className={`mb-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] ${isJotformTheme ? 'bg-[#f6ece5] text-[#7b3416]' : 'bg-primary-50 text-primary-600 dark:bg-primary-500/10'}`}>
                                            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse"></span>
                                            Connecting
                                        </div>
                                        <h3 className={`text-2xl font-black ${isJotformTheme ? 'text-[#7b3416]' : 'text-gray-900 dark:text-white'}`}>Starting your call</h3>
                                        <p className={`mx-auto mt-2 max-w-[240px] text-xs leading-relaxed ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-500 dark:text-gray-400'}`}>
                                            Preparing the microphone and connecting to {config.assistantName}.
                                        </p>
                                        <button aria-label="Cancel call" onClick={stopChat} className="mx-auto mt-6 min-w-[56px] min-h-[56px] w-14 h-14 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-red-500/20 border-4 border-white/30 active:scale-95"><PhoneOffIcon className="w-5 h-5" /></button>
                                    </div>
                                </div>
                            ) : connectionState === 'ended' ? (
                                <div className="flex-1 flex flex-col items-center justify-center px-5 py-4 text-center">
                                    <div className={`${voiceCardClass} text-center`}>
                                        <div className="mx-auto mb-4 h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-lg"><img src={config.avatarUrl} className="h-full w-full object-cover" alt="avatar" /></div>
                                        <p className={`mt-1 text-xs font-bold uppercase tracking-[0.16em] ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-400'}`}>{universalVoiceRole}</p>
                                        <div className={`mt-5 rounded-2xl px-4 py-3 ${isJotformTheme ? 'bg-[#f6ece5]' : 'bg-gray-50 dark:bg-white/5'}`}>
                                            <div className="flex items-center justify-center gap-2 text-sm font-bold text-gray-600 dark:text-gray-300"><PhoneOffIcon className="w-4 h-4" /> Call ended</div>
                                            <div className={`mt-1 font-mono text-xl font-black ${isJotformTheme ? 'text-[#7b3416]' : 'text-primary-600'}`}>{formatDuration(callDuration)}</div>
                                        </div>
                                        {endedForInactivity && <p className="mt-3 text-xs text-gray-500" role="status">Ended because no reply was received.</p>}
                                        <div className="mt-5 grid grid-cols-2 gap-2">
                                            <button onClick={restartVoiceChat} className={`min-h-[48px] rounded-xl border px-3 text-xs font-black shadow-sm transition-all ${isJotformTheme ? 'border-[#dfc6b8] text-[#7b3416] hover:bg-[#f6ece5]' : 'border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-white dark:hover:bg-white/5'}`}>Call Again</button>
                                            <button onClick={() => { resetConnection(); setActiveTab('chat'); }} className={`min-h-[48px] rounded-xl border px-3 text-xs font-black shadow-sm transition-all ${isJotformTheme ? 'border-[#dfc6b8] text-[#7b3416] hover:bg-[#f6ece5]' : 'border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-white dark:hover:bg-white/5'}`}>Back to Chat</button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center px-5 py-4">
                                    <div className={`${voiceCardClass} text-center`}>
                                        <div className="relative mx-auto mb-5 h-28 w-28">
                                            <div className="absolute inset-0 rounded-full bg-primary-400/15 animate-pulse"></div>
                                            <div className="absolute inset-2 rounded-full border border-primary-300/50"></div>
                                            <div className="absolute inset-4 overflow-hidden rounded-full border-4 border-white shadow-xl"><img src={config.avatarUrl} className="h-full w-full object-cover" alt="avatar" /></div>
                                        </div>
                                        <p className={`mt-1 text-xs font-bold uppercase tracking-[0.16em] ${isJotformTheme ? 'text-[#8b5938]' : 'text-gray-400'}`}>{universalVoiceRole}</p>
                                        {connectionState === 'error' && voiceError && <p role="alert" className="mt-3 text-sm text-red-600">{voiceError.message}</p>}
                                        <div className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] ${isJotformTheme ? 'bg-[#f6ece5] text-[#7b3416]' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300'}`}><span className="h-1.5 w-1.5 rounded-full bg-current"></span> Ready to listen</div>
                                        <button onClick={() => { void startChat(); }} className={`mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl px-6 py-3 text-sm font-black text-white shadow-lg shadow-primary-500/20 active:scale-[0.98]`} style={{ backgroundColor: config.headerColor }}><MicIcon className="w-5 h-5" /> Talk to {config.assistantName}</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : activeTab === 'history' ? (
                         <div className={`flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar text-left ${isJotformTheme ? 'bg-[#fffaf6]' : 'bg-gray-50 dark:bg-[#0B0C10]'}`}>
                            <h3 className={`px-1 ${isJotformTheme ? 'text-[11px] font-bold uppercase tracking-[0.22em] text-[#b08f80]' : 'text-[11px] font-black text-gray-400 uppercase tracking-widest'}`}>Session History</h3>
                            {isLoadingHistory ? (<div className="text-center py-10"><div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto"></div></div>) : (
                                <div className="space-y-3">
                                    {historyList.map((item, idx) => (
                                        <button key={item.id || idx} className={`${historyCardClass} w-full text-left`} onClick={() => openHistoryConversation(item)}>
                                            <div className="flex justify-between items-start gap-3 mb-2">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isJotformTheme ? 'bg-[#f3e4db] text-[#7b3416]' : 'bg-primary-100 dark:bg-primary-900/30 text-primary-600'}`}>
                                                        <MessageSquareIcon className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className={`truncate transition-colors ${isJotformTheme ? 'text-sm font-black text-[#7b3416]' : 'text-xs font-bold text-gray-900 dark:text-white uppercase tracking-tight group-hover:text-primary-600'}`}>{item.contact_name || `Session #${idx+1}`}</h4>
                                                        <p className={`mt-1 truncate ${isJotformTheme ? 'text-[11px] text-[#8b5938]' : 'text-[10px] text-gray-500'}`}>{item.last_message_preview || 'No preview available yet.'}</p>
                                                    </div>
                                                </div>
                                                <span className={`whitespace-nowrap text-[10px] font-medium ${isJotformTheme ? 'text-[#b08f80]' : 'text-gray-400'}`}>{formatRelativeDate(item.updated_at)}</span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                         </div>
                    ) : (
                         <div className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-[#0B0C10] space-y-4 custom-scrollbar text-left">
                            <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Appointments & Bookings</h3>
                            {isLoadingHistory ? (
                                <div className="text-center py-10"><div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto"></div></div>
                            ) : (() => {
                                const allBookings = bookingList.length > 0
                                    ? bookingList
                                    : historyList.flatMap((s: any) => (s.calendar_events || []).map((ev: any) => ({ ...ev, sessionId: s.id })));
                                if (allBookings.length === 0) return (
                                    <div className="text-center py-12">
                                        <CalendarIcon className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">No bookings yet</p>
                                        <p className="text-[9px] text-gray-300 dark:text-gray-600 mt-1">Bookings made through the AI will appear here</p>
                                    </div>
                                );
                                return (
                                    <div className="space-y-3">
                                        {allBookings.map((ev: any, idx: number) => (
                                            <div key={ev.id || idx} className="bg-white dark:bg-[#1A1D23] p-4 rounded-xl border border-gray-100 dark:border-white/5 hover:border-primary-500/30 transition-all shadow-sm">
                                                <div className="flex items-start justify-between gap-2 mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-7 h-7 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 shrink-0"><CalendarIcon className="w-3.5 h-3.5" /></div>
                                                        <p className="text-[11px] font-black text-gray-900 dark:text-white uppercase tracking-tight">{ev.title || 'Appointment'}</p>
                                                    </div>
                                                    <span className="text-[8px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full uppercase tracking-widest shrink-0">Booked</span>
                                                </div>
                                                <div className="ml-9 space-y-1">
                                                    {(ev.contact_name || ev.customer_name) && <p className="text-[10px] text-gray-600 dark:text-gray-300 font-semibold">👤 {ev.contact_name || ev.customer_name}</p>}
                                                    {(ev.date || ev.event_date || ev.time || ev.event_time) && <p className="text-[10px] text-gray-600 dark:text-gray-300 font-semibold">📅 {ev.date || ev.event_date} {(ev.time || ev.event_time) && `at ${ev.time || ev.event_time}`}</p>}
                                                    {ev.location && <p className="text-[10px] text-gray-500 font-semibold truncate">📍 {ev.location}</p>}
                                                    {ev.phone && <p className="text-[10px] text-gray-500 font-semibold">📞 {ev.phone}</p>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                         </div>
                    )
                )}
            </div>

            <div className={footerShellClass}>
                <div className={`h-16 flex items-center justify-around relative ${isJotformTheme ? 'after:absolute after:left-8 after:right-8 after:top-0 after:h-px after:bg-[#e5d4ca]' : ''}`}>
                    {config.enableChat !== false && <button onClick={() => setActiveTab('chat')} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'chat' ? navActiveClass : navInactiveClass}`}><MessageSquareIcon className="w-5 h-5" /><span className={`text-[9px] font-black ${isJotformTheme ? '' : 'uppercase'}`}>Chat</span></button>}
                    {config.enableVoice !== false && <button onClick={() => setActiveTab('voice')} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'voice' ? navActiveClass : navInactiveClass}`}><VoiceBarIcon className="w-5 h-5" /><span className={`text-[9px] font-black ${isJotformTheme ? '' : 'uppercase'}`}>Voice</span></button>}
                    <button onClick={async () => {
                        setActiveTab('bookings');
                        if (mode === 'widget' && workspaceId) {
                            try {
                                const response = await fetch(apiUrl('/api/public/conversation/history'), {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        workspace_id: workspaceId,
                                        conversation_id: activeConversationId,
                                        phone: normalizePhone(guestPhone) || null,
                                        email: guestEmail.toLowerCase().trim() || null,
                                    }),
                                });
                                const payload = await response.json().catch(() => ({}));
                                if (response.ok) {
                                    setHistoryList(Array.isArray(payload.conversations) ? payload.conversations : []);
                                    setBookingList(Array.isArray(payload.bookings) ? payload.bookings : []);
                                }
                            } catch (error) {
                                console.error('[ChatbotPreview] public bookings refresh error:', error);
                            }
                        } else if (guestEmail || guestPhone || activeConversationId) {
                            fetchHistory();
                        }
                    }} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'bookings' ? navActiveClass : navInactiveClass}`}><CalendarIcon className="w-5 h-5" /><span className={`text-[9px] font-black ${isJotformTheme ? '' : 'uppercase'}`}>Bookings</span></button>
                    {config.enableHistory !== false && <button onClick={async () => {
                        setActiveTab('history');
                        if (mode === 'widget' && workspaceId) {
                            try {
                                const response = await fetch(apiUrl('/api/public/conversation/history'), {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        workspace_id: workspaceId,
                                        conversation_id: activeConversationId,
                                        phone: normalizePhone(guestPhone) || null,
                                        email: guestEmail.toLowerCase().trim() || null,
                                    }),
                                });
                                const payload = await response.json().catch(() => ({}));
                                if (response.ok) {
                                    setHistoryList(Array.isArray(payload.conversations) ? payload.conversations : []);
                                    setBookingList(Array.isArray(payload.bookings) ? payload.bookings : []);
                                }
                            } catch (error) {
                                console.error('[ChatbotPreview] public history refresh error:', error);
                            }
                        } else if (guestEmail || guestPhone || activeConversationId) {
                            fetchHistory();
                        }
                    }} className={`flex-1 flex flex-col items-center gap-1 transition-colors ${activeTab === 'history' ? navActiveClass : navInactiveClass}`}><ClockIcon className="w-5 h-5" /><span className={`text-[9px] font-black ${isJotformTheme ? '' : 'uppercase'}`}>History</span></button>}
                </div>
                <p className={`text-center pb-2 opacity-70 ${isJotformTheme ? 'text-[10px] font-medium text-[#b08f80]' : 'text-[8px] font-black text-gray-400 uppercase tracking-widest opacity-50'}`}>Powered by coreply.my</p>
            </div>
        </div>
    );
};
export default ChatbotPreview;
