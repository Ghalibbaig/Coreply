
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../atoms';
import { supabase, isBrowserOnline } from '../../lib/supabase';
import { InboxConversation, InboxMessage, AgentChannel, Workspace, TicketStatus, TicketPriority, CannedResponse, Contact, Agent } from '../../types';
import {
    Search as SearchIcon,
    Monitor as MonitorIcon,
    Send as SendIcon,
    Inbox as InboxIcon,
    ChevronDown as ChevronDownIcon,
    StickyNote as NoteIcon,
    ArrowLeft as ArrowLeftIcon,
    CalendarDays as CalendarIcon,
    Trash2 as TrashIcon,
    ListFilter as FilterIcon,
    UserRound as UserIcon,
    Tag as TagIcon,
    Phone as PhoneIcon,
    Globe as GlobeIcon,
    Plus as PlusIcon,
    Zap as LightningIcon,
    Pencil as EditIcon,
    Menu as MenuIcon,
    X as CloseIcon,
    EllipsisVertical as MenuVerticalIcon,
    Sparkles as SparklesIcon,
    AlertTriangle as AlertTriangleIcon,
    Clock as ClockIcon,
    MessageSquare as MessageSquareIcon,
    Bot as BotIcon,
    PhoneOutgoing as PhoneOutgoingIcon,
    Paperclip as PaperclipIcon,
} from 'lucide-react';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { TikTokIcon } from '../icons/TikTokIcon';
import { TelegramIcon } from '../icons/TelegramIcon';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import MobileDrawerHeader from './common/MobileDrawerHeader';
import { AsyncStateFrame, SplitPanelLayout } from '../layouts';

const isUploadedContactPhoto = (src?: string) => Boolean(src && !src.includes('dicebear.com'));

const BlankContactAvatar: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400 ring-1 ring-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10 ${className}`} aria-hidden="true">
        <UserIcon className="h-[52%] w-[52%]" strokeWidth={1.75} />
    </span>
);

const ContactAvatar: React.FC<{ src?: string; className?: string }> = ({ src, className = 'h-10 w-10' }) => {
    if (!isUploadedContactPhoto(src)) return <BlankContactAvatar className={className} />;
    return <img src={src} alt="" className={`${className} shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-white/10`} />;
};

type InboxSplitPane = 'left' | 'center' | 'right';

const CHANNEL_ICONS: Record<string, React.FC<any>> = {
    web: MonitorIcon,
    website: MonitorIcon,
    whatsapp: WhatsAppIcon,
    facebook: FacebookIcon,
    messenger: FacebookIcon,
    instagram: InstagramIcon,
    facebook_comment: FacebookIcon,
    facebook_comments: FacebookIcon,
    instagram_comment: InstagramIcon,
    instagram_comments: InstagramIcon,
    voice: PhoneOutgoingIcon,
    call: PhoneOutgoingIcon,
    tiktok: TikTokIcon,
    telegram: TelegramIcon,
    chat: MonitorIcon,
    email: InboxIcon,
    sms: MessageSquareIcon,
    flows: SparklesIcon,
    integrations: SparklesIcon
};

const CHANNEL_ICON_BADGE_CLASSES: Record<string, string> = {
    web: 'bg-violet-50 text-violet-600 border border-violet-100 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-500/20',
    website: 'bg-violet-50 text-violet-600 border border-violet-100 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-500/20',
    whatsapp: 'bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-500/20',
    facebook: 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-500/20',
    messenger: 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-500/20',
    facebook_comment: 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-500/20',
    facebook_comments: 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-500/20',
    instagram: 'bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-100 dark:bg-fuchsia-900/20 dark:text-fuchsia-300 dark:border-fuchsia-500/20',
    instagram_comment: 'bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-100 dark:bg-fuchsia-900/20 dark:text-fuchsia-300 dark:border-fuchsia-500/20',
    instagram_comments: 'bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-100 dark:bg-fuchsia-900/20 dark:text-fuchsia-300 dark:border-fuchsia-500/20',
    tiktok: 'bg-gray-100 text-gray-800 border border-gray-200 dark:bg-white/10 dark:text-white dark:border-white/15',
    telegram: 'bg-sky-50 text-sky-600 border border-sky-100 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-500/20',
    voice: 'bg-amber-50 text-amber-600 border border-amber-100 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-500/20',
    call: 'bg-amber-50 text-amber-600 border border-amber-100 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-500/20',
    email: 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-600/40',
    sms: 'bg-primary-50 text-primary-600 border border-primary-100 dark:bg-primary-900/20 dark:text-primary-300 dark:border-primary-500/20',
};

const normalizePhone = (value?: string | null) => {
    const raw = (value || '').trim();
    if (!raw || raw === 'Unknown') return '';
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return raw.startsWith('+') ? `+${digits}` : digits;
};

const SOCIAL_HANDLE_FILTERS: Array<{ label: string; value: string; Icon: React.FC<any>; activeClass: string; inactiveClass: string; isDefault?: boolean }> = [
    { label: 'All', value: 'All', Icon: InboxIcon, activeClass: 'bg-primary-600 text-white shadow-sm', inactiveClass: 'bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300', isDefault: true },
    { label: 'Website', value: 'web', Icon: MonitorIcon, activeClass: 'bg-violet-600 text-white shadow-sm', inactiveClass: 'bg-white text-violet-600 dark:bg-white/10 dark:text-violet-300', isDefault: true },
    { label: 'WhatsApp', value: 'whatsapp', Icon: WhatsAppIcon, activeClass: 'bg-[#25D366] text-white shadow-sm', inactiveClass: 'bg-white text-[#128C7E] dark:bg-white/10 dark:text-[#25D366]', isDefault: true },
    { label: 'Facebook', value: 'facebook', Icon: FacebookIcon, activeClass: 'bg-[#1877F2] text-white shadow-sm', inactiveClass: 'bg-white text-[#1877F2] dark:bg-white/10', isDefault: true },
    { label: 'Instagram', value: 'instagram', Icon: InstagramIcon, activeClass: 'bg-gradient-to-br from-[#fdf497] via-[#fd5949] to-[#285AEB] text-white shadow-sm', inactiveClass: 'bg-white text-[#d6249f] dark:bg-white/10', isDefault: true },
    { label: 'TikTok', value: 'tiktok', Icon: TikTokIcon, activeClass: 'bg-black text-white shadow-sm', inactiveClass: 'bg-white text-black dark:bg-white/10 dark:text-white' },
    { label: 'Telegram', value: 'telegram', Icon: TelegramIcon, activeClass: 'bg-[#229ED9] text-white shadow-sm', inactiveClass: 'bg-white text-[#229ED9] dark:bg-white/10' },
    { label: 'FB Comments', value: 'facebook_comments', Icon: FacebookIcon, activeClass: 'bg-blue-600 text-white shadow-sm', inactiveClass: 'bg-white text-blue-600 dark:bg-white/10 dark:text-blue-300' },
    { label: 'IG Comments', value: 'instagram_comments', Icon: InstagramIcon, activeClass: 'bg-fuchsia-600 text-white shadow-sm', inactiveClass: 'bg-white text-fuchsia-600 dark:bg-white/10 dark:text-fuchsia-300' },
    { label: 'Comments', value: 'comments', Icon: MessageSquareIcon, activeClass: 'bg-primary-500 text-white shadow-sm', inactiveClass: 'bg-white text-primary-600 dark:bg-white/10 dark:text-primary-300' },
];

const InboxChatMessage: React.FC<{
    message: InboxMessage; 
    onDeleteRequest: (id: string) => void;
    onCheckboxChange?: (id: string, isChecked: boolean) => void;
    isChecked?: boolean;
    showCheckbox?: boolean;
}> = ({ message, onDeleteRequest, onCheckboxChange, isChecked, showCheckbox }) => {
    const isUser = message.role === 'user';
    const isNote = message.type === 'note';

    if (isNote) {
        return (
            <div className="flex items-center justify-center my-2 px-4 group relative fade-in zoom-in-95 duration-300">
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-500/20 rounded-xl px-5 py-3 max-w-[85%] text-sm text-yellow-800 dark:text-yellow-200/80 flex items-start gap-3 shadow-sm relative">
                    <NoteIcon className="w-4 h-4 text-yellow-600 dark:text-yellow-500 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-bold text-yellow-700 dark:text-yellow-500 text-xs uppercase mr-2 tracking-wider truncate line-clamp-1 block max-w-[180px]">Internal Note</span>
                        <p className="leading-relaxed whitespace-pre-wrap font-semibold text-xs md:text-sm line-clamp-4" title={message.text}>{message.text}</p>
                        <div className="text-[9px] font-bold text-yellow-600/60 mt-1 uppercase text-right truncate line-clamp-1">
                            {new Date(message.timestamp).toLocaleString()}
                            {message.pending && ' · Pending'}
                        </div>
                    </div>
                    <button 
                        onClick={() => onDeleteRequest(message.id)} 
                        className="opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 bg-white dark:bg-gray-800 p-1.5 rounded-full shadow-md text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all border border-gray-100 dark:border-white/10 scale-90 hover:scale-100"
                        title="Delete Note"
                    >
                        <TrashIcon className="w-3 h-3" />
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className={`flex items-end gap-2 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300 group relative`}>
            {showCheckbox && onCheckboxChange && message.type !== 'note' && (
                <div className={`absolute top-1/2 -translate-y-1/2 z-10 ${isUser ? 'left-0' : 'right-0'}`}>
                    <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => onCheckboxChange(message.id, e.target.checked)}
                        className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:bg-gray-700 dark:border-gray-600 cursor-pointer"
                    />
                </div>
            )}
            
            <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[88%] sm:max-w-[75%] relative ${showCheckbox ? (isUser ? 'mr-6' : 'ml-6') : ''}`}>
                <div className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm leading-relaxed shadow-sm font-medium relative transition-all ${isUser ? 'bg-gradient-to-br from-primary-600 to-primary-700 text-white rounded-[20px] rounded-tr-sm shadow-primary-500/20' : 'bg-white dark:bg-gradient-to-br dark:from-[#1A1D23] dark:to-[#1F2229] text-gray-900 dark:text-gray-100 border border-gray-100 dark:border-white/10 rounded-[20px] rounded-tl-sm'}`}>
                    {message.type === 'file' && /^https?:\/\//.test(message.text) ? (
                        /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(message.text) ? (
                            <img src={message.text} alt="attachment" className="max-w-[220px] rounded-xl object-cover shadow-sm" />
                        ) : (
                            <a href={message.text} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline opacity-90 hover:opacity-100 break-all">
                                <span>📎</span><span className="text-xs truncate line-clamp-1 max-w-[120px]" title={message.text}>{message.text.split('/').pop()?.split('?')[0] || 'File'}</span>
                            </a>
                        )
                    ) : message.type === 'file' ? (
                        <p className="whitespace-pre-wrap opacity-80 line-clamp-2" title={message.text}>{message.text}</p>
                    ) : (
                        <p className="whitespace-pre-wrap line-clamp-4" title={message.text}>{message.text}</p>
                    )}
                    <button 
                        onClick={() => onDeleteRequest(message.id)} 
                        className={`opacity-0 group-hover:opacity-100 absolute -top-2 ${isUser ? '-left-2' : '-right-2'} bg-white dark:bg-gray-800 p-1.5 rounded-full shadow-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all border border-gray-100 dark:border-white/10 z-10 scale-90 hover:scale-110 min-w-[44px] min-h-[44px] flex items-center justify-center sm:min-w-0 sm:min-h-0`}
                        title="Delete Message"
                    >
                        <TrashIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                </div>
                <div className={`text-[9px] sm:text-[10px] font-bold text-gray-400 mt-1 px-1 uppercase tracking-wider opacity-60 flex items-center gap-1 truncate line-clamp-1 max-w-[80px] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    title={new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}>
                    {new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    {message.pending && ' · Pending'}
                </div>
            </div>

        </div>
    )
};

