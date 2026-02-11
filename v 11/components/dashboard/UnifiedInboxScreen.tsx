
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
import { GoogleGenAI } from '@google/genai';

const CHANNEL_ICONS: Record<AgentChannel, React.FC<any>> = {
    web: MonitorIcon,
    whatsapp: WhatsAppIcon,
    facebook: FacebookIcon,
    instagram: InstagramIcon,
    voice: VoiceIcon,
    tiktok: TikTokIcon,
    chat: MonitorIcon,
    email: InboxIcon,
    flows: SparklesIcon,
    integrations: SparklesIcon
};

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
         <div className={`flex items-end gap-3 my-4 ${isUser ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300 group`}>
            {!isUser && (
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black bg-indigo-600 text-white shadow-sm shrink-0 uppercase ring-2 ring-white dark:ring-[#0F1115]">
                    AI
                </div>
            )}
            
            <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[75%] relative`}>
                <div className={`px-5 py-3.5 text-sm leading-relaxed shadow-sm font-medium relative transition-all ${isUser ? 'bg-indigo-600 text-white rounded-[20px] rounded-tr-sm' : 'bg-white dark:bg-[#1A1D23] text-gray-900 dark:text-gray-100 border border-gray-100 dark:border-white/5 rounded-[20px] rounded-tl-sm'}`}>
                    <p className="whitespace-pre-wrap">{message.text}</p>
                    
                    <button 
                        onClick={() => onDeleteRequest(message.id)} 
                        className={`opacity-0 group-hover:opacity-100 absolute -top-2 ${isUser ? '-left-2' : '-right-2'} bg-white dark:bg-gray-800 p-1.5 rounded-full shadow-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all border border-gray-100 dark:border-white/10 z-10 scale-90 hover:scale-100`}
                        title="Delete Message"
                    >
                        <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                </div>
                <div className={`text-[10px] font-bold text-gray-400 mt-1 px-1 uppercase tracking-wider opacity-60 flex items-center gap-1 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                    {new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </div>
            </div>

            {isUser && contactAvatar && (
                <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-gray-100 dark:border-white/10 shadow-sm">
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
    
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    
    const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
    const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [contactHistory, setContactHistory] = useState<any[]>([]);
    const [activeContactTab, setActiveContactTab] = useState<'history' | 'bookings' | 'notes'>('history');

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

    const [listWidth, setListWidth] = useState(380);
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const chatScrollRef = useRef<HTMLDivElement>(null);
    const quickReplyRef = useRef<HTMLDivElement>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [priorityFilter, setPriorityFilter] = useState('All');
    const [channelFilter, setChannelFilter] = useState('All');

    const activeWorkspace = workspaces.length > 0 ? workspaces[0] : null;

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) setIsStatusMenuOpen(false);
            if (quickReplyRef.current && !quickReplyRef.current.contains(e.target as Node)) setIsQuickReplyMenuOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const fetchAgents = useCallback(async () => {
        if (workspaces.length === 0) return;
        const { data } = await supabase.from('agents').select('*').in('workspace_id', workspaces.map(w => w.id));
        if (data) setAgents(data);
    }, [workspaces]);

    const fetchCannedResponses = useCallback(async () => {
        const { data } = await supabase.from('canned_responses').select('*');
        if (data) setCannedResponses(data);
    }, []);

    useEffect(() => {
        fetchAgents();
        fetchCannedResponses();
    }, [fetchAgents, fetchCannedResponses]);

    const fetchConversations = useCallback(async () => {
        try {
            const workspaceIds = workspaces.map(w => w.id);
            if (workspaceIds.length === 0) { setConversations([]); setIsLoading(false); return; }

            const { data, error } = await supabase
                .from('inbox_conversations')
                .select('*')
                .in('workspace_id', workspaceIds)
                .order('updated_at', { ascending: false }); 
            
            if (error) throw error;

            setConversations((data || []).map((c: any) => ({
                id: c.id, 
                contactName: c.contact_name || 'Visitor', 
                contactAvatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.contact_name}`,
                lastMessagePreview: c.last_message_preview || 'New conversation', 
                lastMessageTimestamp: new Date(c.updated_at || c.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}), 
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
            })));
            setIsLoading(false);
        } catch (err) { console.error(err); setIsLoading(false); }
    }, [workspaces]);

    useEffect(() => {
        fetchConversations();
        const channel = supabase.channel('inbox-realtime-monitor')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, () => fetchConversations())
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages' }, () => fetchConversations())
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [workspaces, fetchConversations]);

    useEffect(() => {
        if (initialConversationId && conversations.length > 0) {
            setSelectedConversationId(initialConversationId);
            if (onConversationIdReset) onConversationIdReset();
        }
    }, [initialConversationId, conversations, onConversationIdReset]);


    const selectedConversation = conversations.find(c => c.id === selectedConversationId);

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
        const fetchMessages = async () => {
            const { data: msgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', selectedConversationId).order('created_at', { ascending: true });
            if (msgs) {
                setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, messages: msgs.map((m: any) => ({ id: m.id, role: m.role, text: m.content, type: m.type, timestamp: m.created_at })) } : c));
                setTimeout(() => { if(chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight; }, 100);
            }
        };
        fetchMessages();
        const messageSub = supabase.channel(`message-watch-${selectedConversationId}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages', filter: `conversation_id=eq.${selectedConversationId}` }, 
                async (payload) => {
                    const newMsg = payload.new;
                    setConversations(prev => prev.map(c => {
                        if (c.id === selectedConversationId) {
                            if(c.messages.some(m => m.id === newMsg.id)) return c;
                            return { ...c, messages: [...c.messages, { id: newMsg.id, role: newMsg.role, text: newMsg.content, type: newMsg.type, timestamp: newMsg.created_at }] };
                        }
                        return c;
                    }));
                    setTimeout(() => { if(chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight; }, 100);
                }
            ).subscribe();
        return () => { supabase.removeChannel(messageSub); };
    }, [selectedConversationId]);

    const handleSendMessage = async (textOverride?: string) => {
        const textToUse = textOverride || messageInput;
        if (!textToUse.trim() || !selectedConversationId) return;
        const content = textToUse;
        const type = inputMode === 'note' ? 'note' : 'text';
        if (!textOverride) setMessageInput(''); 
        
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
            const convo = conversations.find(c => c.id === selectedConversationId);
            const updatedNotes = (convo?.notes || '') + (convo?.notes ? '\n' : '') + content;
            await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversationId);
            setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, notes: updatedNotes } : c));
        } else {
            await supabase.from('inbox_conversations').update({ last_message_preview: content, unread: false }).eq('id', selectedConversationId);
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
        await supabase.from('inbox_conversations').update({ ai_enabled: enabled }).eq('id', selectedConversationId);
    };

    const updateTicketStatus = async (newStatus: TicketStatus) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, status: newStatus } : c));
        await supabase.from('inbox_conversations').update({ status: newStatus }).eq('id', selectedConversationId);
        setIsStatusMenuOpen(false);
    };

    const filteredConversations = useMemo(() => {
        const list = conversations.filter(c => {
            const matchesSearch = c.contactName.toLowerCase().includes(searchQuery.toLowerCase()) || c.lastMessagePreview.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
            const matchesPriority = priorityFilter === 'All' || c.priority === priorityFilter;
            const matchesChannel = channelFilter === 'All' || c.channel.toLowerCase() === channelFilter.toLowerCase();
            const matchesAgent = agentFilter === 'All' || c.agentId === agents.find(a => a.name === agentFilter)?.id;
            return matchesSearch && matchesStatus && matchesPriority && matchesChannel && matchesAgent;
        });

        const seenIdentities = new Set();
        const uniqueList = [];
        for (const convo of list) {
            const identityKey = convo.email?.toLowerCase() || convo.id;
            if (!seenIdentities.has(identityKey)) {
                seenIdentities.add(identityKey);
                uniqueList.push(convo);
            }
        }
        return uniqueList;
    }, [conversations, searchQuery, statusFilter, priorityFilter, channelFilter, agentFilter, agents]);

    return (
        <div className="flex h-full bg-white dark:bg-luxury-950 text-gray-900 dark:text-gray-200 overflow-hidden relative">
            <aside style={{ width: selectedConversation ? `${listWidth}px` : '100%' }} className={`${selectedConversation ? 'hidden md:flex' : 'flex'} flex-col border-r border-gray-200 dark:border-white/5 bg-gray-50/50 dark:bg-luxury-900/50 shrink-0 transition-[width] duration-75`}>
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
                    ) : <h2 className="text-xl font-black uppercase tracking-tight">{title}</h2>}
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
                    {filteredConversations.map(convo => {
                        const ChannelIcon = CHANNEL_ICONS[convo.channel] || MonitorIcon;
                        return (
                        <div key={convo.id} onClick={() => setSelectedConversationId(convo.id)} className={`p-5 border-b border-gray-100 dark:border-white/5 cursor-pointer transition-all relative group hover:bg-white dark:hover:bg-white/[0.02] ${selectedConversationId === convo.id ? 'bg-white dark:bg-white/[0.04] shadow-sm' : ''}`}>
                            <div className="flex items-start gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center font-black text-indigo-600 dark:text-indigo-300 uppercase shrink-0">{convo.contactName[0]}</div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex justify-between items-start mb-1">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <h4 className={`text-[13px] font-black truncate uppercase tracking-tight ${convo.unread ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>{convo.contactName}</h4>
                                            <ChannelIcon className="w-3 h-3 text-gray-400 shrink-0" />
                                        </div>
                                        <span className="text-[9px] font-bold text-gray-400 whitespace-nowrap ml-2 opacity-60 uppercase">{convo.lastMessageTimestamp}</span>
                                    </div>
                                    <p className="text-[11px] text-gray-400 truncate font-bold opacity-80 leading-tight mb-2 pr-4">{convo.lastMessagePreview}</p>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md border ${convo.priority === 'High' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-gray-100 text-gray-500 border-transparent'} dark:bg-white/5`}>{convo.priority}</span>
                                        <span className="text-[8px] font-black uppercase text-indigo-600 opacity-80 tracking-widest">{convo.status}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )})}
                </div>
            </aside>

            <main className={`${!selectedConversation ? 'hidden md:flex' : 'flex'} flex-1 flex-col bg-white dark:bg-luxury-950 relative min-w-0`}>
                {selectedConversation ? (
                    <>
                        <header className="h-16 px-6 border-b border-gray-200 dark:border-white/5 flex items-center justify-between shrink-0 bg-white/80 dark:bg-luxury-950/80 backdrop-blur-md z-10">
                            <div className="flex items-center gap-4">
                                <button onClick={() => setSelectedConversationId(null)} className="md:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"><ArrowLeftIcon className="w-5 h-5" /></button>
                                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-xs uppercase shadow-lg shrink-0 overflow-hidden">{selectedConversation.contactName[0]}</div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <h3 className="font-black text-gray-900 dark:text-white text-sm uppercase tracking-tight truncate">{selectedConversation.contactName}</h3>
                                        <button onClick={() => setConversationToDelete(selectedConversation.id)} className="cursor-pointer text-gray-400 hover:text-red-500 transition-colors p-1"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="relative" ref={statusMenuRef}>
                                            <button onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)} className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest transition-all hover:bg-indigo-100">{selectedConversation.status} <ChevronDownIcon className="w-2.5 h-2.5" /></button>
                                            {isStatusMenuOpen && (
                                                <div className="absolute top-full left-0 mt-2 w-36 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[110] py-1 overflow-hidden animate-in fade-in zoom-in-95 origin-top-left">
                                                    {(['New', 'Open', 'Pending', 'Resolved', 'Closed'] as TicketStatus[]).map(s => (
                                                        <button key={s} onClick={() => updateTicketStatus(s)} className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${selectedConversation.status === s ? 'text-indigo-600' : 'text-gray-500'}`}>{s}</button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <button onClick={() => toggleAiForChat(!selectedConversation.ai_enabled)} className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest transition-all ${selectedConversation.ai_enabled ? 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-400 dark:bg-white/5'}`}>AI {selectedConversation.ai_enabled ? 'Active' : 'Paused'}</button>
                                    </div>
                                </div>
                            </div>
                            <button onClick={() => setIsCrmOpen(!isCrmOpen)} className={`p-2 transition-all ${isCrmOpen ? 'text-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl' : 'text-gray-400 hover:text-indigo-600'}`}><PanelLeftCloseIcon className={`w-5 h-5 transition-transform ${isCrmOpen ? '' : 'rotate-180'}`} /></button>
                        </header>
                        <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-8 space-y-2 bg-gray-50 dark:bg-luxury-950/50 custom-scrollbar scroll-smooth">
                            {selectedConversation.messages?.map(msg => <InboxChatMessage key={msg.id} message={msg} onDeleteRequest={setMessageToDelete} contactAvatar={selectedConversation.contactAvatar} />)}
                        </div>
                        <div className="p-6 border-t border-gray-200 dark:border-white/5 shrink-0 bg-white dark:bg-luxury-950 relative">
                            <div className="bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 rounded-[32px] p-2 shadow-sm">
                                <div className="flex justify-between items-center mb-2 px-3 pt-2">
                                    <div className="flex gap-2">
                                        <button onClick={() => setInputMode('reply')} className={`text-[9px] font-black uppercase px-4 py-1.5 rounded-full transition-all ${inputMode === 'reply' ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}>Message</button>
                                        <button onClick={() => setInputMode('note')} className={`flex items-center gap-2 text-[9px] font-black uppercase px-4 py-1.5 rounded-full transition-all ${inputMode === 'note' ? 'bg-yellow-500 text-white shadow-lg' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}><NoteIcon className="w-3.5 h-3.5" /> Note</button>
                                    </div>
                                </div>
                                <textarea value={messageInput} onChange={e => setMessageInput(e.target.value)} onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }} placeholder={inputMode === 'note' ? "Internal team note..." : "Type your reply..."} className="w-full bg-transparent border-none text-sm font-bold p-4 min-h-[80px] resize-none outline-none dark:text-white px-6" />
                                <div className="flex justify-end p-2"><button onClick={() => handleSendMessage()} disabled={!messageInput.trim()} className="bg-indigo-600 text-white p-3.5 rounded-2xl transition-all shadow-xl shadow-indigo-500/20 active:scale-95 disabled:opacity-30"><SendIcon className="w-5 h-5" /></button></div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center opacity-50 p-10 text-center"><div className="w-32 h-32 bg-gray-100 dark:bg-white/5 rounded-[48px] flex items-center justify-center mb-8 shadow-inner"><InboxIcon className="w-12 h-12 text-gray-300 dark:text-gray-700" /></div><h3 className="text-lg font-black uppercase tracking-tighter text-gray-900 dark:text-white">Inbox Zero</h3></div>
                )}
            </main>

            {selectedConversation && isCrmOpen && (
                <aside className="w-[300px] flex flex-col border-l border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] shrink-0 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300">
                    <div className="p-5 text-center flex flex-col items-center border-b border-gray-100 dark:border-white/5">
                        <div className="relative mb-3"><div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 font-black text-xl flex items-center justify-center text-indigo-600 uppercase shadow-xl">{selectedConversation.contactName[0]}</div></div>
                        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white leading-tight mb-1 uppercase tracking-tight truncate w-full px-2">{selectedConversation.contactName}</h3>
                        <div className="flex items-center gap-1.5 text-gray-500 text-[10px] font-bold uppercase tracking-wider mb-3"><GlobeIcon className="w-3 h-3 opacity-60" /> {hydratedProfile?.location || selectedConversation.location || 'Unknown'}</div>
                        <div className="w-full space-y-2 bg-gray-50 dark:bg-white/5 p-3 rounded-xl mb-4 text-left">
                            <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300"><InboxIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/><span className="truncate">{selectedConversation.email}</span></div>
                            <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300"><PhoneIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/><span className="truncate">{hydratedProfile?.phone || selectedConversation.phone}</span></div>
                        </div>
                    </div>
                    <div className="flex bg-gray-50 dark:bg-white/5 p-1 rounded-t-xl border-b border-gray-100 dark:border-white/5 sticky top-0 z-10">
                        <button onClick={() => setActiveContactTab('history')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'history' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><MessageSquareIcon className="w-3 h-3" /> History</button>
                        <button onClick={() => setActiveContactTab('bookings')} className={`flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeContactTab === 'bookings' ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}><CalendarIcon className="w-3 h-3" /> Bookings</button>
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
        </div>
    );
};

export default UnifiedInboxScreen;
