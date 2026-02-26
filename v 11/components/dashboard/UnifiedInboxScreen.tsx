
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { InboxConversation, InboxMessage, AgentChannel, Workspace, TicketStatus, TicketPriority, CannedResponse, Contact, Agent } from '../../types';
import { SearchIcon } from '../icons/SearchIcon';
import { MonitorIcon } from '../icons/MonitorIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { VoiceIcon } from '../icons/VoiceIcon';
import { TikTokIcon } from '../icons/TikTokIcon';
import { SendIcon } from '../icons/SendIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { NoteIcon } from '../icons/NoteIcon';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import { CalendarIcon } from '../icons/CalendarIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { FilterIcon } from '../icons/FilterIcon';
import { UserIcon } from '../icons/UserIcon';
import { TagIcon } from '../icons/TagIcon';
import { PhoneIcon } from '../icons/PhoneIcon';
import { GlobeIcon } from '../icons/GlobeIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { LightningIcon } from '../icons/LightningIcon';
import { EditIcon } from '../icons/EditIcon';
import { PanelLeftCloseIcon } from '../icons/PanelLeftCloseIcon';
import { PanelLeftOpenIcon } from '../icons/PanelLeftOpenIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { MenuVerticalIcon } from '../icons/MenuVerticalIcon';
import { SparklesIcon } from '../icons/SparklesIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { ClockIcon } from '../icons/ClockIcon';
import { MessageSquareIcon } from '../icons/MessageSquareIcon';
import { BotIcon } from '../icons/BotIcon';
import { PhoneOutgoingIcon } from '../icons/PhoneOutgoingIcon';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { GoogleGenAI } from '@google/genai';
import MobileDrawerHeader from './common/MobileDrawerHeader';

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
    telegram: SendIcon,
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
    sms: 'bg-indigo-50 text-indigo-600 border border-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-300 dark:border-indigo-500/20',
};