const FilterMenu: React.FC<{ 
    label: string; 
    options: string[]; 
    value: string; 
    onChange: (val: string) => void; 
    icon: React.FC<any>; 
    useKebabIcon?: boolean; 
}> = ({ label, options, value, onChange, icon: Icon, useKebabIcon = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    return (
        <div className="relative" ref={menuRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold transition-colors ${value !== 'All' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:text-gray-900 dark:bg-white/5 dark:text-gray-300 dark:hover:text-white'}`}
            >
                {useKebabIcon ? <MenuVerticalIcon className="w-3.5 h-3.5" /> : <Icon className="w-3 h-3" />}
                {!useKebabIcon && <span>{value === 'All' ? label : value}</span>}
                {!useKebabIcon && <ChevronDownIcon className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />}
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl z-[110] py-1 overflow-hidden fade-in zoom-in-95 origin-top-left">
                    <button onClick={() => { onChange('All'); setIsOpen(false); }} className="w-full text-left px-4 py-2 text-[10px] font-bold text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5 uppercase tracking-widest">Show All</button>
                    <div className="h-px bg-gray-100 dark:bg-white/5 my-1"></div>
                    {options.map(opt => (
                        <button 
                            key={opt}
                            onClick={() => { onChange(opt); setIsOpen(false); }}
                            className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors ${value === opt ? 'text-primary-600 bg-primary-50 dark:bg-primary-900/30' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'}`}
                        >
                            {opt}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

interface UnifiedInboxScreenProps {
    workspaces?: Workspace[];
    onBookingClick?: (date: Date) => void;
    title?: string;
    showWorkspaceIdentity?: boolean;
    showWorkspaceSelector?: boolean;
    initialConversationId?: string | null;
    onConversationIdReset?: () => void;
    brandLabel?: string;
    onBrandClick?: () => void;
}

const UnifiedInboxScreen: React.FC<UnifiedInboxScreenProps> = ({ 
    workspaces = [], 
    onBookingClick, 
    title = "Unified Inbox",
    showWorkspaceIdentity = false,
    showWorkspaceSelector = false,
    initialConversationId = null,
    onConversationIdReset,
    brandLabel,
    onBrandClick,
}) => {
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
    const [conversations, setConversations] = useState<InboxConversation[]>([]);
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
    const [messageInput, setMessageInput] = useState('');
    const [inputMode, setInputMode] = useState<'reply' | 'note'>('reply');
    const [isCrmOpen, setIsCrmOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isMessagesLoading, setIsMessagesLoading] = useState(false);
    const [messagesError, setMessagesError] = useState<string | null>(null);
    const [sendErrors, setSendErrors] = useState<Record<string, { message: string; content: string }>>({});
    const [messagesReloadAttempt, setMessagesReloadAttempt] = useState(0);
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
    const [currentUserName, setCurrentUserName] = useState<string>('You');
    
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    const [isAssignMenuOpen, setIsAssignMenuOpen] = useState(false);
    
    const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
    const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
    const [selectedConversationIds, setSelectedConversationIds] = useState<Set<string>>(new Set());
    const [isConversationSelectMode, setIsConversationSelectMode] = useState(false);
    const [contactHistory, setContactHistory] = useState<any[]>([]);
    const [activeContactTab, setActiveContactTab] = useState<'history' | 'bookings' | 'timeline'>('history');

    // AI & Filter Features
    const [agents, setAgents] = useState<Agent[]>([]);
    const [agentFilter, setAgentFilter] = useState('All');
    const [aiReplySuggestions, setAiReplySuggestions] = useState<string[]>([]);
    const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
    const [isQuickReplyMenuOpen, setIsQuickReplyMenuOpen] = useState(false);
    const [cannedResponses, setCannedResponses] = useState<CannedResponse[]>([]);
    const [newCannedTitle, setNewCannedTitle] = useState('');
    const [newCannedContent, setNewCannedContent] = useState('');
    const [isManagingQuickReplies, setIsManagingQuickReplies] = useState(false);

    const [hydratedProfile, setHydratedProfile] = useState<Partial<Contact> | null>(null);

    // ── Offline Message Queueing ──────────────────────────────────────────────
    const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
    const [offlineQueue, setOfflineQueue] = useState<Array<{
        id: string; convId: string; content: string; type: string; channel?: string;
        recipientId?: string; agentId?: string; workspaceId?: string; timestamp: string; dbSynced?: boolean; providerDelivered?: boolean;
    }>>(() => {
        try { return JSON.parse(localStorage.getItem('inbox_offline_queue') || '[]'); } catch { return []; }
    });

    // Flush offline queue when we come back online
    // Fetch current user's display name once on mount
    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (user) {
                const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'You';
                setCurrentUserName(name);
            }
        });
    }, []);

    const flushOfflineQueue = useCallback(async (queue: typeof offlineQueue) => {
        if (!queue.length) return;
        const remaining: typeof offlineQueue = [];

        const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        const postWithRetry = async (url: string, options: RequestInit, attempts = 3) => {
            let lastError: unknown = null;
            for (let attempt = 1; attempt <= attempts; attempt++) {
                try {
                    const response = await fetch(url, options);
                    if (!response.ok) {
                        const errorBody = await response.text().catch(() => '');
                        throw new Error(`Provider send failed (${response.status}): ${errorBody}`);
                    }
                    return;
                } catch (error) {
                    lastError = error;
                    if (attempt < attempts) {
                        await wait(250 * attempt);
                    }
                }
            }
            throw lastError instanceof Error ? lastError : new Error('Provider send failed after retries');
        };

        for (const item of queue) {
            let dbSynced = item.dbSynced === true;
            let providerDelivered = item.providerDelivered === true;
            try {
                // Attempt provider delivery if needed
                if (item.channel && !providerDelivered) {
                    if (!item.recipientId || !item.agentId) throw new Error('Missing recipient or agent for provider delivery');
                    const { data: { session } } = await supabase.auth.getSession();
                    if (session?.access_token) {
                        await postWithRetry(`/api/integrations/${item.channel}/send`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${session.access_token}`,
                                ...(item.workspaceId ? { 'x-workspace-id': item.workspaceId } : {}),
                            },
                            body: JSON.stringify({
                                workspace_id: item.workspaceId,
                                agent_id: item.agentId,
                                recipientId: item.recipientId,
                                message: item.content,
                            }),
                        });
                        providerDelivered = true;
                    } else {
                        throw new Error('Missing auth session for provider delivery');
                    }
                }

                if (!dbSynced) {
                    const { error } = await supabase.from('inbox_messages').insert({
                        conversation_id: item.convId, role: 'agent', content: item.content, type: item.type
                    });
                    if (error) throw error;
                    dbSynced = true;
                }
            } catch (error) {
                console.error('Offline queue send failed, keeping queued item:', error);
                remaining.push({ ...item, dbSynced, providerDelivered });
                setSendErrors(prev => ({
                    ...prev,
                    [item.convId]: {
                        message: providerDelivered ? 'The reply was sent to the provider, but could not be saved. Do not resend it; it remains queued for saving.' : 'The queued message could not be sent or saved. It remains queued.',
                        content: item.content,
                    },
                }));
            }
        }
        setOfflineQueue(remaining);
        localStorage.setItem('inbox_offline_queue', JSON.stringify(remaining));
        if (remaining.length < queue.length) {
            // update optimistic messages from "pending" → sent
            setConversations(prev => prev.map(c => ({
                ...c,
                messages: c.messages.map(m => m.id.startsWith('offline-') && !remaining.some(item => item.id === m.id)
                    ? { ...m, pending: false } : m)
            })));
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const handleOnline  = () => { setIsOnline(true);  flushOfflineQueue(offlineQueue); };
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online',  handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online',  handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [offlineQueue, flushOfflineQueue]);

    // Team Members for Assignment
    const [teamMembers, setTeamMembers] = useState<{id: string; name: string; email: string; avatar: string; role: string}[]>([]);

    // CRM Edit State
    const [isEditingCrm, setIsEditingCrm] = useState(false);
    const [editCrmName, setEditCrmName] = useState('');
    const [editCrmEmail, setEditCrmEmail] = useState('');
    const [editCrmPhone, setEditCrmPhone] = useState('');
    const [editCrmLocation, setEditCrmLocation] = useState('');
    const [crmNoteInput, setCrmNoteInput] = useState('');
    const [crmActionSheet, setCrmActionSheet] = useState<{ type: 'phone' | 'email'; value: string } | null>(null);
    const [crmActionFeedback, setCrmActionFeedback] = useState<string | null>(null);
    const [crmNotes, setCrmNotes] = useState<{id: string; text: string; created_at: string}[]>([]);

    const [listWidth, setListWidth] = useState(380);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [showFilterPicker, setShowFilterPicker] = useState(false);
        // Removed legacy pane/CRM/mobile state; SplitPanelLayout now manages all pane logic
    const [enabledFilterValues, setEnabledFilterValues] = useState<string[]>(() =>
        SOCIAL_HANDLE_FILTERS.filter(item => item.isDefault).map(item => item.value)
    );
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const chatScrollRef = useRef<HTMLDivElement>(null);
        // Removed legacy mobile resize effect
    const quickReplyRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const relatedConversationIdsRef = useRef<string[]>([]);
    const crmFeedbackTimeoutRef = useRef<number | null>(null);
    // Pagination
    const MESSAGE_PAGE_SIZE = 50;
    const [hasOlderMessages, setHasOlderMessages] = useState(false);
    const [isLoadingOlder, setIsLoadingOlder] = useState(false);
    const [messageOffset, setMessageOffset] = useState(0);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [priorityFilter, setPriorityFilter] = useState('All');
    const [channelFilter, setChannelFilter] = useState('All');
    const queryClient = useQueryClient();
    const workspaceIds = useMemo(() => workspaces.map(w => w.id), [workspaces]);
    const workspaceIdsKey = useMemo(() => [...workspaceIds].sort().join('_'), [workspaceIds]);

    const activeWorkspace = workspaces.length > 0 ? workspaces[0] : null;
    const shouldSkipDemoWrite = (workspaceId?: string) => {
        // Allow writes in DEV only. In production, skip writes for demo workspaces (mock-...)
        if ((import.meta as any).env?.DEV) return false;
        const ws = workspaceId || activeWorkspace?.id;
        if (!ws) return false;
        try { return String(ws).startsWith('mock-'); } catch { return false; }
    };
    const visibleSocialFilters = SOCIAL_HANDLE_FILTERS.filter(item => item.value === 'All' || enabledFilterValues.includes(item.value));
    const pickerSocialFilters = SOCIAL_HANDLE_FILTERS.filter(item => item.value !== 'All');

    const toggleSocialFilterVisibility = (value: string) => {
        // Removed legacy split pane state/handler; SplitPanelLayout now controls pane switching
        const isEnabled = enabledFilterValues.includes(value);
        if (isEnabled) {
            const next = enabledFilterValues.filter(v => v !== value);
            setEnabledFilterValues(next);
            if (channelFilter === value) setChannelFilter('All');
            return;
        }
        setEnabledFilterValues(prev => [...prev, value]);
    };

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
                setIsStatusMenuOpen(false);
                setIsAssignMenuOpen(false);
            }
            if (quickReplyRef.current && !quickReplyRef.current.contains(e.target as Node)) setIsQuickReplyMenuOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 1024);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const fetchAgents = useCallback(async () => {
        if (workspaces.length === 0) return;
        const { data } = await supabase.from('agents').select('*').in('workspace_id', workspaces.map(w => w.id));
        if (data) setAgents(data);
    }, [workspaces]);

    const fetchTeamMembers = useCallback(async () => {
        if (workspaces.length === 0) return;
        const { data } = await supabase
            .from('workspace_members')
            .select(`user_id, role, profiles:user_id (full_name, email, avatar_url)`)
            .in('workspace_id', workspaces.map(w => w.id));
        if (data) {
            const seen = new Set<string>();
            const members = data.filter((m: any) => {
                if (seen.has(m.user_id)) return false;
                seen.add(m.user_id);
                return true;
            }).map((m: any) => ({
                id: m.user_id,
                name: m.profiles?.full_name || 'Team Member',
                email: m.profiles?.email || '',
                avatar: isUploadedContactPhoto(m.profiles?.avatar_url) ? m.profiles?.avatar_url || '' : '',
                role: m.role
            }));
            setTeamMembers(members);
        }
    }, [workspaces]);

    const fetchCannedResponses = useCallback(async () => {
        const { data } = await supabase.from('canned_responses').select('*');
        if (data) setCannedResponses(data);
    }, []);

    useEffect(() => {
        fetchAgents();
        fetchTeamMembers();
        fetchCannedResponses();
    }, [fetchAgents, fetchTeamMembers, fetchCannedResponses]);

    const conversationsQuery = useQuery<InboxConversation[]>({
        queryKey: ['inbox-conversations', workspaceIdsKey],
        enabled: workspaceIds.length > 0,
        queryFn: async () => {
            const { data, error } = await supabase
                .from('inbox_conversations')
                .select('*')
                .in('workspace_id', workspaceIds)
                .order('updated_at', { ascending: false });

            if (error) throw error;

            return (data || []).map((c: any) => ({
                id: c.id,
                workspaceId: c.workspace_id,
                contactName: c.contact_name || 'Visitor',
                contactAvatar: isUploadedContactPhoto(c.contact_avatar) ? c.contact_avatar : '',
                lastMessagePreview: c.last_message_preview || 'New conversation',
                lastMessageTimestamp: new Date(c.updated_at || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                unread: c.unread || false,
                channel: c.channel || 'web',
                agentId: c.agent_id,
                status: c.status || 'New',
                priority: c.priority || 'Medium',
                phone: c.phone || 'Unknown',
                email: c.email || 'Unknown',
                location: c.location || 'Unknown',
                tags: c.tags || ['NEW LEAD'],
                notes: c.notes || '',
                assigneeId: c.assignee_id || 'Unassigned',
                ai_enabled: c.ai_enabled !== false,
                messages: []
            }));
        },
        staleTime: 30000,
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
        retry: 2,
    });

    useEffect(() => {
        if (workspaceIds.length === 0) {
            setConversations([]);
            setIsLoading(false);
            return;
        }
        setIsLoading(conversationsQuery.isLoading || conversationsQuery.isFetching);
        if (conversationsQuery.data) {
            setConversations(conversationsQuery.data);
        }
    }, [workspaceIds.length, conversationsQuery.data, conversationsQuery.isLoading]);

    useEffect(() => {
        let channel: ReturnType<typeof supabase.channel> | null = null;

        const subscribeRealtime = () => {
            if (!isBrowserOnline() || channel) return;
            channel = supabase.channel('inbox-realtime-monitor')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, () => queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] }))
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages' }, () => queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] }))
                .subscribe();
        };

        const unsubscribeRealtime = () => {
            if (channel) {
                supabase.removeChannel(channel);
                channel = null;
            }
        };

        const handleOnline = () => subscribeRealtime();
        const handleOffline = () => unsubscribeRealtime();

        subscribeRealtime();
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            unsubscribeRealtime();
        };
    }, [workspaceIdsKey, queryClient]);

    // Keep mobile on the conversation list until the user opens a conversation.
    useEffect(() => {
        if (initialConversationId && conversations.length > 0) {
            setSelectedConversationId(initialConversationId);
            if (onConversationIdReset) onConversationIdReset();
        } else if (!isMobile && !selectedConversationId && conversations.length > 0) {
            setSelectedConversationId(conversations[0].id);
        }
    }, [initialConversationId, conversations, onConversationIdReset, selectedConversationId, isMobile]);


    const selectedConversation = conversations.find(c => c.id === selectedConversationId);

    // Virtual list for chat messages
    const chatMessages = selectedConversation?.messages ?? [];
    const msgVirtualizer = useVirtualizer({
        count: chatMessages.length,
        getScrollElement: () => chatScrollRef.current,
        estimateSize: () => 72,
        overscan: 8,
    });

    // Mark conversation as read when opened
    useEffect(() => {
        if (!selectedConversationId) return;
        const convo = conversations.find(c => c.id === selectedConversationId);
        if (!convo?.unread) return;
        // Clear unread flag in DB so the realtime badge count decrements
        supabase.from('inbox_conversations').update({ unread: false }).eq('id', selectedConversationId);
        // Optimistic local update
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, unread: false } : c));
    }, [selectedConversationId]);

    // Clear stale suggestions when switching conversations
    useEffect(() => {
        setAiReplySuggestions([]);
    }, [selectedConversation?.id]);

    const generateAiSuggestions = async () => {
        if (!selectedConversation || selectedConversation.messages.length === 0) return;
        setIsGeneratingSuggestions(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            if (!token || !selectedConversation.workspaceId || !selectedConversation.agentId) {
                setAiReplySuggestions([]);
                return;
            }

            const context = selectedConversation.messages.slice(-5).map(m => `${m.role}: ${m.text}`).join('\n');
            const response = await fetch('/api/gemini/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    'x-workspace-id': selectedConversation.workspaceId,
                },
                body: JSON.stringify({
                    workspace_id: selectedConversation.workspaceId,
                    agent_id: selectedConversation.agentId,
                    message:
                        'Return exactly 3 short professional replies for this conversation. Output strict JSON array of 3 strings only. Context:\n' +
                        context,
                    conversationHistory: selectedConversation.messages.slice(-8).map(m => ({
                        role: m.role === 'user' ? 'user' : 'assistant',
                        content: m.text,
                    })),
                }),
            });

            const data = await response.json().catch(() => ({}));
            const raw = typeof data.response === 'string' ? data.response : '';
            if (!raw) {
                setAiReplySuggestions([]);
                return;
            }

            let suggestions: string[] = [];
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    suggestions = parsed.map((item) => String(item)).filter(Boolean).slice(0, 3);
                }
            } catch {
                suggestions = raw
                    .split('\n')
                    .map((line: string) => line.replace(/^[-\d\.)\s]+/, '').trim())
                    .filter(Boolean)
                    .slice(0, 3);
            }

            setAiReplySuggestions(suggestions);
        } catch (e) {
            console.error('AI suggestions failed:', e);
        } finally {
            setIsGeneratingSuggestions(false);
        }
    };

    const findRelatedConversationIds = async (convo: InboxConversation) => {
        const normalizedPhone = normalizePhone(convo.phone);
        const hasEmail = convo.email && convo.email !== 'Unknown' && convo.email.includes('@');
        const isNamed = convo.contactName && !['Visitor', 'Guest', 'Unknown', ''].includes(convo.contactName);
        
        let ids = [convo.id];
        if (normalizedPhone || hasEmail || isNamed) {
            const query = supabase.from('inbox_conversations').select('id');
            if (normalizedPhone) query.eq('phone', normalizedPhone);
            else if (hasEmail) query.ilike('email', convo.email!);
            else if (isNamed) query.ilike('contact_name', convo.contactName);
            
            const { data } = await query;
            if (data) ids = data.map(c => c.id);
        }
        return ids;
    };

    useEffect(() => {
        if (!selectedConversation) {
            setContactHistory([]);
            setRecentBookings([]);
            setHydratedProfile(null);
            return;
        }
        
        const fetchContactData = async () => {
            const email = selectedConversation.email?.toLowerCase();
            const phone = normalizePhone(selectedConversation.phone);
            const relatedIds = await findRelatedConversationIds(selectedConversation);
            
            // 1. Fetch Latest Profile from CRM (Source of Truth)
            if (phone) {
                const { data: profile } = await supabase.from('contacts')
                    .select('*').eq('phone', phone).maybeSingle();
                if (profile) setHydratedProfile({ phone: profile.phone, location: profile.location, company: profile.company });
            } else if (email && email.includes('@')) {
                const { data: profile } = await supabase.from('contacts')
                    .select('*').ilike('email', email).maybeSingle();
                if (profile) setHydratedProfile({ phone: profile.phone, location: profile.location, company: profile.company });
            }

            // 2. History
            const { data: history } = await supabase.from('inbox_conversations')
                .select('id, created_at, status, last_message_preview, title')
                .in('id', relatedIds).order('created_at', { ascending: false });
            setContactHistory(history || []);

            // 3. Bookings (Identity Based)
            const bookingQuery = supabase.from('calendar_events').select('*').in('conversation_id', relatedIds);
            const { data: bookings } = await bookingQuery;
            const sortedBookings = [...(bookings || [])].sort((left, right) => {
                const leftValue = `${left.date || left.event_date || ''}T${left.time || left.event_time || '00:00'}`;
                const rightValue = `${right.date || right.event_date || ''}T${right.time || right.event_time || '00:00'}`;
                return rightValue.localeCompare(leftValue);
            });
            setRecentBookings(sortedBookings);
        };
        fetchContactData();
    }, [selectedConversation?.id, selectedConversation?.email]);

    useEffect(() => {
        if (!selectedConversationId) return;

        let active = true;
        // Reset pagination on conversation change
        setHasOlderMessages(false);
        setMessageOffset(0);

        const fetchMessages = async (appendOlder = false, offset = 0) => {
            const selected = selectedConversation;
            if (!selected) {
                setIsMessagesLoading(false);
                return;
            }
            if (!appendOlder) setIsMessagesLoading(true);
            setMessagesError(null);

            try {
                const relatedIds = await findRelatedConversationIds(selected);
                relatedConversationIdsRef.current = relatedIds;

                const { count: totalCount, error: countError } = await supabase
                    .from('inbox_messages')
                    .select('*', { count: 'exact', head: true })
                    .in('conversation_id', relatedIds);
                if (countError) throw countError;

                const from = Math.max(0, (totalCount ?? 0) - MESSAGE_PAGE_SIZE - offset);
                const to = Math.max(0, (totalCount ?? 0) - 1 - offset);
                const { data: msgs, error: messagesQueryError } = await supabase
                    .from('inbox_messages')
                    .select('*')
                    .in('conversation_id', relatedIds)
                    .order('created_at', { ascending: true })
                    .range(from, to);
                if (messagesQueryError) throw messagesQueryError;

                if (!active) return;

                setHasOlderMessages(from > 0);

                const formatted = (msgs ?? []).map((m: any) => ({
                    id: m.id,
                    role: m.role,
                    text: m.content,
                    type: m.type,
                    timestamp: m.created_at,
                }));

                setConversations(prev => prev.map(c => c.id === selectedConversationId
                    ? {
                        ...c,
                        messages: appendOlder
                            ? [...formatted, ...c.messages.filter(em =>
                                !formatted.some(fm => fm.id === em.id) && !em.id.startsWith('offline-')
                              )]
                            : formatted,
                    }
                    : c
                ));

                if (!appendOlder) {
                    setTimeout(() => {
                        if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
                    }, 100);
                }
            } catch (error) {
                console.error('Failed to load inbox messages:', error);
                if (active) {
                    setMessagesError('Messages could not be loaded. Check your connection or access permissions, then retry.');
                }
            } finally {
                if (active && !appendOlder) setIsMessagesLoading(false);
            }
        };

        fetchMessages();

        const messageSub = supabase
            .channel(`message-watch-${selectedConversationId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_messages' }, async (payload: any) => {
                const conversationId = payload?.new?.conversation_id || payload?.old?.conversation_id;
                if (!conversationId) return;

                if (relatedConversationIdsRef.current.includes(conversationId)) {
                    await fetchMessages();
                }
            })
            .subscribe();

        return () => {
            active = false;
            supabase.removeChannel(messageSub);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedConversationId, selectedConversation?.email, selectedConversation?.contactName, messagesReloadAttempt]);

    const loadOlderMessages = useCallback(async () => {
        if (isLoadingOlder || !hasOlderMessages || !selectedConversation) return;
        setIsLoadingOlder(true);
        setMessagesError(null);
        try {
            const newOffset = (selectedConversation.messages?.filter(m => !m.id.startsWith('offline-')).length ?? 0);
            const relatedIds = relatedConversationIdsRef.current.length
                ? relatedConversationIdsRef.current
                : [selectedConversationId];
            const { count: totalCount, error: countError } = await supabase
                .from('inbox_messages')
                .select('*', { count: 'exact', head: true })
                .in('conversation_id', relatedIds);
            if (countError) throw countError;
            const from = Math.max(0, (totalCount ?? 0) - MESSAGE_PAGE_SIZE - newOffset);
            const to = Math.max(0, (totalCount ?? 0) - 1 - newOffset);
            const { data: msgs, error: messagesQueryError } = await supabase
                .from('inbox_messages')
                .select('*')
                .in('conversation_id', relatedIds)
                .order('created_at', { ascending: true })
                .range(from, to);
            if (messagesQueryError) throw messagesQueryError;

            const formatted = (msgs ?? []).map((m: any) => ({ id: m.id, role: m.role, text: m.content, type: m.type, timestamp: m.created_at }));
            setHasOlderMessages(from > 0);
            setMessageOffset(newOffset + MESSAGE_PAGE_SIZE);
            setConversations(prev => prev.map(c => c.id === selectedConversationId
                ? { ...c, messages: [...formatted, ...c.messages.filter(em => !formatted.some(fm => fm.id === em.id))] }
                : c
            ));
            // Preserve scroll position when prepending
            if (chatScrollRef.current) {
                const prevHeight = chatScrollRef.current.scrollHeight;
                requestAnimationFrame(() => {
                    if (chatScrollRef.current) {
                        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight - prevHeight;
                    }
                });
            }
        } catch (error) {
            console.error('Failed to load older inbox messages:', error);
            setMessagesError('Older messages could not be loaded. Check your connection, then retry.');
        } finally {
            setIsLoadingOlder(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoadingOlder, hasOlderMessages, selectedConversation, selectedConversationId]);

    useEffect(() => {
        if (!selectedConversationId) setIsMessagesLoading(false);
    }, [selectedConversationId]);

    useEffect(() => {
        return () => {
            if (crmFeedbackTimeoutRef.current) {
                window.clearTimeout(crmFeedbackTimeoutRef.current);
            }
        };
    }, []);

    const handleSendMessage = async (textOverride?: string) => {
        const textToUse = textOverride || messageInput;
        if (!textToUse.trim() || !selectedConversationId || sendErrors[selectedConversationId]) return;
        const content = textToUse;
        const type = inputMode === 'note' ? 'note' : 'text';
        if (!textOverride) setMessageInput(''); 

        const convo = conversations.find(c => c.id === selectedConversationId);
        const channel = convo?.channel?.toLowerCase() || '';
        const PROVIDER_SEND_CHANNELS = ['whatsapp', 'facebook', 'instagram', 'messenger'];
        const providerKey = channel === 'messenger' ? 'facebook' : channel;
        const recipientId = convo?.phone && convo?.phone !== 'Unknown' ? convo?.phone : convo?.email;

        // ── If offline → queue the message ──────────────────────────────────
        if (!isOnline) {
            const queuedItem = {
                id: `offline-${Date.now()}`,
                convId: selectedConversationId,
                content,
                type,
                channel: type !== 'note' && PROVIDER_SEND_CHANNELS.includes(channel) ? providerKey : undefined,
                recipientId: recipientId || undefined,
                agentId: convo?.agentId || undefined,
                workspaceId: convo?.workspaceId || activeWorkspace?.id || undefined,
                timestamp: new Date().toISOString(),
                dbSynced: false,
            };
            const newQueue = [...offlineQueue, queuedItem];
            setOfflineQueue(newQueue);
            localStorage.setItem('inbox_offline_queue', JSON.stringify(newQueue));
            // Optimistic UI: show message as pending
            setConversations(prev => prev.map(c =>
                c.id === selectedConversationId
                    ? { ...c, messages: [...c.messages, { id: queuedItem.id, role: 'agent', text: content, type, timestamp: queuedItem.timestamp, pending: true }] }
                    : c
            ));
            setTimeout(() => { if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight; }, 50);
            return;
        }
        
        const tempId = `temp-${Date.now()}`;
        setConversations(prev => prev.map(c => {
            if (c.id === selectedConversationId) {
                return {
                    ...c,
                    messages: [...c.messages, { id: tempId, role: 'agent', text: content, type, timestamp: new Date().toISOString() }]
                };
            }
            return c;
        }));
        setTimeout(() => { if(chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight; }, 50);

        const persistMessage = async () => {
            if (shouldSkipDemoWrite(convo?.workspaceId || activeWorkspace?.id)) {
                console.warn('Skipping demo message persist in non-DEV environment.');
                return;
            }
            const { error } = await supabase.from('inbox_messages').insert({ conversation_id: selectedConversationId, role: 'agent', content, type });
            if (error) throw error;
        };

        let providerDelivered = false;
        try {
        if (type === 'note') {
            await persistMessage();
            const updatedNotes = (convo?.notes || '') + (convo?.notes ? '\n' : '') + content;
            if (!shouldSkipDemoWrite(convo?.workspaceId || activeWorkspace?.id)) {
                await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversationId);
            } else {
                console.warn('Skipping updating conversation notes for demo workspace in non-DEV environment.');
            }
            setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, notes: updatedNotes } : c));
        } else {
            // Deliver reply via provider API for social channels
            if (convo && PROVIDER_SEND_CHANNELS.includes(channel)) {
                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    const token = session?.access_token;
                    if (token && recipientId && convo.agentId) {
                        const response = await fetch(`/api/integrations/${providerKey}/send`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`,
                                ...(convo.workspaceId ? { 'x-workspace-id': convo.workspaceId } : {}),
                            },
                            body: JSON.stringify({
                                workspace_id: convo.workspaceId || activeWorkspace?.id,
                                agent_id: convo.agentId,
                                recipientId,
                                message: content,
                            }),
                        });
                        if (!response.ok) {
                            throw new Error(`Provider send failed (${response.status})`);
                        }
                        providerDelivered = true;
                    } else {
                        throw new Error('Missing auth session, recipient, or agent for provider delivery');
                    }
                } catch (err) {
                    throw new Error('Provider delivery could not be confirmed. Check the channel before resending.', { cause: err });
                }
            }

            await persistMessage();
            if (!shouldSkipDemoWrite(convo?.workspaceId || activeWorkspace?.id)) {
                await supabase.from('inbox_conversations').update({ last_message_preview: content, unread: false }).eq('id', selectedConversationId);
            } else {
                console.warn('Skipping updating conversation preview for demo workspace in non-DEV environment.');
            }
        }
        setAiReplySuggestions([]);
        } catch (error) {
            console.error('Failed to send or save inbox message:', error);
            setConversations(prev => prev.map(c => c.id === selectedConversationId
                ? { ...c, messages: c.messages.filter(message => message.id !== tempId) }
                : c));
            setSendErrors(prev => ({
                ...prev,
                [selectedConversationId]: {
                    message: providerDelivered
                        ? 'The reply was sent to the provider but could not be saved. Do not resend it; check the channel and your connection.'
                        : PROVIDER_SEND_CHANNELS.includes(channel) && type !== 'note'
                            ? 'Delivery could not be confirmed. Check the channel before resending.'
                            : 'The message could not be saved. Check your connection and try again.',
                    content,
                },
            }));
        }
    };

    const handleDeleteConversation = async (id: string) => {
        setIsDeleting(true);
        try {
            const [messagesDelete, eventsDelete] = await Promise.all([
                supabase.from('inbox_messages').delete().eq('conversation_id', id),
                supabase.from('calendar_events').delete().eq('conversation_id', id)
            ]);

            if (messagesDelete.error) throw messagesDelete.error;
            if (eventsDelete.error) throw eventsDelete.error;

            const conversationDelete = await supabase.from('inbox_conversations').delete().eq('id', id);
            if (conversationDelete.error) throw conversationDelete.error;

            setConversations(prev => prev.filter(c => c.id !== id));
            setSelectedConversationIds(prev => {
                if (!prev.has(id)) return prev;
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
            if (selectedConversationId === id) setSelectedConversationId(null);
            setConversationToDelete(null);
            await queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] });
        } catch (err) {
            console.error('Failed to delete conversation:', err);
        } finally { setIsDeleting(false); }
    };

    const toggleAiForChat = async (enabled: boolean) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, ai_enabled: enabled } : c));
        const { error } = await supabase.from('inbox_conversations').update({ ai_enabled: enabled }).eq('id', selectedConversationId);
        if (error) console.error('Failed to toggle AI:', error);
        // Clear suggestions if AI disabled
        if (!enabled) setAiReplySuggestions([]);
    };

    const assignConversation = async (agentId: string) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, assigneeId: agentId } : c));
        const { error } = await supabase.from('inbox_conversations').update({ assignee_id: agentId }).eq('id', selectedConversationId);
        if (error) console.error('Failed to assign:', error);
    };

    const saveCannedResponse = async () => {
        if (!newCannedTitle.trim() || !newCannedContent.trim()) return;
        const { error } = await supabase.from('canned_responses').insert({
            title: newCannedTitle,
            content: newCannedContent,
            workspace_id: activeWorkspace?.id
        });
        if (!error) {
            setNewCannedTitle('');
            setNewCannedContent('');
            setIsManagingQuickReplies(false);
            fetchCannedResponses();
        }
    };

    const deleteCannedResponse = async (id: string) => {
        const { error } = await supabase.from('canned_responses').delete().eq('id', id);
        if (!error) fetchCannedResponses();
    };

    const saveCrmEdits = async () => {
        if (!selectedConversation) return;
        // Update conversation record
        await supabase.from('inbox_conversations').update({
            contact_name: editCrmName,
            email: editCrmEmail,
            phone: editCrmPhone,
            location: editCrmLocation,
        }).eq('id', selectedConversation.id);
        // Update local state
        setConversations(prev => prev.map(c => c.id === selectedConversation.id ? {
            ...c, contactName: editCrmName, email: editCrmEmail, phone: editCrmPhone, location: editCrmLocation
        } : c));
        // Also update contacts table if exists
        if (editCrmEmail && editCrmEmail.includes('@')) {
            const { data: existing } = await supabase.from('contacts').select('id').ilike('email', editCrmEmail).maybeSingle();
            if (existing) {
                await supabase.from('contacts').update({ name: editCrmName, phone: editCrmPhone, location: editCrmLocation }).eq('id', existing.id);
            }
        }
        setIsEditingCrm(false);
    };

    const handleDeleteMessage = async () => {
        if (!messageToDelete || !selectedConversationId) return;
        setIsDeleting(true);
        try {
            const messageDelete = await supabase.from('inbox_messages').delete().eq('id', messageToDelete);
            if (messageDelete.error) throw messageDelete.error;

            setConversations(prev => prev.map(c =>
                c.id === selectedConversationId
                    ? { ...c, messages: c.messages.filter(m => m.id !== messageToDelete) }
                    : c
            ));
            setMessageToDelete(null);
            await queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] });
        } catch (err) { console.error(err); } finally { setIsDeleting(false); }
    };

    const handleCheckboxChange = useCallback((id: string, checked: boolean) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (checked) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }, []);

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0 || !selectedConversationId) return;
        setIsDeleting(true);
        try {
            const idsToDelete = Array.from(selectedIds);
            const messagesDelete = await supabase.from('inbox_messages').delete().in('id', idsToDelete);
            if (messagesDelete.error) throw messagesDelete.error;

            setConversations(prev => prev.map(c =>
                c.id === selectedConversationId
                    ? { ...c, messages: c.messages.filter(m => !selectedIds.has(m.id)) }
                    : c
            ));
            setSelectedIds(new Set());
            await queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] });
        } catch (err) { console.error(err); } finally { setIsDeleting(false); }
    };

    const toggleSelectAll = () => {
        if (!selectedConversation) return;
        const userMessages = selectedConversation.messages.filter(m => m.type !== 'note');
        if (selectedIds.size === userMessages.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(userMessages.map(m => m.id)));
        }
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !selectedConversation) return;
        e.target.value = '';
        // Optimistic local preview
        const reader = new FileReader();
        reader.onload = (ev) => {
            const dataUrl = ev.target?.result as string;
            setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, contactAvatar: dataUrl } : c));
        };
        reader.readAsDataURL(file);
        // Upload to Supabase storage
        try {
            const ext = file.name.split('.').pop() || 'jpg';
            const path = `avatars/${selectedConversation.id}.${ext}`;
            const { data: upData, error: upErr } = await supabase.storage.from('inbox-avatars').upload(path, file, { upsert: true, contentType: file.type });
            if (!upErr && upData) {
                const { data: urlData } = supabase.storage.from('inbox-avatars').getPublicUrl(path);
                const publicUrl = urlData.publicUrl;
                await supabase.from('inbox_conversations').update({ contact_avatar: publicUrl }).eq('id', selectedConversation.id);
                setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, contactAvatar: publicUrl } : c));
            }
        } catch {}
    };

    const handleSendFile = async (file: File) => {
        if (!selectedConversationId) return;
        try {
            const ext = file.name.split('.').pop() || 'bin';
            const path = `${selectedConversationId}/${Date.now()}.${ext}`;
            const { data: upData, error: upErr } = await supabase.storage.from('inbox-files').upload(path, file, { contentType: file.type });
            let messageContent: string;
            if (!upErr && upData) {
                const { data: urlData } = supabase.storage.from('inbox-files').getPublicUrl(path);
                messageContent = urlData.publicUrl;
            } else {
                // Fallback: just note the filename
                messageContent = `[Attachment: ${file.name}]`;
            }
            const type = 'file';
            const tempId = `temp-${Date.now()}`;
            setConversations(prev => prev.map(c =>
                c.id === selectedConversationId
                    ? { ...c, messages: [...c.messages, { id: tempId, role: 'agent', text: messageContent, type, timestamp: new Date().toISOString() }] }
                    : c
            ));
            setTimeout(() => { if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight; }, 50);
            if (!shouldSkipDemoWrite(selectedConversation?.workspaceId || activeWorkspace?.id)) {
                await supabase.from('inbox_messages').insert({ conversation_id: selectedConversationId, role: 'agent', content: messageContent, type });
                await supabase.from('inbox_conversations').update({ last_message_preview: `📎 ${file.name}` }).eq('id', selectedConversationId);
            } else {
                console.warn('Skipping file message persist for demo workspace in non-DEV environment.');
            }
        } catch (err) { console.error('File send error', err); }
    };

    const deleteCrmNote = async (idx: number) => {
        if (!selectedConversation) return;
        // Remove by index from the notes string
        const notesList = (selectedConversation.notes || '').split('\n').filter(Boolean);
        notesList.splice(idx, 1);
        const updatedNotes = notesList.join('\n');
        await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversation.id);
        setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, notes: updatedNotes } : c));
    };

    const addCrmNote = async () => {
        if (!crmNoteInput.trim() || !selectedConversation) return;
        // Save as internal note message (guarded for demo workspaces)
        const updatedNotes = (selectedConversation.notes || '') + (selectedConversation.notes ? '\n' : '') + crmNoteInput;
        if (!shouldSkipDemoWrite(selectedConversation.workspaceId || activeWorkspace?.id)) {
            await supabase.from('inbox_messages').insert({
                conversation_id: selectedConversation.id,
                role: 'agent',
                content: crmNoteInput,
                type: 'note'
            });
            // Update notes field
            await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversation.id);
        } else {
            console.warn('Skipping CRM note persist for demo workspace in non-DEV environment.');
        }
        setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, notes: updatedNotes } : c));
        setCrmNoteInput('');
    };

    const appendCrmActivityLog = async (activity: string) => {
        if (!selectedConversation) return;
        const note = `[Activity] ${activity}`;
        const currentNotes = conversations.find(c => c.id === selectedConversation.id)?.notes || '';
        const updatedNotes = currentNotes ? `${currentNotes}\n${note}` : note;
        if (!shouldSkipDemoWrite(selectedConversation.workspaceId || activeWorkspace?.id)) {
            await supabase.from('inbox_messages').insert({
                conversation_id: selectedConversation.id,
                role: 'agent',
                content: note,
                type: 'note'
            });
            await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversation.id);
        } else {
            console.warn('Skipping CRM activity log persist for demo workspace in non-DEV environment.');
        }
        setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, notes: updatedNotes } : c));
    };

    const showCrmActionFeedback = (message: string) => {
        setCrmActionFeedback(message);
        if (crmFeedbackTimeoutRef.current) {
            window.clearTimeout(crmFeedbackTimeoutRef.current);
        }
        crmFeedbackTimeoutRef.current = window.setTimeout(() => {
            setCrmActionFeedback(null);
            crmFeedbackTimeoutRef.current = null;
        }, 2200);
    };

    const handleCrmPhoneAction = async (action: 'call' | 'copy') => {
        if (!crmActionSheet || crmActionSheet.type !== 'phone') return;
        const rawPhone = crmActionSheet.value;
        const normalizedPhone = rawPhone.replace(/[^\d+]/g, '');
        const canCall = normalizedPhone.replace(/\D/g, '').length >= 6;
        const canCopy = rawPhone.trim().length > 0;

        if (!canCopy) {
            setCrmActionSheet(null);
            return;
        }

        if (action === 'call') {
            if (!canCall) {
                showCrmActionFeedback('Invalid phone number');
                return;
            }
            showCrmActionFeedback('Opening dialer...');
            window.location.href = `tel:${normalizedPhone}`;
            await appendCrmActivityLog(`Started call to ${rawPhone}`);
        }

        if (action === 'copy') {
            try {
                await navigator.clipboard.writeText(rawPhone);
                showCrmActionFeedback('Phone number copied');
                await appendCrmActivityLog(`Copied phone number ${rawPhone}`);
            } catch {
                showCrmActionFeedback('Unable to copy phone number');
                await appendCrmActivityLog(`Attempted to copy phone number ${rawPhone}`);
            }
        }

        setCrmActionSheet(null);
    };

    const handleCrmEmailAction = async (action: 'compose' | 'copy') => {
        if (!crmActionSheet || crmActionSheet.type !== 'email') return;
        const email = crmActionSheet.value.trim();
        const canCompose = /^\S+@\S+\.\S+$/.test(email);
        const canCopy = email.length > 0;

        if (!canCopy) {
            setCrmActionSheet(null);
            return;
        }

        if (action === 'compose') {
            if (!canCompose) {
                showCrmActionFeedback('Invalid email address');
                return;
            }
            showCrmActionFeedback('Opening email composer...');
            window.location.href = `mailto:${email}`;
            await appendCrmActivityLog(`Opened email composer for ${email}`);
        }

        if (action === 'copy') {
            try {
                await navigator.clipboard.writeText(email);
                showCrmActionFeedback('Email copied');
                await appendCrmActivityLog(`Copied email ${email}`);
            } catch {
                showCrmActionFeedback('Unable to copy email');
                await appendCrmActivityLog(`Attempted to copy email ${email}`);
            }
        }

        setCrmActionSheet(null);
    };

    const updateTicketStatus = async (newStatus: TicketStatus) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, status: newStatus } : c));
        await supabase.from('inbox_conversations').update({ status: newStatus }).eq('id', selectedConversationId);
        setIsStatusMenuOpen(false);
        setIsAssignMenuOpen(false);
    };

    const filteredConversations = useMemo(() => {
        const list = conversations.filter(c => {
            if (showWorkspaceSelector && selectedWorkspaceId && c.workspaceId !== selectedWorkspaceId) return false;
            const matchesSearch = c.contactName.toLowerCase().includes(searchQuery.toLowerCase()) || c.lastMessagePreview.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
            const matchesPriority = priorityFilter === 'All' || c.priority === priorityFilter;
            const channelValue = (c.channel || '').toLowerCase();
            const isCommentThread = channelValue.includes('comment') || c.tags?.some(tag => tag.toLowerCase().includes('comment'));
            const isFacebookComment = channelValue === 'facebook_comment' || channelValue === 'facebook_comments';
            const isInstagramComment = channelValue === 'instagram_comment' || channelValue === 'instagram_comments';
            const normalizedChannel = channelValue === 'website' ? 'web' : channelValue;

            const matchesChannel = channelFilter === 'All'
                ? true
                : channelFilter === 'comments'
                    ? isCommentThread
                    : channelFilter === 'facebook_comments'
                        ? isFacebookComment
                        : channelFilter === 'instagram_comments'
                            ? isInstagramComment
                            : normalizedChannel === channelFilter.toLowerCase();
            const matchesAgent = agentFilter === 'All' || c.agentId === agents.find(a => a.name === agentFilter)?.id;
            return matchesSearch && matchesStatus && matchesPriority && matchesChannel && matchesAgent;
        });

        return list;
    }, [conversations, searchQuery, statusFilter, priorityFilter, channelFilter, agentFilter, agents, showWorkspaceSelector, selectedWorkspaceId]);

    const toggleConversationCheckbox = useCallback((id: string, checked: boolean) => {
        setSelectedConversationIds(prev => {
            const next = new Set(prev);
            if (checked) next.add(id);
            else next.delete(id);
            return next;
        });
    }, []);

    const toggleSelectAllConversations = useCallback(() => {
        const visibleIds = filteredConversations.map(c => c.id);
        if (visibleIds.length === 0) return;
        const allSelected = visibleIds.every(id => selectedConversationIds.has(id));

        if (allSelected) {
            setSelectedConversationIds(prev => {
                const next = new Set(prev);
                visibleIds.forEach(id => next.delete(id));
                return next;
            });
            return;
        }

        setSelectedConversationIds(prev => {
            const next = new Set(prev);
            visibleIds.forEach(id => next.add(id));
            return next;
        });
    }, [filteredConversations, selectedConversationIds]);

    const handleBulkDeleteConversations = async () => {
        if (selectedConversationIds.size === 0) return;

        setIsDeleting(true);
        try {
            const idsToDelete = Array.from(selectedConversationIds);
            const [messagesDelete, eventsDelete, conversationsDelete] = await Promise.all([
                supabase.from('inbox_messages').delete().in('conversation_id', idsToDelete),
                supabase.from('calendar_events').delete().in('conversation_id', idsToDelete),
                supabase.from('inbox_conversations').delete().in('id', idsToDelete)
            ]);

            if (messagesDelete.error) throw messagesDelete.error;
            if (eventsDelete.error) throw eventsDelete.error;
            if (conversationsDelete.error) throw conversationsDelete.error;

            setConversations(prev => prev.filter(c => !selectedConversationIds.has(c.id)));
            if (selectedConversationId && selectedConversationIds.has(selectedConversationId)) {
                setSelectedConversationId(null);
            }
            setSelectedConversationIds(new Set());
            setIsConversationSelectMode(false);
            await queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] });
        } catch (err) {
            console.error('Failed to bulk delete conversations:', err);
        } finally {
            setIsDeleting(false);
        }
    };

    const activeSplitPane: InboxSplitPane = selectedConversation && isCrmOpen
        ? 'right'
        : selectedConversation
            ? 'center'
            : 'left';

    const handleSplitPaneChange = (pane: InboxSplitPane) => {
        if (pane === 'left') {
            setIsCrmOpen(false);
            if (isMobile) {
                setSelectedConversationId(null);
            }
            return;
        }

        if (pane === 'center') {
            if (!selectedConversation) {
                return;
            }
            setIsCrmOpen(false);
            return;
        }

        if (selectedConversation) {
            setIsCrmOpen(true);
        }
    };

    const handleBackToConversations = () => {
        setIsCrmOpen(false);
        setSelectedConversationId(null);
    };

    return (
        <div className="relative flex h-full flex-col overflow-hidden bg-surface text-fg-primary">
            {/* ── Offline banner ───────────────────────────────────────────────── */}
            {!isOnline && (
                <div className="flex shrink-0 items-center justify-center gap-2 border-b border-state-warning/30 bg-state-warning/10 px-4 py-2 text-xs font-medium text-state-warning">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    Offline — messages will be sent when reconnected
                    {offlineQueue.length > 0 && (
                        <span className="rounded-full bg-state-warning/15 px-2 py-0.5">
                            {offlineQueue.length} queued
                        </span>
                    )}
                </div>
            )}
            <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <SplitPanelLayout
                className="h-full w-full rounded-none border-0"
                leftWidthStyle={{ width: 380 }}
                leftVisibilityClassName="lg:flex"
                rightWidthClassName="xl:w-[300px]"
                mobilePane={activeSplitPane}
                onMobilePaneChange={handleSplitPaneChange}
                showMobilePaneSwitcher={false}
                showRightPane={!!selectedConversation && isCrmOpen}
                paneLabels={{ left: 'Chats', center: 'Conversation', right: 'CRM' }}
                left={{
                    content: (
                        <div className="flex h-full flex-col bg-bg-subtle">
                <div className="space-y-2 border-b border-border-default bg-surface px-3 pb-2 pt-2.5">
                    {brandLabel && (
                        <button
                            onClick={onBrandClick}
                            className="flex items-center gap-2 mb-1 group w-full"
                        >
                            <div className="w-6 h-6 bg-primary-600 rounded-md flex items-center justify-center shadow shrink-0 group-hover:bg-primary-700 transition-colors">
                                <span className="font-black text-[11px] text-white leading-none">{brandLabel[0].toUpperCase()}</span>
                            </div>
                            <span className="text-xs font-black uppercase tracking-tight text-gray-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{brandLabel}</span>
                        </button>
                    )}
                    {!brandLabel && title ? <h2 className="text-sm font-bold tracking-tight mb-1">{title}</h2> : null}
                    {/* Workspace selector pills — master inbox only */}
                    {showWorkspaceSelector && workspaces.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
                            <Button
                                variant={selectedWorkspaceId ? 'secondary' : 'primary'}
                                size="xs"
                                onClick={() => setSelectedWorkspaceId(null)}
                                className="shrink-0 px-2.5 py-1 !rounded-lg !text-[9px] !font-black !uppercase !tracking-wide !transition-all"
                            >
                                All
                            </Button>
                            {workspaces.map(ws => (
                                <Button
                                    key={ws.id}
                                    variant={selectedWorkspaceId === ws.id ? 'primary' : 'secondary'}
                                    size="xs"
                                    onClick={() => setSelectedWorkspaceId(ws.id)}
                                    className="shrink-0 px-2.5 py-1 !rounded-lg !text-[9px] !font-black !uppercase !tracking-wide !transition-all"
                                >
                                    {ws.name}
                                </Button>
                            ))}
                        </div>
                    )}
                    {/* Social channel filter row — fixed circles so glyphs cannot overlap */}
                    <div className="flex items-center gap-1.5">
                        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-full bg-gray-100 p-1 scrollbar-hide dark:bg-white/[0.04]">
                            {visibleSocialFilters.map(({ label, value, Icon, activeClass, inactiveClass }) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setChannelFilter(value)}
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full p-0 transition-colors ${channelFilter === value ? activeClass : inactiveClass}`}
                                    title={label}
                                    aria-label={label}
                                    aria-pressed={channelFilter === value}
                                >
                                    <Icon className="h-3.5 w-3.5 shrink-0" />
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowFilterPicker(true)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 text-gray-500 transition-colors hover:border-primary-400 hover:text-primary-600 dark:border-white/15 dark:text-gray-300"
                            title="Add/Remove Channels"
                            aria-label="Add or remove channels"
                        >
                            <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    {/* Search — icon only on mobile, full on desktop */}
                    <div className="flex items-center gap-2">
                        <div className={`relative group flex-1 transition-all duration-200 ${isSearchOpen ? 'flex' : 'hidden sm:flex'}`}>
                            <SearchIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-primary-500 transition-colors" />
                            <input id="inboxSearchInput" name="search" type="text" autoComplete="off" aria-label="Search leads" placeholder="Search leads..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} autoFocus={isSearchOpen} onBlur={() => { if (!searchQuery) setIsSearchOpen(false); }} className="h-8 w-full rounded-full border border-gray-100 bg-gray-50 pl-9 pr-3 text-xs font-medium outline-none transition-colors focus:border-primary-300 focus:bg-white focus:ring-2 focus:ring-primary-500/15 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-white/10" />
                        </div>
                        <button type="button" onClick={() => setIsSearchOpen(prev => !prev)} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-500 sm:hidden dark:border-white/10 ${isSearchOpen ? 'hidden' : ''}`} aria-label="Search leads">
                            <SearchIcon className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                        <FilterMenu label="Status" icon={TagIcon} options={['New', 'Open', 'Pending', 'Resolved', 'Closed']} value={statusFilter} onChange={setStatusFilter} />
                        <FilterMenu label="Priority" icon={FilterIcon} options={['High', 'Medium', 'Low']} value={priorityFilter} onChange={setPriorityFilter} />
                        <FilterMenu label="Agent" icon={BotIcon} options={agents.map(a => a.name)} value={agentFilter} onChange={setAgentFilter} />
                    {filteredConversations.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {isConversationSelectMode ? (
                                <>
                                    <span className="text-[9px] font-black uppercase tracking-wide text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-2 py-1 rounded-md">
                                        {selectedConversationIds.size} selected
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="xs"
                                        onClick={toggleSelectAllConversations}
                                        className="text-[9px] font-bold uppercase tracking-wide px-2 py-1 !rounded-md"
                                    >
                                        {filteredConversations.every(c => selectedConversationIds.has(c.id)) ? 'Deselect All' : 'Select All'}
                                    </Button>
                                    <Button
                                        variant="danger"
                                        size="xs"
                                        onClick={handleBulkDeleteConversations}
                                        disabled={selectedConversationIds.size === 0 || isDeleting}
                                        className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide px-2.5 py-1 !rounded-md"
                                    >
                                        <TrashIcon className="w-3 h-3" />
                                        {isDeleting ? 'Deleting...' : 'Delete Selected'}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="xs"
                                        onClick={() => {
                                            setSelectedConversationIds(new Set());
                                            setIsConversationSelectMode(false);
                                        }}
                                        className="text-[9px] font-bold uppercase tracking-wide px-2 py-1 !rounded-md"
                                    >
                                        Cancel
                                    </Button>
                                </>
                            ) : (
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setIsConversationSelectMode(true)}
                                    className="text-[9px] font-bold uppercase tracking-wide px-2 py-1 !rounded-md"
                                >
                                    Select Chats
                                </Button>
                            )}
                        </div>
                    )}
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <AsyncStateFrame
                        data={conversationsQuery.data}
                        isLoading={isLoading}
                        isRefetching={conversationsQuery.isFetching && !conversationsQuery.isLoading}
                        error={conversationsQuery.error}
                        isEmpty={!isLoading && filteredConversations.length === 0}
                        loadingFallback={
                            <div className="p-4 sm:p-5 space-y-3 animate-pulse">
                                {[...Array(6)].map((_, idx) => (
                                    <div key={idx} className="p-4 rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-white/10"></div>
                                            <div className="flex-1 space-y-2">
                                                <div className="h-3 w-28 bg-gray-200 dark:bg-white/10 rounded"></div>
                                                <div className="h-2.5 w-full bg-gray-200 dark:bg-white/5 rounded"></div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        }
                        emptyFallback={
                            <div className="p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
                                    <InboxIcon className="w-6 h-6 text-gray-400" />
                                </div>
                                <p className="text-sm font-black text-gray-700 dark:text-gray-200">{conversations.length === 0 ? 'Your inbox is ready' : 'No conversations match these filters'}</p>
                                <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-gray-400">
                                    {conversations.length === 0 ? 'New conversations will appear here when a connected channel receives a message.' : 'Try another channel, status, priority, or search term.'}
                                </p>
                                {conversations.length > 0 && (
                                    <Button variant="ghost" size="xs" onClick={() => { setSearchQuery(''); setChannelFilter('All'); setStatusFilter('All'); setPriorityFilter('All'); setAgentFilter('All'); }} className="mt-4 text-[10px] font-black uppercase tracking-widest">
                                        Clear filters
                                    </Button>
                                )}
                            </div>
                        }
                        onRetry={() => {
                            void conversationsQuery.refetch();
                        }}
                    >
                    {filteredConversations.map((convo, idx) => {
                        const channelValue = String(convo.channel || '').toLowerCase();
                        const ChannelIcon = CHANNEL_ICONS[channelValue] || MonitorIcon;
                        const channelBadgeClass = CHANNEL_ICON_BADGE_CLASSES[channelValue] || 'bg-gray-100 text-gray-500 border border-gray-200 dark:bg-white/10 dark:text-gray-300 dark:border-white/10';
                        const commentSourceLabel = channelValue === 'facebook_comment' || channelValue === 'facebook_comments'
                            ? 'FB Comment'
                            : channelValue === 'instagram_comment' || channelValue === 'instagram_comments'
                                ? 'IG Comment'
                                : null;
                        return (
                        <div key={convo.id} onClick={() => {
                            if (isConversationSelectMode) {
                                toggleConversationCheckbox(convo.id, !selectedConversationIds.has(convo.id));
                                return;
                            }
                            setSelectedConversationId(convo.id);
                        }} className={`px-3 py-3 border-b border-gray-100 dark:border-white/5 cursor-pointer transition-colors relative group hover:bg-white dark:hover:bg-white/[0.03] ${selectedConversationId === convo.id ? 'bg-white dark:bg-white/[0.04]' : ''}`}>
                            <div className="flex items-center gap-3">
                                {isConversationSelectMode && (
                                    <input
                                        type="checkbox"
                                        checked={selectedConversationIds.has(convo.id)}
                                        onChange={(e) => toggleConversationCheckbox(convo.id, e.target.checked)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:bg-gray-700 dark:border-gray-600 cursor-pointer"
                                    />
                                )}
                                <ContactAvatar src={convo.contactAvatar} className="h-10 w-10" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex justify-between items-center mb-1 gap-2">
                                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                                            <h4 className={`text-xs sm:text-[13px] font-black truncate uppercase tracking-tight max-w-[120px] sm:max-w-none ${convo.unread ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>{convo.contactName}</h4>
                                            <span className={`h-5 w-5 rounded-full inline-flex items-center justify-center shrink-0 ${channelBadgeClass}`}>
                                                <ChannelIcon className="h-3 w-3" />
                                            </span>
                                        </div>
                                        <span className="text-[8px] sm:text-[9px] font-bold text-gray-400 whitespace-nowrap opacity-60 uppercase shrink-0">{convo.lastMessageTimestamp}</span>
                                    </div>
                                    <p className="text-[11px] text-gray-500 truncate font-medium leading-4 mb-1.5 pr-1" title={convo.lastMessagePreview}>{convo.lastMessagePreview}</p>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md border ${convo.priority === 'High' ? 'bg-red-50 text-red-600 border-red-100 dark:bg-red-900/20 dark:border-red-500/20' : 'bg-gray-100 text-gray-500 border-transparent dark:bg-white/5'}`}>{convo.priority}</span>
                                        <span className="text-[8px] font-black uppercase text-primary-600 dark:text-primary-400 opacity-80 tracking-widest">{convo.status}</span>
                                        {commentSourceLabel && (
                                            <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-md border bg-primary-50 text-primary-600 border-primary-100 dark:bg-primary-900/20 dark:text-primary-300 dark:border-primary-500/20">
                                                {commentSourceLabel}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )})}
                    </AsyncStateFrame>
                </div>
                        </div>
                    ),
                }}
                center={{
                    content: (
                        <div className="relative flex h-full min-w-0 flex-col overflow-hidden bg-surface">
            {showFilterPicker && (
                <div
                    className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Social Icon Filter Picker"
                    onClick={() => setShowFilterPicker(false)}
                >
                    <div
                        className="w-full max-w-md bg-white dark:bg-[#0F1115] border border-gray-200 dark:border-white/10 rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.35)] overflow-hidden zoom-in-95 duration-300"
                        onClick={(e) => e.stopPropagation()}
                        tabIndex={-1}
                        autoFocus
                        onKeyDown={e => { if (e.key === 'Escape') setShowFilterPicker(false); }}
                    >
                        <div className="px-6 py-5 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-4 bg-gradient-to-r from-primary-50 to-violet-50 dark:from-primary-900/20 dark:to-violet-900/20">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Social Icons</h3>
                                <p className="mt-1 text-[10px] font-bold text-gray-500 dark:text-gray-300 uppercase tracking-widest">Add or remove filter icons</p>
                                <p className="mt-1 text-[10px] font-black text-primary-600 dark:text-primary-300 uppercase tracking-widest">{enabledFilterValues.length}/{pickerSocialFilters.length} Selected</p>
                            </div>
                            <button
                                onClick={() => setShowFilterPicker(false)}
                                aria-label="Close"
                                className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider text-gray-600 dark:text-gray-200 bg-white/80 dark:bg-white/5 border border-gray-200 dark:border-white/10"
                            >
                                Close
                            </button>
                        </div>

                        <div className="p-5 grid grid-cols-1 gap-3 max-h-[55vh] overflow-y-auto custom-scrollbar">
                            {pickerSocialFilters.map(item => {
                                const isEnabled = enabledFilterValues.includes(item.value);
                                const Icon = item.Icon;
                                return (
                                    <button
                                        key={item.value}
                                        onClick={() => toggleSocialFilterVisibility(item.value)}
                                        aria-pressed={isEnabled}
                                        aria-label={isEnabled ? `Remove ${item.label} filter` : `Add ${item.label} filter`}
                                        className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center justify-between ${isEnabled ? `${item.activeClass} border-transparent shadow-[0_8px_30px_rgba(99,102,241,0.35)] scale-[1.01] ring-2 ring-white/35` : 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-gray-500 dark:text-gray-300 hover:border-primary-300 dark:hover:border-primary-400 hover:shadow-md'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isEnabled ? 'bg-white/20' : 'bg-gray-100 dark:bg-white/5'}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <p className={`text-xs font-black uppercase tracking-wider ${isEnabled ? 'text-white' : 'text-gray-900 dark:text-white'}`}>{item.label}</p>
                                                <p className={`text-[10px] font-bold uppercase tracking-wide ${isEnabled ? 'text-white/90' : 'text-gray-500 dark:text-gray-400'}`}>{isEnabled ? 'Selected · Tap to Remove' : 'Tap to Add'}</p>
                                            </div>
                                        </div>
                                        {isEnabled ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/20 text-white text-[10px] font-black uppercase tracking-wide border border-white/30">
                                                ✓ Selected
                                            </span>
                                        ) : (
                                            <PlusIcon className="w-4 h-4 text-primary-500" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

                {selectedConversation ? (
                    <>
                        <header className="w-full min-w-0 px-2 sm:px-4 py-2 border-b border-gray-100 dark:border-white/5 flex flex-col gap-2 shrink-0 bg-white dark:bg-luxury-950 z-10 lg:flex-row lg:items-center">
                            <div className="flex w-full min-w-0 items-center gap-1.5 lg:flex-1">
                                <button
                                    type="button"
                                    onClick={handleBackToConversations}
                                    aria-label="Back to conversations"
                                    className="lg:hidden flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"
                                >
                                    <ArrowLeftIcon className="w-5 h-5" />
                                </button>
                                <ContactAvatar src={selectedConversation.contactAvatar} className="h-8 w-8" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        <h3 className="font-semibold text-gray-900 dark:text-white text-xs truncate max-w-[120px] sm:max-w-[200px]">{selectedConversation.contactName}</h3>
                                        <button
                                            type="button"
                                            onClick={() => setConversationToDelete(selectedConversation.id)}
                                            className="cursor-pointer inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wide text-gray-400 transition-colors hover:text-red-500"
                                            aria-label="Delete this conversation"
                                            title="Delete this conversation"
                                        >
                                            <TrashIcon className="w-3 h-3" />
                                            <span className="hidden sm:inline">Delete Chat</span>
                                        </button>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsCrmOpen(!isCrmOpen)}
                                    aria-label={isCrmOpen ? 'Close customer details panel' : 'Open customer details panel'}
                                    aria-expanded={isCrmOpen}
                                    title={isCrmOpen ? 'Close customer details panel' : 'Open customer details panel'}
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-all ${isCrmOpen ? 'bg-primary-50 text-primary-500 dark:bg-primary-500/10' : 'text-fg-muted hover:bg-bg-subtle hover:text-primary-600'}`}
                                >
                                    <MenuIcon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                                </button>
                            </div>
                            <div className="flex w-full flex-wrap items-center gap-1.5 lg:w-auto lg:flex-1 lg:justify-end">
                                        {selectedIds.size > 0 ? (
                                            <>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[10px] font-bold text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-2 py-0.5 rounded-md">
                                                        {selectedIds.size} selected
                                                    </span>
                                                    <button
                                                        onClick={toggleSelectAll}
                                                        className="text-[9px] font-bold uppercase tracking-wide text-gray-500 hover:text-primary-600 dark:hover:text-primary-400 px-2 py-0.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                                                    >
                                                        {selectedIds.size === selectedConversation.messages.filter(m => m.type !== 'note').length ? 'Deselect All' : 'Select All'}
                                                    </button>
                                                    <button
                                                        onClick={handleBulkDelete}
                                                        disabled={isDeleting}
                                                        className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-white bg-red-600 hover:bg-red-700 px-2.5 py-0.5 rounded-md transition-all disabled:opacity-50"
                                                    >
                                                        <TrashIcon className="w-3 h-3" />
                                                        {isDeleting ? 'Deleting...' : 'Delete Selected'}
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedIds(new Set());
                                                            setIsMultiSelectMode(false);
                                                        }}
                                                        className="text-[9px] font-bold uppercase tracking-wide text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 px-2 py-0.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => setIsMultiSelectMode(true)}
                                                    className="min-h-8 whitespace-nowrap text-[9px] font-bold uppercase tracking-wide text-gray-500 hover:text-primary-600 dark:hover:text-primary-400 px-2 py-1 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                                                    title="Enable multi-select mode"
                                                >
                                                    Select Messages
                                                </button>
                                            </>
                                        )}
                                        <div className="relative" ref={statusMenuRef}>
                                            <button onClick={() => { setIsAssignMenuOpen(!isAssignMenuOpen); setIsStatusMenuOpen(false); }} className="flex min-h-8 items-center gap-1 whitespace-nowrap px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-900/20 text-[9px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide transition-all hover:shadow-sm" title="Assign to agent"><UserIcon className="w-2.5 h-2.5" /> {selectedConversation.assigneeId === 'Unassigned' ? 'Assign' : 'Assigned'} <ChevronDownIcon className="w-2 h-2" /></button>
                                            {isAssignMenuOpen && (
                                                <div className="absolute top-full left-0 mt-1 w-52 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[110] py-1 overflow-hidden fade-in zoom-in-95 origin-top-left max-h-[300px] overflow-y-auto custom-scrollbar">
                                                    <button onClick={() => { assignConversation('Unassigned'); setIsAssignMenuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${selectedConversation.assigneeId === 'Unassigned' ? 'text-blue-600' : 'text-gray-500'}`}>Unassigned</button>
                                                    {teamMembers.length > 0 && (
                                                        <>
                                                            <div className="px-4 py-1.5 text-[8px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 dark:bg-white/5">Team Members</div>
                                                            {teamMembers.map(member => (
                                                                <button key={member.id} onClick={() => { assignConversation(member.id); setIsAssignMenuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-[10px] font-bold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center gap-2.5 ${selectedConversation.assigneeId === member.id ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'text-gray-600 dark:text-gray-300'}`}>
                                                                    {isUploadedContactPhoto(member.avatar) ? <img src={member.avatar} className="w-5 h-5 rounded-full object-cover" alt="" /> : <BlankContactAvatar className="h-5 w-5" />}
                                                                    <div>
                                                                        <div className="uppercase tracking-wider">{member.name}</div>
                                                                        <div className="text-[8px] text-gray-400 normal-case">{member.role}</div>
                                                                    </div>
                                                                </button>
                                                            ))}
                                                        </>
                                                    )}
                                                    {agents.length > 0 && (
                                                        <>
                                                            <div className="px-4 py-1.5 text-[8px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 dark:bg-white/5">AI Agents</div>
                                                            {agents.map(agent => (
                                                                <button key={agent.id} onClick={() => { assignConversation(agent.id); setIsAssignMenuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-[10px] font-bold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center gap-2.5 ${selectedConversation.assigneeId === agent.id ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'text-gray-600 dark:text-gray-300'}`}>
                                                                    <div className="w-5 h-5 rounded-full bg-primary-100 dark:bg-primary-900/50 flex items-center justify-center"><BotIcon className="w-3 h-3 text-primary-600" /></div>
                                                                    <span className="uppercase tracking-wider">{agent.name}</span>
                                                                </button>
                                                            ))}
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <button onClick={() => { setIsStatusMenuOpen(!isStatusMenuOpen); setIsAssignMenuOpen(false); }} className="flex min-h-8 items-center gap-1 whitespace-nowrap px-2 py-1 rounded-md bg-primary-50 dark:bg-primary-900/20 text-[9px] font-bold text-primary-600 dark:text-primary-400 uppercase tracking-wide transition-all hover:shadow-sm">{selectedConversation.status} <ChevronDownIcon className="w-2 h-2" /></button>
                                            {isStatusMenuOpen && (
                                                <div className="absolute top-full left-0 mt-1 w-36 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[110] py-1 overflow-hidden fade-in zoom-in-95 origin-top-left">
                                                    {(['New', 'Open', 'Pending', 'Resolved', 'Closed'] as TicketStatus[]).map(s => (
                                                        <button key={s} onClick={() => updateTicketStatus(s)} className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${selectedConversation.status === s ? 'text-primary-600' : 'text-gray-500'}`}>{s}</button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <button onClick={() => toggleAiForChat(!selectedConversation.ai_enabled)} className={`flex min-h-8 items-center gap-1 whitespace-nowrap px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wide transition-all ${selectedConversation.ai_enabled ? 'bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400' : 'bg-gray-100 text-gray-400 dark:bg-white/5'}`}>AI {selectedConversation.ai_enabled ? 'On' : 'Off'}</button>
                            </div>
                        </header>
                        <div ref={chatScrollRef} className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3 bg-white dark:bg-luxury-950 custom-scrollbar scroll-smooth">
                            {messagesError && !isMessagesLoading && (
                                <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-900 dark:border-primary-500/30 dark:bg-primary-900/20 dark:text-primary-100">
                                    <span>{messagesError}</span>
                                    <button
                                        type="button"
                                        onClick={() => setMessagesReloadAttempt(attempt => attempt + 1)}
                                        className="shrink-0 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-700"
                                    >
                                        Retry
                                    </button>
                                </div>
                            )}
                            {/* ── Load older messages ── */}
                            {hasOlderMessages && !isMessagesLoading && (
                                <div className="flex justify-center mb-4">
                                    <button
                                        onClick={loadOlderMessages}
                                        disabled={isLoadingOlder}
                                        className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-200 dark:border-white/10 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
                                    >
                                        {isLoadingOlder
                                            ? <><div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin" /> Loading...</>
                                            : '↑ Load older messages'
                                        }
                                    </button>
                                </div>
                            )}
                            {isMessagesLoading ? (
                                <div className="space-y-4 animate-pulse">
                                    {[...Array(5)].map((_, idx) => (
                                        <div key={idx} className={`flex ${idx % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
                                            <div className={`h-12 ${idx % 2 === 0 ? 'w-52' : 'w-44'} rounded-2xl bg-gray-200 dark:bg-white/10`}></div>
                                        </div>
                                    ))}
                                </div>
                            ) : chatMessages.length === 0 && !messagesError ? (
                                <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-fg-muted">
                                    <InboxIcon className="h-9 w-9 text-primary-400" aria-hidden="true" />
                                    <p className="text-sm font-semibold text-fg-primary">No messages yet</p>
                                    <p className="text-xs">Messages from this customer will appear here.</p>
                                </div>
                            ) : (
                                /* ── Virtualised message list ── */
                                <div style={{ height: `${msgVirtualizer.getTotalSize()}px`, position: 'relative', width: '100%' }}>
                                    {msgVirtualizer.getVirtualItems().map((virtualItem) => {
                                        const msg = chatMessages[virtualItem.index];
                                        if (!msg) return null;
                                        return (
                                            <div
                                                key={virtualItem.key}
                                                data-index={virtualItem.index}
                                                ref={msgVirtualizer.measureElement}
                                                style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualItem.start}px)` }}
                                                className="py-1"
                                            >
                                                <InboxChatMessage
                                                    message={msg}
                                                    onDeleteRequest={setMessageToDelete}
                                                    onCheckboxChange={handleCheckboxChange}
                                                    isChecked={selectedIds.has(msg.id)}
                                                    showCheckbox={isMultiSelectMode}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="shrink-0 border-t border-border-default bg-surface px-3 py-2">
                            {sendErrors[selectedConversationId] && (
                                <div role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-900/20 dark:text-red-200">
                                    <p>{sendErrors[selectedConversationId].message}</p>
                                    <p className="mt-1 whitespace-pre-wrap break-words">{sendErrors[selectedConversationId].content}</p>
                                    <button type="button" className="mt-1 font-semibold underline" onClick={() => setSendErrors(prev => {
                                        const next = { ...prev };
                                        delete next[selectedConversationId];
                                        return next;
                                    })}>Dismiss</button>
                                </div>
                            )}
                            <input id="inboxFileInput" name="attachment" ref={fileInputRef} type="file" accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) handleSendFile(file); e.target.value = ''; }} />
                            <div className="rounded-xl border border-border-default">
                                <div className="flex items-center gap-1 rounded-t-xl border-b border-border-default bg-bg-subtle px-2 pb-1 pt-1.5">
                                    <button onClick={() => setInputMode('reply')} className={`text-[9px] font-bold uppercase px-2.5 py-1 rounded-md transition-all ${inputMode === 'reply' ? 'bg-primary-600 text-white shadow-sm' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}>Message</button>
                                    <button onClick={() => setInputMode('note')} className={`flex items-center gap-1 text-[9px] font-bold uppercase px-2.5 py-1 rounded-md transition-all ${inputMode === 'note' ? 'bg-yellow-500 text-white shadow-sm' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}><NoteIcon className="w-3 h-3" /> Note</button>
                                </div>
                                <div className="flex items-end gap-1.5 px-2 py-1.5 rounded-b-xl">
                                    <textarea id="inboxMessageComposer" name={inputMode === 'note' ? 'note' : 'message'} autoComplete="off" aria-label={inputMode === 'note' ? 'Internal note input' : 'Reply input'} value={messageInput} onChange={e => setMessageInput(e.target.value)} onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }} placeholder={inputMode === 'note' ? "Internal team note..." : "Type your reply..."} className="flex-1 bg-transparent border-none text-sm py-1.5 min-h-[32px] sm:min-h-[56px] max-h-[120px] resize-none outline-none dark:text-white" />
                                    <div className="flex items-center gap-1 shrink-0 pb-0.5">
                                        <button title="Attach file" onClick={() => fileInputRef.current?.click()} className="p-1.5 rounded-lg text-gray-400 hover:text-primary-500 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"><PaperclipIcon className="w-4 h-4" /></button>
                                        <div className="relative">
                                            <button
                                                onClick={() => {
                                                    if (aiReplySuggestions.length > 0) {
                                                        setMessageInput(aiReplySuggestions[0]);
                                                        setAiReplySuggestions([]);
                                                    } else {
                                                        generateAiSuggestions();
                                                    }
                                                }}
                                                disabled={isGeneratingSuggestions}
                                                className={`p-1.5 rounded-lg transition-colors relative ${isGeneratingSuggestions ? 'text-amber-400 animate-pulse' : aiReplySuggestions.length > 0 ? 'text-amber-500 bg-amber-50 dark:bg-amber-900/20 ring-1 ring-amber-400/40' : 'text-gray-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20'}`}
                                                title={isGeneratingSuggestions ? 'Generating…' : aiReplySuggestions.length > 0 ? 'Use AI suggestion' : 'Suggest reply with AI'}
                                            >
                                                <SparklesIcon className="w-4 h-4" />
                                            </button>
                                            {aiReplySuggestions.length > 1 && (
                                                <div className="absolute bottom-full right-0 mb-2 w-72 bg-white dark:bg-[#1A1D23] rounded-2xl shadow-2xl border border-amber-200 dark:border-amber-500/20 z-[120] overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                                                    <div className="px-4 py-2.5 border-b border-amber-100 dark:border-amber-500/10 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/10 flex items-center justify-between">
                                                        <span className="text-[9px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 flex items-center gap-1.5"><SparklesIcon className="w-3 h-3"/>AI Suggestions</span>
                                                        <button onClick={() => setAiReplySuggestions([])} className="text-amber-500 hover:text-amber-700 text-[9px] font-bold">✕</button>
                                                    </div>
                                                    <div className="p-2 space-y-1 max-h-[220px] overflow-y-auto custom-scrollbar">
                                                        {aiReplySuggestions.map((s, i) => (
                                                            <button key={i} onClick={() => { setMessageInput(s); setAiReplySuggestions([]); }} className="w-full text-left p-3 rounded-xl hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-all">
                                                                <p className="text-xs text-gray-800 dark:text-gray-200 leading-snug">{s}</p>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative" ref={quickReplyRef}>
                                            <button onClick={() => setIsQuickReplyMenuOpen(!isQuickReplyMenuOpen)} className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors" title="Quick Replies"><MessageSquareIcon className="w-4 h-4" /></button>
                                            {isQuickReplyMenuOpen && (
                                                <div className="absolute bottom-full right-0 mb-2 w-72 sm:w-80 bg-white dark:bg-[#1A1D23] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 z-[120] overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                                                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-white/5 bg-gradient-to-r from-green-50 to-green-100/50 dark:from-green-900/20 dark:to-green-800/10">
                                                        <span className="text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400">Quick Replies</span>
                                                        <button onClick={() => setIsManagingQuickReplies(true)} className="text-[9px] font-bold text-blue-600 dark:text-blue-400 hover:underline uppercase tracking-wider">Manage</button>
                                                    </div>
                                                    <div className="max-h-[250px] overflow-y-auto custom-scrollbar p-2 space-y-1">
                                                        {cannedResponses.length === 0 && (
                                                            <div className="text-center py-6 text-gray-400 text-[10px] font-bold uppercase tracking-wider">No quick replies yet</div>
                                                        )}
                                                        {cannedResponses.map((reply) => (
                                                            <button key={reply.id} onClick={() => { setMessageInput(reply.content); setIsQuickReplyMenuOpen(false); }} className="w-full text-left p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-all group">
                                                                <div className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-wider mb-0.5">{reply.title}</div>
                                                                <div className="text-[9px] text-gray-500 dark:text-gray-400 line-clamp-2">{reply.content}</div>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        <button onClick={() => handleSendMessage()} disabled={!messageInput.trim() || !!sendErrors[selectedConversationId]} className="bg-primary-600 text-white p-1.5 rounded-lg transition-all shadow active:scale-95 disabled:opacity-30 flex items-center justify-center hover:bg-primary-700"><SendIcon className="w-4 h-4" /></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center opacity-50 p-10 text-center"><div className="w-32 h-32 bg-gray-100 dark:bg-white/5 rounded-[48px] flex items-center justify-center mb-8 shadow-inner"><InboxIcon className="w-12 h-12 text-gray-300 dark:text-gray-700" /></div><h3 className="text-lg font-black uppercase tracking-tighter text-gray-900 dark:text-white">Inbox Zero</h3></div>
                )}
                        </div>
                    ),
                }}
                right={selectedConversation && isCrmOpen ? {
                    content: (
                        <div className="flex h-full flex-col overflow-y-auto bg-surface animate-in slide-in-from-right duration-300">

                    <div className="p-3 xl:p-4 text-center flex flex-col items-center border-b border-gray-100 dark:border-white/5">
                        <div className="w-full flex items-center justify-end gap-1.5 mb-2">
                            {!isEditingCrm && (
                                <button onClick={() => { setEditCrmName(selectedConversation.contactName); setEditCrmEmail(selectedConversation.email || ''); setEditCrmPhone(hydratedProfile?.phone || selectedConversation.phone || ''); setEditCrmLocation(hydratedProfile?.location || selectedConversation.location || ''); setIsEditingCrm(true); }} className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 text-[9px] font-black uppercase tracking-wide hover:shadow transition-all"><EditIcon className="w-3 h-3" /> Edit</button>
                            )}
                            <button onClick={() => setIsCrmOpen(false)} className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"><CloseIcon className="w-4 h-4" /></button>
                        </div>
                        <div className="relative mb-2 group/avatar cursor-pointer" onClick={() => avatarInputRef.current?.click()}>
                            <ContactAvatar src={selectedConversation.contactAvatar} className="h-14 w-14" />
                            <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity">
                                <EditIcon className="w-3.5 h-3.5 text-white" />
                            </div>
                            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                        </div>
                        {isEditingCrm ? (
                            <div className="w-full space-y-2 text-left">
                                <input id="crmEditName" name="name" autoComplete="name" value={editCrmName} onChange={e => setEditCrmName(e.target.value)} placeholder="Name" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500" />
                                <input id="crmEditEmail" name="email" autoComplete="email" value={editCrmEmail} onChange={e => setEditCrmEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-primary-500" />
                                <input id="crmEditPhone" name="phone" autoComplete="tel" value={editCrmPhone} onChange={e => setEditCrmPhone(e.target.value)} placeholder="Phone" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-primary-500" />
                                <input id="crmEditLocation" name="location" autoComplete="street-address" value={editCrmLocation} onChange={e => setEditCrmLocation(e.target.value)} placeholder="Location" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-primary-500" />
                                <div className="flex gap-2 pt-1">
                                    <button onClick={saveCrmEdits} className="flex-1 bg-primary-600 text-white text-[10px] font-black uppercase tracking-widest py-2 rounded-lg shadow-lg">Save</button>
                                    <button onClick={() => setIsEditingCrm(false)} className="flex-1 text-gray-400 text-[10px] font-black uppercase tracking-widest py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5">Cancel</button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {(() => {
                                    const crmEmail = selectedConversation.email || '';
                                    const crmPhone = hydratedProfile?.phone || selectedConversation.phone || '';
                                    const canEmail = crmEmail !== 'Unknown' && crmEmail.includes('@');
                                    const canPhone = crmPhone !== 'Unknown' && crmPhone.trim().length > 0;

                                    return (
                                        <>
                                <h3 className="text-sm font-extrabold text-gray-900 dark:text-white leading-tight mb-0.5 uppercase tracking-tight truncate w-full px-1">{selectedConversation.contactName}</h3>
                                <div className="flex items-center gap-1 text-gray-500 text-[9px] font-bold uppercase tracking-wide mb-2"><GlobeIcon className="w-3 h-3 opacity-60" /> <span className="truncate max-w-[180px]">{hydratedProfile?.location || selectedConversation.location || 'Unknown'}</span></div>
                                <div className="w-full space-y-1.5 bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5 p-2 rounded-lg mb-2 text-left">
                                    <button
                                        onClick={() => canEmail && setCrmActionSheet({ type: 'email', value: crmEmail })}
                                        disabled={!canEmail}
                                        className={`w-full flex items-center gap-2 text-[10px] xl:text-xs font-semibold rounded-lg px-1.5 py-1 transition-all ${canEmail ? 'text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm cursor-pointer' : 'text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        <InboxIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/>
                                        <span className="truncate">{crmEmail || 'Unknown'}</span>
                                    </button>
                                    <button
                                        onClick={() => canPhone && setCrmActionSheet({ type: 'phone', value: crmPhone })}
                                        disabled={!canPhone}
                                        className={`w-full flex items-center gap-2 text-[10px] xl:text-xs font-semibold rounded-lg px-1.5 py-1 transition-all ${canPhone ? 'text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-white/5 hover:shadow-sm cursor-pointer' : 'text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        <PhoneIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/>
                                        <span className="truncate">{crmPhone || 'Unknown'}</span>
                                    </button>
                                </div>
                                        </>
                                    );
                                })()}
                            </>
                        )}
                    </div>
                    <div className="flex bg-gray-50 dark:bg-white/5 p-1 rounded-t-xl border-b border-gray-100 dark:border-white/5 sticky top-0 z-10">
                        <button onClick={() => setActiveContactTab('history')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1 ${activeContactTab === 'history' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><MessageSquareIcon className="w-3 h-3" /> <span>History</span></button>
                        <button onClick={() => setActiveContactTab('bookings')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1 ${activeContactTab === 'bookings' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><CalendarIcon className="w-3 h-3" /> <span>Bookings</span></button>
                        <button onClick={() => setActiveContactTab('timeline')} title="Message Timeline" className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1 ${activeContactTab === 'timeline' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>⏱ <span>Timeline</span></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-5 space-y-6">
                        {activeContactTab === 'history' && (
                            <>
                            <div className="space-y-3 animate-in fade-in duration-300">
                                {contactHistory.map(hist => (
                                    <div key={hist.id} className={`p-3 bg-gray-50 dark:bg-white/5 rounded-xl border transition-all ${hist.id === selectedConversationId ? 'border-primary-500 shadow-sm' : 'border-transparent'}`}>
                                        <div className="flex justify-between items-center mb-1"><span className="text-[10px] font-bold text-gray-500 uppercase">{new Date(hist.created_at).toLocaleDateString()}</span><span className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase ${hist.id === selectedConversationId ? 'bg-primary-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}`}>{hist.status}</span></div>
                                        <p className="text-xs text-gray-700 dark:text-gray-300 truncate font-medium">{hist.last_message_preview}</p>
                                    </div>
                                ))}
                                {contactHistory.length === 0 && <p className="text-center text-[10px] uppercase font-bold text-gray-400 py-4">No Previous Conversations</p>}
                            </div>

                            {/* ── Notes Section ── */}
                            <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-white/10">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5"><NoteIcon className="w-3 h-3" /> Notes</p>
                                <div className="flex gap-2">
                                    <textarea id="crmNoteInput" name="crm_note" autoComplete="off" aria-label="CRM note input" value={crmNoteInput} onChange={e => setCrmNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs font-medium text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 resize-none min-h-[56px]" />
                                </div>
                                <button onClick={addCrmNote} disabled={!crmNoteInput.trim()} className="w-full bg-primary-600 text-white text-[10px] font-black uppercase tracking-widest py-2 rounded-lg shadow-lg disabled:opacity-30 transition-all active:scale-95">Add Note</button>
                                {selectedConversation.notes ? (
                                    <div className="space-y-2">
                                        {selectedConversation.notes.split('\n').filter(Boolean).reverse().map((note, idx, arr) => {
                                            const originalIdx = arr.length - 1 - idx;
                                            return (
                                                <div key={idx} className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-500/20 group/note relative">
                                                    <p className="text-xs text-yellow-800 dark:text-yellow-200 font-medium whitespace-pre-wrap pr-6">{note}</p>
                                                    <button onClick={() => deleteCrmNote(originalIdx)} className="absolute top-2 right-2 opacity-0 group-hover/note:opacity-100 p-1 rounded-lg text-yellow-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all" title="Delete note"><TrashIcon className="w-3 h-3" /></button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-center text-[10px] uppercase font-bold text-gray-400 py-2">No Notes Yet</p>
                                )}
                            </div>
                            </>
                        )}
                        {activeContactTab === 'bookings' && (
                            <div className="space-y-4 animate-in fade-in duration-300">
                                {recentBookings.map((booking, i) => (
                                    <div key={booking.id} className={`p-4 rounded-[20px] shadow-sm bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10`}>
                                        <p className={`text-xs font-black mb-1 uppercase tracking-tight text-gray-900 dark:text-white`}>{booking.title}</p>
                                        <div className={`flex justify-between text-[9px] font-black uppercase tracking-widest text-primary-600`}><span>{booking.date || booking.event_date}</span><span>{booking.time || booking.event_time}</span></div>
                                    </div>
                                ))}
                                {recentBookings.length === 0 && <p className="text-center text-[10px] uppercase font-bold text-gray-400">No Bookings</p>}
                            </div>
                        )}
                        {activeContactTab === 'timeline' && (
                            <div className="space-y-1 animate-in fade-in duration-300">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3">Message Flow — {selectedConversation.messages.length} event{selectedConversation.messages.length !== 1 ? 's' : ''}</p>
                                {selectedConversation.messages.length === 0 && (
                                    <p className="text-center text-[10px] uppercase font-bold text-gray-400 py-6">No messages yet</p>
                                )}
                                <div className="relative">
                                    <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-200 dark:bg-white/10" />
                                    <div className="space-y-3">
                                        {selectedConversation.messages.map((msg, idx) => {
                                            const isUser = msg.role === 'user';
                                            const isNote = msg.type === 'note';
                                            const isSystem = msg.role === 'system';
                                            const isPending = (msg as any).pending === true;
                                            const dotColor = isNote ? 'bg-yellow-400' : isUser ? 'bg-primary-500' : isSystem ? 'bg-gray-400' : 'bg-emerald-500';
                                            const roleLabel = isNote ? 'Note' : isUser ? 'User' : isSystem ? 'System' : 'Agent';
                                            const roleColor = isNote ? 'text-yellow-600 dark:text-yellow-400' : isUser ? 'text-primary-600 dark:text-primary-400' : isSystem ? 'text-gray-500 dark:text-gray-400' : 'text-emerald-600 dark:text-emerald-400';
                                            return (
                                                <div key={msg.id || idx} className="flex items-start gap-3 pl-2">
                                                    <div className={`w-5 h-5 rounded-full ${dotColor} flex items-center justify-center shrink-0 mt-0.5 z-10 ring-2 ring-white dark:ring-[#0F1115] shadow-sm ${isPending ? 'opacity-50' : ''}`}>
                                                        <span className="text-white text-[7px] font-black">{roleLabel[0]}</span>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className={`text-[9px] font-black uppercase tracking-widest truncate line-clamp-1 max-w-[60px] ${roleColor}`} title={roleLabel}>{roleLabel}</span>
                                                            <span className="text-[8px] text-gray-400 font-bold truncate line-clamp-1 max-w-[40px]" title={new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                            {isPending && (
                                                                <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-0.5">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse inline-block" />
                                                                    Pending
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className={`text-[10px] font-medium leading-relaxed mt-0.5 line-clamp-2 ${isPending ? 'opacity-60' : ''} ${isNote ? 'text-yellow-800 dark:text-yellow-200 italic' : 'text-gray-700 dark:text-gray-300'}`} title={msg.text}>{msg.text}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                        </div>
                    ),
                } : undefined}
            />

            {messageToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-xl p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-sm rounded-[32px] shadow-2xl border border-red-500/30 p-8 text-center">
                        <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500"><TrashIcon className="w-6 h-6" /></div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tight">Delete Message?</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">This message will be permanently removed.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setMessageToDelete(null)} className="flex-1 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 transition-all">Cancel</button>
                            <button onClick={handleDeleteMessage} disabled={isDeleting} className="flex-1 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest bg-red-600 hover:bg-red-700 text-white transition-all disabled:opacity-50">{isDeleting ? '...' : 'Delete'}</button>
                        </div>
                    </div>
                </div>
            )}

            {conversationToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-md rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-2 border-red-500/40 p-10 relative overflow-hidden text-center">
                        <div className="relative z-10"><div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-8 text-red-500 border-2 border-red-500/20"><AlertTriangleIcon className="w-12 h-12" /></div><h3 className="text-3xl font-black text-gray-900 dark:text-white mb-4 uppercase tracking-tighter">Purge Record?</h3><div className="flex flex-col gap-3"><button onClick={() => handleDeleteConversation(conversationToDelete)} disabled={isDeleting} className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-5 rounded-[24px] transition-all shadow-2xl uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3">{isDeleting ? 'PURGING...' : 'DELETE FOREVER'}</button><button onClick={() => setConversationToDelete(null)} className="w-full text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-4 rounded-[24px] transition-all text-[10px] uppercase tracking-widest">Cancel</button></div></div>
                    </div>
                </div>
            )}

            {crmActionSheet && (
                <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setCrmActionSheet(null)}>
                    <div className="w-full max-w-sm bg-white dark:bg-[#0B0C10] border border-gray-200 dark:border-white/10 rounded-[28px] p-4 shadow-2xl animate-in slide-in-from-bottom-3 duration-200" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                            const rawValue = crmActionSheet.value || '';
                            const normalizedPhone = rawValue.replace(/[^\d+]/g, '');
                            const canCall = normalizedPhone.replace(/\D/g, '').length >= 6;
                            const canEmailCompose = /^\S+@\S+\.\S+$/.test(rawValue.trim());
                            const canCopy = rawValue.trim().length > 0;

                            return (
                                <>
                        <h4 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white mb-1">
                            {crmActionSheet.type === 'phone' ? 'Phone Actions' : 'Email Actions'}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate mb-4">{crmActionSheet.value}</p>

                        <div className="space-y-2">
                            {crmActionSheet.type === 'phone' ? (
                                <>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleCrmPhoneAction('call')}
                                        disabled={!canCall}
                                        className="w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest"
                                    >
                                        Call Now
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => handleCrmPhoneAction('copy')}
                                        disabled={!canCopy}
                                        className="w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest"
                                    >
                                        Copy Number
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleCrmEmailAction('compose')}
                                        disabled={!canEmailCompose}
                                        className="w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest"
                                    >
                                        Send Email
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => handleCrmEmailAction('copy')}
                                        disabled={!canCopy}
                                        className="w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest"
                                    >
                                        Copy Email
                                    </Button>
                                </>
                            )}
                            <Button onClick={() => setCrmActionSheet(null)} variant="ghost" size="sm" className="w-full rounded-xl text-gray-500 dark:text-gray-400 py-2 text-[10px] font-black uppercase tracking-widest">Cancel</Button>
                        </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            )}

            {crmActionFeedback && (
                <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-[1100] -translate-x-1/2 pointer-events-none">
                    <div className="px-4 py-2 rounded-xl bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest shadow-2xl dark:bg-white dark:text-gray-900 fade-in zoom-in-95 duration-200">
                        {crmActionFeedback}
                    </div>
                </div>
            )}

            {isManagingQuickReplies && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-2xl rounded-[48px] shadow-[0_40px_100px_rgba(99,102,241,0.3)] border-2 border-primary-500/40 p-8 relative overflow-hidden">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter">Quick Replies</h3>
                            <button onClick={() => setIsManagingQuickReplies(false)} className="text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors text-2xl">×</button>
                        </div>
                        <div className="max-h-[400px] overflow-y-auto space-y-3 mb-6 custom-scrollbar">
                            {cannedResponses.map((reply) => (
                                <div key={reply.id} className="flex items-center justify-between gap-3 p-4 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 group hover:shadow-md transition-all">
                                    <div className="flex-1">
                                        <div className="font-bold text-gray-900 dark:text-white text-[10px] uppercase tracking-widest">{reply.title}</div>
                                        <div className="text-gray-600 dark:text-gray-400 text-xs mt-1 line-clamp-2">{reply.content}</div>
                                    </div>
                                    <button onClick={() => deleteCannedResponse(reply.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30 p-2 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-gray-200 dark:border-white/10 pt-6 space-y-3">
                            <input id="quickReplyTitle" name="quick_reply_title" type="text" autoComplete="off" value={newCannedTitle} onChange={e => setNewCannedTitle(e.target.value)} placeholder="Quick reply title (e.g., 'Welcome')" className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder-gray-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400" />
                            <textarea id="quickReplyContent" name="quick_reply_content" autoComplete="off" value={newCannedContent} onChange={e => setNewCannedContent(e.target.value)} placeholder="Quick reply message..." className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder-gray-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 resize-none min-h-[100px]" />
                            <div className="flex gap-3">
                                <button onClick={() => saveCannedResponse()} disabled={!newCannedTitle.trim() || !newCannedContent.trim()} className="flex-1 bg-gradient-to-r from-primary-600 to-primary-700 text-white font-black py-3 rounded-xl transition-all shadow-xl shadow-primary-500/30 active:scale-95 disabled:opacity-30 uppercase text-xs tracking-widest">Save</button>
                                <button onClick={() => setIsManagingQuickReplies(false)} className="flex-1 text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-3 rounded-xl transition-all text-xs uppercase tracking-widest">Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            </div>{/* end flex-1 content wrapper */}
        </div>
    );
};

export default UnifiedInboxScreen;