const SOCIAL_HANDLE_FILTERS: Array<{ label: string; value: string; Icon: React.FC<any>; activeClass: string; inactiveClass: string; isDefault?: boolean }> = [
    { label: 'All', value: 'All', Icon: InboxIcon, activeClass: 'bg-indigo-600 text-white shadow-lg', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-gray-500 dark:text-gray-300 border border-gray-200 dark:border-white/10', isDefault: true },
    { label: 'Website', value: 'web', Icon: MonitorIcon, activeClass: 'bg-violet-600 text-white shadow-lg shadow-violet-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-violet-600 dark:text-violet-300 border border-violet-200 dark:border-violet-500/20', isDefault: true },
    { label: 'WhatsApp', value: 'whatsapp', Icon: WhatsAppIcon, activeClass: 'bg-[#25D366] text-white shadow-lg shadow-green-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-[#25D366] border border-green-200 dark:border-green-500/20', isDefault: true },
    { label: 'Facebook', value: 'facebook', Icon: FacebookIcon, activeClass: 'bg-[#1877F2] text-white shadow-lg shadow-blue-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-[#1877F2] border border-blue-200 dark:border-blue-500/20', isDefault: true },
    { label: 'Instagram', value: 'instagram', Icon: InstagramIcon, activeClass: 'bg-gradient-to-r from-[#fdf497] via-[#fd5949] via-[#d6249f] to-[#285AEB] text-white shadow-lg shadow-pink-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-[#d6249f] border border-pink-200 dark:border-pink-500/20', isDefault: true },
    { label: 'TikTok', value: 'tiktok', Icon: TikTokIcon, activeClass: 'bg-black text-white shadow-lg shadow-black/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-black dark:text-white border border-gray-300 dark:border-white/20' },
    { label: 'Telegram', value: 'telegram', Icon: SendIcon, activeClass: 'bg-[#229ED9] text-white shadow-lg shadow-sky-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-[#229ED9] border border-sky-200 dark:border-sky-500/20' },
    { label: 'FB Comments', value: 'facebook_comments', Icon: FacebookIcon, activeClass: 'bg-blue-600 text-white shadow-lg shadow-blue-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-500/20' },
    { label: 'IG Comments', value: 'instagram_comments', Icon: InstagramIcon, activeClass: 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-fuchsia-600 dark:text-fuchsia-300 border border-fuchsia-200 dark:border-fuchsia-500/20' },
    { label: 'Comments', value: 'comments', Icon: MessageSquareIcon, activeClass: 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30', inactiveClass: 'bg-white/80 dark:bg-white/[0.03] text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/20' },
];

const InboxChatMessage: React.FC<{ 
    message: InboxMessage; 
    onDeleteRequest: (id: string) => void;
    contactAvatar?: string;
}> = ({ message, onDeleteRequest, contactAvatar }) => {
    const isUser = message.role === 'user';
    const isNote = message.type === 'note';

    if (isNote) {
        return (
            <div className="flex items-center justify-center my-6 px-4 group relative animate-in fade-in zoom-in-95 duration-300">
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-500/20 rounded-xl px-5 py-3 max-w-[85%] text-sm text-yellow-800 dark:text-yellow-200/80 flex items-start gap-3 shadow-sm relative">
                    <NoteIcon className="w-4 h-4 text-yellow-600 dark:text-yellow-500 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-bold text-yellow-700 dark:text-yellow-500 text-xs uppercase mr-2 tracking-wider">Internal Note</span>
                        <p className="leading-relaxed whitespace-pre-wrap font-semibold text-xs md:text-sm">{message.text}</p>
                        <div className="text-[9px] font-bold text-yellow-600/60 mt-1 uppercase text-right">
                            {new Date(message.timestamp).toLocaleString()}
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
         <div className={`flex items-end gap-2 sm:gap-3 my-3 sm:my-4 ${isUser ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300 group`}>
            {!isUser && (
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[9px] sm:text-[10px] font-black bg-gradient-to-br from-indigo-600 to-indigo-700 text-white shadow-lg shrink-0 uppercase ring-2 ring-white/20 dark:ring-[#0F1115]">
                    AI
                </div>
            )}
            
            <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[80%] sm:max-w-[75%] relative`}>
                <div className={`px-4 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-sm leading-relaxed shadow-lg font-medium relative transition-all ${isUser ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-[20px] rounded-tr-sm shadow-indigo-500/30' : 'bg-white dark:bg-gradient-to-br dark:from-[#1A1D23] dark:to-[#1F2229] text-gray-900 dark:text-gray-100 border border-gray-100 dark:border-white/10 rounded-[20px] rounded-tl-sm'}`}>
                    <p className="whitespace-pre-wrap">{message.text}</p>
                    
                    <button 
                        onClick={() => onDeleteRequest(message.id)} 
                        className={`opacity-0 group-hover:opacity-100 absolute -top-2 ${isUser ? '-left-2' : '-right-2'} bg-white dark:bg-gray-800 p-1.5 rounded-full shadow-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all border border-gray-100 dark:border-white/10 z-10 scale-90 hover:scale-110 min-w-[44px] min-h-[44px] flex items-center justify-center sm:min-w-0 sm:min-h-0`}
                        title="Delete Message"
                    >
                        <TrashIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                </div>
                <div className={`text-[9px] sm:text-[10px] font-bold text-gray-400 mt-1 px-1 uppercase tracking-wider opacity-60 flex items-center gap-1 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                    {new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </div>
            </div>

            {isUser && contactAvatar && (
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden shrink-0 border border-gray-100 dark:border-white/10 shadow-lg">
                    <img src={contactAvatar} alt="User" className="w-full h-full object-cover" />
                </div>
            )}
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
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${value !== 'All' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-white/5 text-gray-500 hover:text-gray-900 dark:hover:text-white border border-gray-100 dark:border-white/5'}`}
            >
                {useKebabIcon ? <MenuVerticalIcon className="w-3.5 h-3.5" /> : <Icon className="w-3 h-3" />}
                {!useKebabIcon && <span>{value === 'All' ? label : value}</span>}
                {!useKebabIcon && <ChevronDownIcon className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />}
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl z-[110] py-1 overflow-hidden animate-in fade-in zoom-in-95 origin-top-left">
                    <button onClick={() => { onChange('All'); setIsOpen(false); }} className="w-full text-left px-4 py-2 text-[10px] font-bold text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5 uppercase tracking-widest">Show All</button>
                    <div className="h-px bg-gray-100 dark:bg-white/5 my-1"></div>
                    {options.map(opt => (
                        <button 
                            key={opt}
                            onClick={() => { onChange(opt); setIsOpen(false); }}
                            className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors ${value === opt ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'}`}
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
    initialConversationId?: string | null;
    onConversationIdReset?: () => void;
}

const UnifiedInboxScreen: React.FC<UnifiedInboxScreenProps> = ({ 
    workspaces = [], 
    onBookingClick, 
    title = "Unified Inbox",
    showWorkspaceIdentity = false,
    initialConversationId = null,
    onConversationIdReset,
}) => {
    const [conversations, setConversations] = useState<InboxConversation[]>([]);
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
    const [messageInput, setMessageInput] = useState('');
    const [inputMode, setInputMode] = useState<'reply' | 'note'>('reply');
    const [isCrmOpen, setIsCrmOpen] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [isMessagesLoading, setIsMessagesLoading] = useState(false);
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    const [isAssignMenuOpen, setIsAssignMenuOpen] = useState(false);
    
    const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
    const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [contactHistory, setContactHistory] = useState<any[]>([]);
    const [activeContactTab, setActiveContactTab] = useState<'history' | 'bookings' | 'notes' | 'timeline'>('history');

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
        recipientId?: string; agentId?: string; timestamp: string;
    }>>(() => {
        try { return JSON.parse(localStorage.getItem('inbox_offline_queue') || '[]'); } catch { return []; }
    });

    // Flush offline queue when we come back online
    const flushOfflineQueue = useCallback(async (queue: typeof offlineQueue) => {
        if (!queue.length) return;
        const remaining: typeof offlineQueue = [];
        for (const item of queue) {
            try {
                await supabase.from('inbox_messages').insert({
                    conversation_id: item.convId, role: 'agent', content: item.content, type: item.type
                });
                // Attempt provider delivery if needed
                if (item.channel && item.recipientId && item.agentId) {
                    const { data: { session } } = await supabase.auth.getSession();
                    if (session?.access_token) {
                        await fetch(`/api/integrations/${item.channel}/send`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
                            body: JSON.stringify({ agentId: item.agentId, recipientId: item.recipientId, message: item.content }),
                        }).catch(() => null);
                    }
                }
            } catch {
                remaining.push(item);
            }
        }
        setOfflineQueue(remaining);
        localStorage.setItem('inbox_offline_queue', JSON.stringify(remaining));
        if (remaining.length < queue.length) {
            // update optimistic messages from "pending" → sent
            setConversations(prev => prev.map(c => ({
                ...c,
                messages: c.messages.map(m => m.id.startsWith('offline-')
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
    const [isFilterRailOpen, setIsFilterRailOpen] = useState(true);
    const [showFilterPicker, setShowFilterPicker] = useState(false);
    const [enabledFilterValues, setEnabledFilterValues] = useState<string[]>(() =>
        SOCIAL_HANDLE_FILTERS.filter(item => item.isDefault).map(item => item.value)
    );
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const chatScrollRef = useRef<HTMLDivElement>(null);
    const quickReplyRef = useRef<HTMLDivElement>(null);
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
    const visibleSocialFilters = SOCIAL_HANDLE_FILTERS.filter(item => item.value === 'All' || enabledFilterValues.includes(item.value));
    const pickerSocialFilters = SOCIAL_HANDLE_FILTERS.filter(item => item.value !== 'All');

    const toggleSocialFilterVisibility = (value: string) => {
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
        const onResize = () => setIsMobile(window.innerWidth < 768);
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
                avatar: m.profiles?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.user_id}`,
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
                contactName: c.contact_name || 'Visitor',
                contactAvatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.contact_name}`,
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
    });

    useEffect(() => {
        if (workspaceIds.length === 0) {
            setConversations([]);
            setIsLoading(false);
            return;
        }
        setIsLoading(conversationsQuery.isLoading);
        if (conversationsQuery.data) {
            setConversations(conversationsQuery.data);
        }
    }, [workspaceIds.length, conversationsQuery.data, conversationsQuery.isLoading]);

    useEffect(() => {
        const channel = supabase.channel('inbox-realtime-monitor')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, () => queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] }))
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages' }, () => queryClient.invalidateQueries({ queryKey: ['inbox-conversations', workspaceIdsKey] }))
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [workspaceIdsKey, queryClient]);

    useEffect(() => {
        if (initialConversationId && conversations.length > 0) {
            setSelectedConversationId(initialConversationId);
            if (onConversationIdReset) onConversationIdReset();
        }
    }, [initialConversationId, conversations, onConversationIdReset]);


    const selectedConversation = conversations.find(c => c.id === selectedConversationId);

    // Virtual list for chat messages
    const chatMessages = selectedConversation?.messages ?? [];
    const msgVirtualizer = useVirtualizer({
        count: chatMessages.length,
        getScrollElement: () => chatScrollRef.current,
        estimateSize: () => 88,     // average message row height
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

    // AUTO-GENERATE AI SUGGESTIONS on conversation open
    useEffect(() => {
        if (!selectedConversation || selectedConversation.messages.length === 0 || !selectedConversation.ai_enabled) return;
        generateAiSuggestions();
    }, [selectedConversation?.id]);

    const generateAiSuggestions = async () => {
        if (!selectedConversation || selectedConversation.messages.length === 0) return;
        setIsGeneratingSuggestions(true);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const context = selectedConversation.messages.slice(-5).map(m => `${m.role}: ${m.text}`).join('\n');
            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: `Based on this chat context, suggest 3 short professional replies. JSON array of 3 strings. Context: ${context}`,
                config: { responseMimeType: "application/json" }
            });
            const text = response.text;
            if (text) setAiReplySuggestions(JSON.parse(text));
        } catch (e) {
        } finally {
            setIsGeneratingSuggestions(false);
        }
    };

    const findRelatedConversationIds = async (convo: InboxConversation) => {
        const hasEmail = convo.email && convo.email !== 'Unknown' && convo.email.includes('@');
        const isNamed = convo.contactName && !['Visitor', 'Guest', 'Unknown', ''].includes(convo.contactName);
        
        let ids = [convo.id];
        if (hasEmail || isNamed) {
            const query = supabase.from('inbox_conversations').select('id');
            if (hasEmail) query.ilike('email', convo.email!);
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
            const relatedIds = await findRelatedConversationIds(selectedConversation);
            
            // 1. Fetch Latest Profile from CRM (Source of Truth)
            if (email && email.includes('@')) {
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
            let bookingQuery = supabase.from('calendar_events').select('*');
            if (email && email.includes('@')) {
                // If we have email, find all bookings for this user across all sessions
                // We'll need user's email saved in calendar_events or link via convo_id
                bookingQuery = bookingQuery.in('conversation_id', relatedIds);
            } else {
                bookingQuery = bookingQuery.eq('conversation_id', selectedConversation.id);
            }
            
            const { data: bookings } = await bookingQuery.order('event_date', { ascending: false });
            setRecentBookings(bookings || []);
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
            if (!selected) return;
            if (!appendOlder) setIsMessagesLoading(true);

            const relatedIds = await findRelatedConversationIds(selected);
            relatedConversationIdsRef.current = relatedIds;

            // Fetch total count to determine if there are older messages
            const { count: totalCount } = await supabase
                .from('inbox_messages')
                .select('*', { count: 'exact', head: true })
                .in('conversation_id', relatedIds);

            // Fetch newest MESSAGE_PAGE_SIZE messages (reverse order then re-reverse)
            const from = Math.max(0, (totalCount ?? 0) - MESSAGE_PAGE_SIZE - offset);
            const to = Math.max(0, (totalCount ?? 0) - 1 - offset);
            const { data: msgs } = await supabase
                .from('inbox_messages')
                .select('*')
                .in('conversation_id', relatedIds)
                .order('created_at', { ascending: true })
                .range(from, to);

            if (!active || !msgs) return;

            setHasOlderMessages(from > 0);

            const formatted = msgs.map((m: any) => ({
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
            setIsMessagesLoading(false);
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
    }, [selectedConversationId, selectedConversation?.email, selectedConversation?.contactName]);

    const loadOlderMessages = useCallback(async () => {
        if (isLoadingOlder || !hasOlderMessages || !selectedConversation) return;
        setIsLoadingOlder(true);
        const newOffset = (selectedConversation.messages?.filter(m => !m.id.startsWith('offline-')).length ?? 0);
        const relatedIds = relatedConversationIdsRef.current;
        const { count: totalCount } = await supabase
            .from('inbox_messages')
            .select('*', { count: 'exact', head: true })
            .in('conversation_id', relatedIds);
        const from = Math.max(0, (totalCount ?? 0) - MESSAGE_PAGE_SIZE - newOffset);
        const to = Math.max(0, (totalCount ?? 0) - 1 - newOffset);
        const { data: msgs } = await supabase
            .from('inbox_messages')
            .select('*')
            .in('conversation_id', relatedIds)
            .order('created_at', { ascending: true })
            .range(from, to);
        if (msgs) {
            const formatted = msgs.map((m: any) => ({ id: m.id, role: m.role, text: m.content, type: m.type, timestamp: m.created_at }));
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
        }
        setIsLoadingOlder(false);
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
        if (!textToUse.trim() || !selectedConversationId) return;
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
                channel: PROVIDER_SEND_CHANNELS.includes(channel) ? providerKey : undefined,
                recipientId: recipientId || undefined,
                agentId: convo?.agentId || undefined,
                timestamp: new Date().toISOString(),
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

        await supabase.from('inbox_messages').insert({ conversation_id: selectedConversationId, role: 'agent', content, type });
        if (type === 'note') {
            const updatedNotes = (convo?.notes || '') + (convo?.notes ? '\n' : '') + content;
            await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversationId);
            setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, notes: updatedNotes } : c));
        } else {
            await supabase.from('inbox_conversations').update({ last_message_preview: content, unread: false }).eq('id', selectedConversationId);

            // Deliver reply via provider API for social channels
            if (convo && PROVIDER_SEND_CHANNELS.includes(channel)) {
                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    const token = session?.access_token;
                    if (token && recipientId && convo.agentId) {
                        await fetch(`/api/integrations/${providerKey}/send`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`,
                            },
                            body: JSON.stringify({
                                workspace_id: activeWorkspace?.id,
                                agent_id: convo.agentId,
                                recipientId,
                                message: content,
                            }),
                        });
                    }
                } catch (err) {
                    console.error('Failed to send via provider:', err);
                }
            }
        }
        setAiReplySuggestions([]);
    };

    const handleDeleteConversation = async (id: string) => {
        setIsDeleting(true);
        try {
            await Promise.all([
                supabase.from('inbox_messages').delete().eq('conversation_id', id),
                supabase.from('calendar_events').delete().eq('conversation_id', id)
            ]);
            await supabase.from('inbox_conversations').delete().eq('id', id);
            setConversations(prev => prev.filter(c => c.id !== id));
            if (selectedConversationId === id) setSelectedConversationId(null);
            setConversationToDelete(null);
        } catch (err) {} finally { setIsDeleting(false); }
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

    const addCrmNote = async () => {
        if (!crmNoteInput.trim() || !selectedConversation) return;
        // Save as internal note message
        await supabase.from('inbox_messages').insert({
            conversation_id: selectedConversation.id,
            role: 'agent',
            content: crmNoteInput,
            type: 'note'
        });
        // Update notes field
        const updatedNotes = (selectedConversation.notes || '') + (selectedConversation.notes ? '\n' : '') + crmNoteInput;
        await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversation.id);
        setConversations(prev => prev.map(c => c.id === selectedConversation.id ? { ...c, notes: updatedNotes } : c));
        setCrmNoteInput('');
    };

    const appendCrmActivityLog = async (activity: string) => {
        if (!selectedConversation) return;
        const note = `[Activity] ${activity}`;
        await supabase.from('inbox_messages').insert({
            conversation_id: selectedConversation.id,
            role: 'agent',
            content: note,
            type: 'note'
        });

        const currentNotes = conversations.find(c => c.id === selectedConversation.id)?.notes || '';
        const updatedNotes = currentNotes ? `${currentNotes}\n${note}` : note;
        await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversation.id);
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
    }, [conversations, searchQuery, statusFilter, priorityFilter, channelFilter, agentFilter, agents]);

    return (
        <div className="flex flex-col h-full bg-white dark:bg-luxury-950 text-gray-900 dark:text-gray-200 overflow-hidden relative">
            {/* ── Offline banner ───────────────────────────────────────────────── */}
            {!isOnline && (
                <div className="shrink-0 flex items-center justify-center gap-2 px-4 py-2 bg-amber-500/20 border-b border-amber-500/30 text-amber-300 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    Offline — messages will be sent when reconnected
                    {offlineQueue.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
                            {offlineQueue.length} queued
                        </span>
                    )}
                </div>
            )}
            <div className="flex flex-1 min-h-0 overflow-hidden">
            <div className={`flex relative shrink-0 transition-all duration-300 ${isFilterRailOpen ? 'w-[84px]' : 'w-10'} ${selectedConversation && isMobile ? 'hidden' : 'flex'}`}>
                <div className={`h-full m-2 rounded-[20px] border border-gray-200/80 dark:border-white/10 bg-gray-100/90 dark:bg-luxury-900/85 backdrop-blur-xl shadow-[0_12px_30px_rgba(15,23,42,0.16)] transition-all duration-300 overflow-hidden ${isFilterRailOpen ? 'w-[66px] p-2.5' : 'w-0 p-0 border-transparent bg-transparent shadow-none'}`}>
                    <div className="flex h-full flex-col items-center gap-2">
                        {visibleSocialFilters.map(({ label, value, Icon, activeClass, inactiveClass }) => (
                            <button
                                key={value}
                                onClick={() => setChannelFilter(value)}
                                className={`w-11 h-11 rounded-[12px] flex items-center justify-center transition-all ${channelFilter === value ? activeClass : `${inactiveClass} bg-white dark:bg-white/95 dark:text-gray-700 border-transparent`}`}
                                title={label}
                            >
                                <Icon className="w-[18px] h-[18px]" />
                            </button>
                        ))}
                        <div className="w-8 border-t border-gray-300/80 dark:border-white/20 my-1" />
                        <button
                            onClick={() => setShowFilterPicker(true)}
                            className="w-11 h-11 rounded-[12px] flex items-center justify-center transition-all bg-white dark:bg-white/95 text-gray-500 dark:text-gray-700 border border-dashed border-gray-300 dark:border-gray-300 hover:border-indigo-300 dark:hover:border-indigo-400"
                            title="Add/Remove Social Icons"
                        >
                            <PlusIcon className="w-[18px] h-[18px]" />
                        </button>
                    </div>
                </div>

                <button
                    onClick={() => setIsFilterRailOpen(prev => !prev)}
                    className="absolute -right-0.5 top-1/2 -translate-y-1/2 w-8 h-14 rounded-r-[18px] rounded-l-[10px] border border-gray-500/25 dark:border-white/10 bg-gray-700 dark:bg-luxury-800 text-gray-100 dark:text-gray-300 shadow-lg flex items-center justify-center"
                    title={isFilterRailOpen ? 'Close Filters' : 'Open Filters'}
                >
                    {isFilterRailOpen ? <PanelLeftCloseIcon className="w-4 h-4" /> : <PanelLeftOpenIcon className="w-4 h-4" />}
                </button>
            </div>

            <aside style={{ width: selectedConversation ? (isMobile ? '100%' : `${listWidth}px`) : '100%' }} className={`${selectedConversation ? 'hidden md:flex' : 'flex'} flex-col border-r border-gray-200 dark:border-white/5 bg-gradient-to-b from-gray-50/80 to-white/50 dark:from-luxury-900/50 dark:to-luxury-950/30 shrink-0 transition-[width] duration-75 backdrop-blur-sm`}>
                <div className="p-6 border-b border-gray-200 dark:border-white/5 space-y-6">
                    {showWorkspaceIdentity && activeWorkspace ? (
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden">
                                <div className="absolute inset-0 opacity-20" style={{ backgroundColor: activeWorkspace.color || '#6366f1' }}></div>
                                <span className="font-black text-lg" style={{ color: activeWorkspace.color || '#6366f1' }}>{activeWorkspace.name[0]}</span>
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm font-black text-gray-900 dark:text-white truncate uppercase tracking-tight">{activeWorkspace.name}</h2>
                                <p className="text-[9px] text-indigo-500 font-black uppercase tracking-widest">Leads</p>
                            </div>
                        </div>
                    ) : title ? <h2 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h2> : null}
                    <div className="relative group">
                        <SearchIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
                        <input type="text" placeholder="Search leads..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl pl-11 pr-4 py-3 text-xs font-bold outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all dark:text-white" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <FilterMenu label="Status" icon={TagIcon} options={['New', 'Open', 'Pending', 'Resolved', 'Closed']} value={statusFilter} onChange={setStatusFilter} />
                        <FilterMenu label="Priority" icon={FilterIcon} options={['High', 'Medium', 'Low']} value={priorityFilter} onChange={setPriorityFilter} />
                        <FilterMenu label="Agent" icon={BotIcon} options={agents.map(a => a.name)} value={agentFilter} onChange={setAgentFilter} />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {isLoading && (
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
                    )}
                    {!isLoading && filteredConversations.length === 0 && (
                        <div className="p-8 text-center">
                            <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-white/5 mx-auto mb-4 flex items-center justify-center">
                                <InboxIcon className="w-6 h-6 text-gray-400" />
                            </div>
                            <p className="text-sm font-bold text-gray-600 dark:text-gray-300">No conversations found</p>
                            <p className="text-xs text-gray-400 mt-1">Try changing Social Handles tab or filters.</p>
                        </div>
                    )}
                    {filteredConversations.map(convo => {
                        const channelValue = String(convo.channel || '').toLowerCase();
                        const ChannelIcon = CHANNEL_ICONS[channelValue] || MonitorIcon;
                        const channelBadgeClass = CHANNEL_ICON_BADGE_CLASSES[channelValue] || 'bg-gray-100 text-gray-500 border border-gray-200 dark:bg-white/10 dark:text-gray-300 dark:border-white/10';
                        const commentSourceLabel = channelValue === 'facebook_comment' || channelValue === 'facebook_comments'
                            ? 'FB Comment'
                            : channelValue === 'instagram_comment' || channelValue === 'instagram_comments'
                                ? 'IG Comment'
                                : null;
                        return (
                        <div key={convo.id} onClick={() => setSelectedConversationId(convo.id)} className={`p-4 sm:p-5 border-b border-gray-100 dark:border-white/5 cursor-pointer transition-all relative group hover:bg-white dark:hover:bg-gradient-to-br dark:hover:from-white/[0.02] dark:hover:to-white/[0.01] hover:shadow-sm ${selectedConversationId === convo.id ? 'bg-white dark:bg-gradient-to-br dark:from-white/[0.04] dark:to-white/[0.02] shadow-md dark:shadow-[0_4px_20px_rgba(99,102,241,0.15)]' : ''}`}>
                            <div className="flex items-start gap-3">
                                <img src={convo.contactAvatar} alt="" className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl object-cover shrink-0 shadow-lg group-hover:scale-105 transition-transform" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex justify-between items-start mb-1 gap-2">
                                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                                            <h4 className={`text-xs sm:text-[13px] font-black truncate uppercase tracking-tight max-w-[120px] sm:max-w-none ${convo.unread ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>{convo.contactName}</h4>
                                            <span className={`w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0 ${channelBadgeClass}`}>
                                                <ChannelIcon className="w-3 h-3" />
                                            </span>
                                        </div>
                                        <span className="text-[8px] sm:text-[9px] font-bold text-gray-400 whitespace-nowrap opacity-60 uppercase shrink-0">{convo.lastMessageTimestamp}</span>
                                    </div>
                                    <p className="text-[10px] sm:text-[11px] text-gray-400 truncate font-bold opacity-80 leading-tight mb-2 pr-2 sm:pr-4">{convo.lastMessagePreview}</p>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md border ${convo.priority === 'High' ? 'bg-red-50 text-red-600 border-red-100 dark:bg-red-900/20 dark:border-red-500/20' : 'bg-gray-100 text-gray-500 border-transparent dark:bg-white/5'}`}>{convo.priority}</span>
                                        <span className="text-[8px] font-black uppercase text-indigo-600 dark:text-indigo-400 opacity-80 tracking-widest">{convo.status}</span>
                                        {commentSourceLabel && (
                                            <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-md border bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-300 dark:border-indigo-500/20">
                                                {commentSourceLabel}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )})}
                </div>
            </aside>

            {showFilterPicker && (
                <div className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowFilterPicker(false)}>
                    <div className="w-full max-w-md bg-white dark:bg-[#0F1115] border border-gray-200 dark:border-white/10 rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.35)] overflow-hidden animate-in zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-5 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-4 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Social Icons</h3>
                                <p className="mt-1 text-[10px] font-bold text-gray-500 dark:text-gray-300 uppercase tracking-widest">Add or remove filter icons</p>
                                <p className="mt-1 text-[10px] font-black text-indigo-600 dark:text-indigo-300 uppercase tracking-widest">{enabledFilterValues.length}/{pickerSocialFilters.length} Selected</p>
                            </div>
                            <button
                                onClick={() => setShowFilterPicker(false)}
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
                                        className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center justify-between ${isEnabled ? `${item.activeClass} border-transparent shadow-[0_8px_30px_rgba(99,102,241,0.35)] scale-[1.01] ring-2 ring-white/35` : 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-gray-500 dark:text-gray-300 hover:border-indigo-300 dark:hover:border-indigo-400 hover:shadow-md'}`}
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
                                            <PlusIcon className="w-4 h-4 text-indigo-500" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <main className={`${!selectedConversation ? 'hidden md:flex' : 'flex'} flex-1 flex-col bg-white dark:bg-luxury-950 relative min-w-0`}>
                {selectedConversation ? (
                    <>
                        <header className="min-h-[64px] px-4 sm:px-6 py-3 border-b border-gray-200 dark:border-white/5 flex items-center justify-between shrink-0 bg-gradient-to-r from-white/90 via-white/80 to-white/90 dark:from-luxury-950/90 dark:via-luxury-950/80 dark:to-luxury-950/90 backdrop-blur-2xl z-10 shadow-sm">
                            <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
                                <button onClick={() => setSelectedConversationId(null)} className="md:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 min-w-[44px] min-h-[44px] flex items-center justify-center"><ArrowLeftIcon className="w-5 h-5" /></button>
                                <img src={selectedConversation.contactAvatar} alt="" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover shadow-lg shrink-0 ring-2 ring-indigo-500/20" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <h3 className="font-bold text-gray-900 dark:text-white text-sm truncate max-w-[140px] sm:max-w-[220px]">{selectedConversation.contactName}</h3>
                                        <button onClick={() => setConversationToDelete(selectedConversation.id)} className="cursor-pointer text-gray-400 hover:text-red-500 transition-colors p-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center sm:min-w-0 sm:min-h-0"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                        <div className="relative" ref={statusMenuRef}>
                                            <button onClick={() => { setIsAssignMenuOpen(!isAssignMenuOpen); setIsStatusMenuOpen(false); }} className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-0.5 rounded-lg bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-900/30 dark:to-blue-800/20 text-[8px] sm:text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest transition-all hover:shadow-md min-h-[32px] sm:min-h-0" title="Assign to agent"><UserIcon className="w-3 h-3" /> {selectedConversation.assigneeId === 'Unassigned' ? 'Assign' : 'Assigned'} <ChevronDownIcon className="w-2.5 h-2.5" /></button>
                                            {isAssignMenuOpen && (
                                                <div className="absolute top-full left-0 mt-2 w-52 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[110] py-1 overflow-hidden animate-in fade-in zoom-in-95 origin-top-left max-h-[300px] overflow-y-auto custom-scrollbar">
                                                    <button onClick={() => { assignConversation('Unassigned'); setIsAssignMenuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${selectedConversation.assigneeId === 'Unassigned' ? 'text-blue-600' : 'text-gray-500'}`}>Unassigned</button>
                                                    {teamMembers.length > 0 && (
                                                        <>
                                                            <div className="px-4 py-1.5 text-[8px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 dark:bg-white/5">Team Members</div>
                                                            {teamMembers.map(member => (
                                                                <button key={member.id} onClick={() => { assignConversation(member.id); setIsAssignMenuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-[10px] font-bold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center gap-2.5 ${selectedConversation.assigneeId === member.id ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'text-gray-600 dark:text-gray-300'}`}>
                                                                    <img src={member.avatar} className="w-5 h-5 rounded-full object-cover" alt="" />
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
                                                                    <div className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center"><BotIcon className="w-3 h-3 text-indigo-600" /></div>
                                                                    <span className="uppercase tracking-wider">{agent.name}</span>
                                                                </button>
                                                            ))}
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <button onClick={() => { setIsStatusMenuOpen(!isStatusMenuOpen); setIsAssignMenuOpen(false); }} className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-0.5 rounded-lg bg-gradient-to-br from-indigo-50 to-indigo-100/50 dark:from-indigo-900/30 dark:to-indigo-800/20 text-[8px] sm:text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest transition-all hover:shadow-md min-h-[32px] sm:min-h-0">{selectedConversation.status} <ChevronDownIcon className="w-2.5 h-2.5" /></button>
                                            {isStatusMenuOpen && (
                                                <div className="absolute top-full left-0 mt-2 w-36 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[110] py-1 overflow-hidden animate-in fade-in zoom-in-95 origin-top-left">
                                                    {(['New', 'Open', 'Pending', 'Resolved', 'Closed'] as TicketStatus[]).map(s => (
                                                        <button key={s} onClick={() => updateTicketStatus(s)} className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${selectedConversation.status === s ? 'text-indigo-600' : 'text-gray-500'}`}>{s}</button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <button onClick={() => toggleAiForChat(!selectedConversation.ai_enabled)} className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-0.5 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-widest transition-all min-h-[32px] sm:min-h-0 ${selectedConversation.ai_enabled ? 'bg-gradient-to-br from-green-50 to-green-100/50 text-green-600 dark:from-green-900/30 dark:to-green-800/20 dark:text-green-400 shadow-sm' : 'bg-gray-100 text-gray-400 dark:bg-white/5'}`}>AI {selectedConversation.ai_enabled ? 'Active' : 'Paused'}</button>
                                    </div>
                                </div>
                            </div>
                            <button onClick={() => setIsCrmOpen(!isCrmOpen)} className={`flex p-2 transition-all min-w-[44px] min-h-[44px] items-center justify-center ${isCrmOpen ? 'text-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl' : 'text-gray-400 hover:text-indigo-600'}`}><PanelLeftCloseIcon className={`w-5 h-5 transition-transform ${isCrmOpen ? '' : 'rotate-180'}`} /></button>
                        </header>
                        <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 bg-gradient-to-b from-gray-50/50 to-white dark:from-luxury-950/50 dark:to-luxury-950/30 custom-scrollbar scroll-smooth">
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
                                                className="pb-2"
                                            >
                                                <InboxChatMessage
                                                    message={msg}
                                                    onDeleteRequest={setMessageToDelete}
                                                    contactAvatar={selectedConversation?.contactAvatar}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="p-4 sm:p-5 md:p-6 border-t border-gray-200 dark:border-white/5 shrink-0 bg-gradient-to-t from-white via-white to-gray-50/30 dark:from-luxury-950 dark:via-luxury-950 dark:to-luxury-950/80 backdrop-blur-sm relative">
                            <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-white/[0.02] dark:to-white/[0.01] border border-gray-200 dark:border-white/10 rounded-[24px] sm:rounded-[32px] p-2 sm:p-3 shadow-lg dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                                <div className="flex justify-between items-center mb-2 px-2 sm:px-3 pt-1 sm:pt-2">
                                    <div className="flex gap-1.5 sm:gap-2">
                                        <button onClick={() => setInputMode('reply')} className={`text-[8px] sm:text-[9px] font-black uppercase px-3 sm:px-4 py-2 sm:py-1.5 rounded-full transition-all min-h-[44px] sm:min-h-0 flex items-center justify-center ${inputMode === 'reply' ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-500/30' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}>Message</button>
                                        <button onClick={() => setInputMode('note')} className={`flex items-center gap-1.5 sm:gap-2 text-[8px] sm:text-[9px] font-black uppercase px-3 sm:px-4 py-2 sm:py-1.5 rounded-full transition-all min-h-[44px] sm:min-h-0 ${inputMode === 'note' ? 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-white shadow-lg shadow-yellow-500/30' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}><NoteIcon className="w-3 sm:w-3.5 h-3 sm:h-3.5" /> <span className="hidden xs:inline">Note</span></button>
                                    </div>
                                </div>
                                <textarea value={messageInput} onChange={e => setMessageInput(e.target.value)} onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }} placeholder={inputMode === 'note' ? "Internal team note..." : "Type your reply..."} className="w-full bg-transparent border-none text-xs sm:text-sm font-bold p-3 sm:p-4 min-h-[60px] sm:min-h-[80px] resize-none outline-none dark:text-white px-3 sm:px-6" />
                                <div className="flex items-center justify-between p-1 sm:p-2">
                                    <div className="flex items-center gap-1.5 relative" ref={quickReplyRef}>
                                        {selectedConversation.ai_enabled && aiReplySuggestions.length > 0 && (
                                            <button onClick={() => { setMessageInput(aiReplySuggestions[0]); }} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-100 to-amber-50 dark:from-amber-900/30 dark:to-amber-800/20 border border-amber-200 dark:border-amber-600/30 text-amber-700 dark:text-amber-300 text-[9px] font-bold uppercase tracking-wider hover:shadow-md transition-all" title="Use AI suggestion"><BotIcon className="w-3 h-3" /> AI</button>
                                        )}
                                        <button onClick={() => setIsQuickReplyMenuOpen(!isQuickReplyMenuOpen)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-green-100 to-green-50 dark:from-green-900/30 dark:to-green-800/20 border border-green-200 dark:border-green-600/30 text-green-700 dark:text-green-300 text-[9px] font-bold uppercase tracking-wider hover:shadow-md transition-all"><MessageSquareIcon className="w-3 h-3" /> Quick Replies</button>
                                        {isQuickReplyMenuOpen && (
                                            <div className="absolute bottom-full left-0 mb-2 w-72 sm:w-80 bg-white dark:bg-[#1A1D23] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 z-[120] overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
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
                                                {selectedConversation.ai_enabled && aiReplySuggestions.length > 0 && (
                                                    <>
                                                        <div className="px-4 py-2 border-t border-gray-100 dark:border-white/5 bg-gradient-to-r from-amber-50 to-amber-100/50 dark:from-amber-900/20 dark:to-amber-800/10">
                                                            <span className="text-[9px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400">AI Suggestions</span>
                                                        </div>
                                                        <div className="max-h-[150px] overflow-y-auto custom-scrollbar p-2 space-y-1">
                                                            {aiReplySuggestions.map((suggestion, idx) => (
                                                                <button key={idx} onClick={() => { setMessageInput(suggestion); setIsQuickReplyMenuOpen(false); }} className="w-full text-left p-3 rounded-xl hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-all">
                                                                    <div className="text-[9px] text-amber-800 dark:text-amber-200 line-clamp-2">{suggestion}</div>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <button onClick={() => handleSendMessage()} disabled={!messageInput.trim()} className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white p-3 sm:p-3.5 rounded-xl sm:rounded-2xl transition-all shadow-xl shadow-indigo-500/30 active:scale-95 disabled:opacity-30 min-w-[48px] min-h-[48px] sm:min-w-0 sm:min-h-0 flex items-center justify-center hover:shadow-indigo-500/40 hover:scale-105"><SendIcon className="w-5 h-5" /></button>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center opacity-50 p-10 text-center"><div className="w-32 h-32 bg-gray-100 dark:bg-white/5 rounded-[48px] flex items-center justify-center mb-8 shadow-inner"><InboxIcon className="w-12 h-12 text-gray-300 dark:text-gray-700" /></div><h3 className="text-lg font-black uppercase tracking-tighter text-gray-900 dark:text-white">Inbox Zero</h3></div>
                )}
            </main>

            {selectedConversation && isCrmOpen && (
                <aside className={`${isCrmOpen ? 'fixed inset-0 z-[100] lg:relative lg:inset-auto lg:z-auto' : 'hidden'} lg:flex w-full lg:w-[280px] xl:w-[300px] flex-col border-l border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] shrink-0 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300`}>
                    <MobileDrawerHeader title="Contact Info" onClose={() => setIsCrmOpen(false)} />
                    <div className="p-4 xl:p-5 text-center flex flex-col items-center border-b border-gray-100 dark:border-white/5 bg-gradient-to-b from-white/50 to-transparent dark:from-white/[0.02] dark:to-transparent">
                        <div className="relative mb-3">
                            <img src={selectedConversation.contactAvatar} className="w-14 xl:w-16 h-14 xl:h-16 rounded-full object-cover shadow-xl ring-2 ring-indigo-500/10" alt="" />
                        </div>
                        {isEditingCrm ? (
                            <div className="w-full space-y-2 text-left">
                                <input value={editCrmName} onChange={e => setEditCrmName(e.target.value)} placeholder="Name" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500" />
                                <input value={editCrmEmail} onChange={e => setEditCrmEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-indigo-500" />
                                <input value={editCrmPhone} onChange={e => setEditCrmPhone(e.target.value)} placeholder="Phone" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-indigo-500" />
                                <input value={editCrmLocation} onChange={e => setEditCrmLocation(e.target.value)} placeholder="Location" className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-indigo-500" />
                                <div className="flex gap-2 pt-1">
                                    <button onClick={saveCrmEdits} className="flex-1 bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest py-2 rounded-lg shadow-lg">Save</button>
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
                                <h3 className="text-base xl:text-lg font-extrabold text-gray-900 dark:text-white leading-tight mb-1 uppercase tracking-tight truncate w-full px-2">{selectedConversation.contactName}</h3>
                                <div className="flex items-center gap-1.5 text-gray-500 text-[9px] xl:text-[10px] font-bold uppercase tracking-wider mb-3"><GlobeIcon className="w-3 h-3 opacity-60" /> <span className="truncate max-w-[200px]">{hydratedProfile?.location || selectedConversation.location || 'Unknown'}</span></div>
                                <div className="w-full space-y-2 bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-white/5 dark:to-white/[0.02] p-3 rounded-xl mb-3 text-left shadow-inner">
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
                                <button onClick={() => { setEditCrmName(selectedConversation.contactName); setEditCrmEmail(selectedConversation.email || ''); setEditCrmPhone(hydratedProfile?.phone || selectedConversation.phone || ''); setEditCrmLocation(hydratedProfile?.location || selectedConversation.location || ''); setIsEditingCrm(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-widest hover:shadow-md transition-all"><EditIcon className="w-3 h-3" /> Edit Info</button>
                                        </>
                                    );
                                })()}
                            </>
                        )}
                    </div>
                    <div className="flex bg-gray-50 dark:bg-white/5 p-1 rounded-t-xl border-b border-gray-100 dark:border-white/5 sticky top-0 z-10">
                        <button onClick={() => setActiveContactTab('history')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'history' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><MessageSquareIcon className="w-3 h-3" /> <span className="hidden xl:inline">History</span></button>
                        <button onClick={() => setActiveContactTab('bookings')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'bookings' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><CalendarIcon className="w-3 h-3" /> <span className="hidden xl:inline">Bookings</span></button>
                        <button onClick={() => setActiveContactTab('notes')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'notes' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><NoteIcon className="w-3 h-3" /> <span className="hidden xl:inline">Notes</span></button>
                        <button onClick={() => setActiveContactTab('timeline')} title="Message Timeline" className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'timeline' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>⏱ <span className="hidden xl:inline">Timeline</span></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-5 space-y-6">
                        {activeContactTab === 'history' && (
                            <div className="space-y-3 animate-in fade-in duration-300">
                                {contactHistory.map(hist => (
                                    <div key={hist.id} className={`p-3 bg-gray-50 dark:bg-white/5 rounded-xl border transition-all ${hist.id === selectedConversationId ? 'border-indigo-500 shadow-sm' : 'border-transparent'}`}>
                                        <div className="flex justify-between items-center mb-1"><span className="text-[10px] font-bold text-gray-500 uppercase">{new Date(hist.created_at).toLocaleDateString()}</span><span className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase ${hist.id === selectedConversationId ? 'bg-indigo-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}`}>{hist.status}</span></div>
                                        <p className="text-xs text-gray-700 dark:text-gray-300 truncate font-medium">{hist.last_message_preview}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                        {activeContactTab === 'bookings' && (
                            <div className="space-y-4 animate-in fade-in duration-300">
                                {recentBookings.map((booking, i) => (
                                    <div key={booking.id} className={`p-4 rounded-[20px] shadow-sm bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10`}>
                                        <p className={`text-xs font-black mb-1 uppercase tracking-tight text-gray-900 dark:text-white`}>{booking.title}</p>
                                        <div className={`flex justify-between text-[9px] font-black uppercase tracking-widest text-indigo-600`}><span>{booking.event_date}</span><span>{booking.event_time}</span></div>
                                    </div>
                                ))}
                                {recentBookings.length === 0 && <p className="text-center text-[10px] uppercase font-bold text-gray-400">No Bookings</p>}
                            </div>
                        )}
                        {activeContactTab === 'notes' && (
                            <div className="space-y-3 animate-in fade-in duration-300">
                                <div className="flex gap-2">
                                    <textarea value={crmNoteInput} onChange={e => setCrmNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs font-medium text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 resize-none min-h-[60px]" />
                                </div>
                                <button onClick={addCrmNote} disabled={!crmNoteInput.trim()} className="w-full bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest py-2 rounded-lg shadow-lg disabled:opacity-30 transition-all active:scale-95">Add Note</button>
                                {selectedConversation.notes && (
                                    <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-white/5">
                                        {selectedConversation.notes.split('\n').filter(Boolean).reverse().map((note, idx) => (
                                            <div key={idx} className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-500/20">
                                                <p className="text-xs text-yellow-800 dark:text-yellow-200 font-medium whitespace-pre-wrap">{note}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {!selectedConversation.notes && <p className="text-center text-[10px] uppercase font-bold text-gray-400 pt-4">No Notes Yet</p>}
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
                                            const dotColor = isNote ? 'bg-yellow-400' : isUser ? 'bg-indigo-500' : isSystem ? 'bg-gray-400' : 'bg-emerald-500';
                                            const roleLabel = isNote ? 'Note' : isUser ? 'User' : isSystem ? 'System' : 'Agent';
                                            const roleColor = isNote ? 'text-yellow-600 dark:text-yellow-400' : isUser ? 'text-indigo-600 dark:text-indigo-400' : isSystem ? 'text-gray-500 dark:text-gray-400' : 'text-emerald-600 dark:text-emerald-400';
                                            return (
                                                <div key={msg.id || idx} className="flex items-start gap-3 pl-2">
                                                    <div className={`w-5 h-5 rounded-full ${dotColor} flex items-center justify-center shrink-0 mt-0.5 z-10 ring-2 ring-white dark:ring-[#0F1115] shadow-sm ${isPending ? 'opacity-50' : ''}`}>
                                                        <span className="text-white text-[7px] font-black">{roleLabel[0]}</span>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className={`text-[9px] font-black uppercase tracking-widest ${roleColor}`}>{roleLabel}</span>
                                                            <span className="text-[8px] text-gray-400 font-bold">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                            {isPending && (
                                                                <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-0.5">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse inline-block" />
                                                                    Pending
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className={`text-[10px] font-medium leading-relaxed mt-0.5 line-clamp-2 ${isPending ? 'opacity-60' : ''} ${isNote ? 'text-yellow-800 dark:text-yellow-200 italic' : 'text-gray-700 dark:text-gray-300'}`}>{msg.text}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </aside>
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
                                    <button
                                        onClick={() => handleCrmPhoneAction('call')}
                                        disabled={!canCall}
                                        className={`w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors ${canCall ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-gray-200 dark:bg-white/10 text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        Call Now
                                    </button>
                                    <button
                                        onClick={() => handleCrmPhoneAction('copy')}
                                        disabled={!canCopy}
                                        className={`w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors ${canCopy ? 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-white/10' : 'bg-gray-200 dark:bg-white/10 text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        Copy Number
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={() => handleCrmEmailAction('compose')}
                                        disabled={!canEmailCompose}
                                        className={`w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors ${canEmailCompose ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-gray-200 dark:bg-white/10 text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        Send Email
                                    </button>
                                    <button
                                        onClick={() => handleCrmEmailAction('copy')}
                                        disabled={!canCopy}
                                        className={`w-full rounded-xl py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors ${canCopy ? 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-white/10' : 'bg-gray-200 dark:bg-white/10 text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
                                    >
                                        Copy Email
                                    </button>
                                </>
                            )}
                            <button onClick={() => setCrmActionSheet(null)} className="w-full rounded-xl text-gray-500 dark:text-gray-400 py-2 text-[10px] font-black uppercase tracking-widest hover:text-gray-900 dark:hover:text-white transition-colors">Cancel</button>
                        </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            )}

            {crmActionFeedback && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[1100] pointer-events-none">
                    <div className="px-4 py-2 rounded-xl bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest shadow-2xl dark:bg-white dark:text-gray-900 animate-in fade-in zoom-in-95 duration-200">
                        {crmActionFeedback}
                    </div>
                </div>
            )}

            {isManagingQuickReplies && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-2xl rounded-[48px] shadow-[0_40px_100px_rgba(99,102,241,0.3)] border-2 border-indigo-500/40 p-8 relative overflow-hidden">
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
                            <input type="text" value={newCannedTitle} onChange={e => setNewCannedTitle(e.target.value)} placeholder="Quick reply title (e.g., 'Welcome')" className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder-gray-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400" />
                            <textarea value={newCannedContent} onChange={e => setNewCannedContent(e.target.value)} placeholder="Quick reply message..." className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder-gray-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 resize-none min-h-[100px]" />
                            <div className="flex gap-3">
                                <button onClick={() => saveCannedResponse()} disabled={!newCannedTitle.trim() || !newCannedContent.trim()} className="flex-1 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-black py-3 rounded-xl transition-all shadow-xl shadow-indigo-500/30 active:scale-95 disabled:opacity-30 uppercase text-xs tracking-widest">Save</button>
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
