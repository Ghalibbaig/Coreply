
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { InboxConversation, InboxMessage, AgentChannel, Workspace, TicketStatus, TicketPriority, CannedResponse } from '../../types';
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

// --- Redesigned Chat Message Component ---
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

// --- Filter Menu Component ---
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
                            className={`w-full text-left px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors ${value === opt ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'}`}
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
}

const UnifiedInboxScreen: React.FC<UnifiedInboxScreenProps> = ({ 
    workspaces = [], 
    onBookingClick, 
    title = "Unified Inbox",
    showWorkspaceIdentity = false
}) => {
    const [conversations, setConversations] = useState<InboxConversation[]>([]);
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
    const [messageInput, setMessageInput] = useState('');
    const [inputMode, setInputMode] = useState<'reply' | 'note'>('reply');
    const [isCrmOpen, setIsCrmOpen] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [activeBooking, setActiveBooking] = useState<any>(null);
    const [crmTab, setCrmTab] = useState<'details' | 'timeline'>('details');
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    const [isAssigneeMenuOpen, setIsAssigneeMenuOpen] = useState(false);
    
    // Deletion States
    const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
    const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    // Selection State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    
    const [listWidth, setListWidth] = useState(380);
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const assigneeMenuRef = useRef<HTMLDivElement>(null);

    const [savedReplies, setSavedReplies] = useState<CannedResponse[]>([]);
    const [showRepliesPicker, setShowRepliesPicker] = useState(false);
    const [isEditingReply, setIsEditingReply] = useState<string | null>(null);
    const [replyEditTitle, setReplyEditTitle] = useState('');
    const [replyEditContent, setReplyEditContent] = useState('');

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [priorityFilter, setPriorityFilter] = useState('All');
    const [channelFilter, setChannelFilter] = useState('All');

    const activeWorkspace = workspaces.length > 0 ? workspaces[0] : null;

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) setIsStatusMenuOpen(false);
            if (assigneeMenuRef.current && !assigneeMenuRef.current.contains(e.target as Node)) setIsAssigneeMenuOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const fetchReplies = async () => {
        if (!activeWorkspace) return;
        const { data } = await supabase.from('canned_responses').select('*').eq('workspace_id', activeWorkspace.id);
        if (data) setSavedReplies(data);
    };

    const fetchConversations = useCallback(async () => {
        try {
            const workspaceIds = workspaces.map(w => w.id);
            if (workspaceIds.length === 0) { setConversations([]); setIsLoading(false); return; }

            const { data, error } = await supabase
                .from('inbox_conversations')
                .select('*')
                .in('workspace_id', workspaceIds)
                .order('created_at', { ascending: false });
            
            if (error) throw error;

            setConversations((data || []).map((c: any) => ({
                id: c.id, 
                contactName: c.contact_name || 'Preview Guest', 
                contactAvatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.contact_name}`,
                lastMessagePreview: c.last_message_preview || 'New conversation', 
                lastMessageTimestamp: new Date(c.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}), 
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
                messages: []
            })));
            setIsLoading(false);
        } catch (err) { console.error(err); setIsLoading(false); }
    }, [workspaces]);

    useEffect(() => {
        fetchConversations();
        fetchReplies();
        const sub = supabase.channel('inbox-realtime').on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, () => fetchConversations()).subscribe();
        return () => { supabase.removeChannel(sub); };
    }, [workspaces, fetchConversations]);

    // NEW: Listen for Booking changes in real-time
    useEffect(() => {
        if (!selectedConversationId) return;
        
        const fetchMessagesAndBooking = async () => {
            const { data: msgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', selectedConversationId).order('created_at', { ascending: true });
            if (msgs) setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, messages: msgs.map((m: any) => ({ id: m.id, role: m.role, text: m.content, type: m.type, timestamp: m.created_at })) } : c));
            
            const { data: booking } = await supabase.from('calendar_events').select('*').eq('conversation_id', selectedConversationId).order('created_at', { ascending: false }).limit(1).maybeSingle();
            setActiveBooking(booking);
        };
        fetchMessagesAndBooking();

        // REAL-TIME LISTENER FOR CALENDAR
        const sub = supabase.channel(`booking-watch-${selectedConversationId}`)
            .on(
                'postgres_changes', 
                { event: '*', schema: 'public', table: 'calendar_events', filter: `conversation_id=eq.${selectedConversationId}` }, 
                async (payload) => {
                    // Refresh booking info on any change (Insert/Update/Delete)
                    const { data: booking } = await supabase.from('calendar_events').select('*').eq('conversation_id', selectedConversationId).order('created_at', { ascending: false }).limit(1).maybeSingle();
                    setActiveBooking(booking);
                }
            )
            .subscribe();

        return () => { supabase.removeChannel(sub); };
    }, [selectedConversationId]);

    const handleSendMessage = async () => {
        if (!messageInput.trim() || !selectedConversationId) return;
        const content = messageInput;
        const type = inputMode === 'note' ? 'note' : 'text';
        setMessageInput(''); 
        await supabase.from('inbox_messages').insert({ conversation_id: selectedConversationId, role: 'agent', content, type });
        if (type === 'note') {
            const convo = conversations.find(c => c.id === selectedConversationId);
            const updatedNotes = (convo?.notes || '') + (convo?.notes ? '\n' : '') + content;
            await supabase.from('inbox_conversations').update({ notes: updatedNotes }).eq('id', selectedConversationId);
            setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, notes: updatedNotes } : c));
        } else {
            await supabase.from('inbox_conversations').update({ last_message_preview: content, unread: false }).eq('id', selectedConversationId);
        }
        const { data: msgs } = await supabase.from('inbox_messages').select('*').eq('conversation_id', selectedConversationId).order('created_at', { ascending: true });
        if (msgs) setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, messages: msgs.map((m: any) => ({ id: m.id, role: m.role, text: m.content, type: m.type, timestamp: m.created_at })) } : c));
    };

    // Bulk Delete Logic
    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        if (!window.confirm(`Are you sure you want to delete ${selectedIds.size} conversations? This cannot be undone.`)) return;
        
        setIsDeleting(true);
        try {
            const ids = Array.from(selectedIds);
            
            // Parallel deletes for speed
            await Promise.all([
                supabase.from('inbox_messages').delete().in('conversation_id', ids),
                supabase.from('calendar_events').delete().in('conversation_id', ids)
            ]);
            
            const { error } = await supabase.from('inbox_conversations').delete().in('id', ids);
            if (error) throw error;

            setConversations(prev => prev.filter(c => !selectedIds.has(c.id)));
            if (selectedConversationId && selectedIds.has(selectedConversationId)) {
                setSelectedConversationId(null);
            }
            setSelectedIds(new Set());
        } catch (err) {
            console.error("Bulk delete failed", err);
            alert("Failed to delete some conversations.");
        } finally {
            setIsDeleting(false);
        }
    };

    const toggleSelection = (id: string) => {
        setSelectedIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const filteredConversations = useMemo(() => {
        return conversations.filter(c => {
            const matchesSearch = c.contactName.toLowerCase().includes(searchQuery.toLowerCase()) || c.lastMessagePreview.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
            const matchesPriority = priorityFilter === 'All' || c.priority === priorityFilter;
            const matchesChannel = channelFilter === 'All' || c.channel.toLowerCase() === channelFilter.toLowerCase();
            return matchesSearch && matchesStatus && matchesPriority && matchesChannel;
        });
    }, [conversations, searchQuery, statusFilter, priorityFilter, channelFilter]);

    const handleSelectAll = () => {
        if (selectedIds.size === filteredConversations.length && filteredConversations.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredConversations.map(c => c.id)));
        }
    };

    // Deep Purge Logic
    const confirmPurgeConversation = async () => {
        if (!conversationToDelete) return;
        const id = conversationToDelete;
        setIsDeleting(true);
        
        try {
            await supabase.from('inbox_messages').delete().eq('conversation_id', id);
            await supabase.from('calendar_events').delete().eq('conversation_id', id);
            const { error } = await supabase.from('inbox_conversations').delete().eq('id', id);
            
            if (error) throw error;

            setConversations(prev => prev.filter(c => c.id !== id));
            if (selectedConversationId === id) setSelectedConversationId(null);
            
        } catch (err: any) {
            console.error("Purge failed:", err);
            alert("System error during purge. Please try again.");
            fetchConversations();
        } finally {
            setIsDeleting(false);
            setConversationToDelete(null);
        }
    };

    const handleConfirmDeleteMessage = async () => {
        if (!messageToDelete || !selectedConversationId) return;
        const idToDelete = messageToDelete;
        setMessageToDelete(null);
        setIsDeleting(true);
        try {
            await supabase.from('inbox_messages').delete().eq('id', idToDelete);
            setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, messages: c.messages.filter(m => m.id !== idToDelete) } : c));
        } catch (error) { console.error(error); }
        finally { setIsDeleting(false); }
    };

    const updateTicketPriority = async (newPriority: TicketPriority) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, priority: newPriority } : c));
        await supabase.from('inbox_conversations').update({ priority: newPriority }).eq('id', selectedConversationId);
    };

    const updateTicketStatus = async (newStatus: TicketStatus) => {
        if (!selectedConversationId) return;
        setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, status: newStatus } : c));
        await supabase.from('inbox_conversations').update({ status: newStatus }).eq('id', selectedConversationId);
        setIsStatusMenuOpen(false);
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    };

    const formatTime = (timeStr: string) => {
        if (!timeStr) return '';
        const [hours, minutes] = timeStr.split(':');
        if (hours && minutes) {
            const h = parseInt(hours);
            const ampm = h >= 12 ? 'PM' : 'AM';
            const h12 = h % 12 || 12;
            return `${h12}:${minutes} ${ampm}`;
        }
        return timeStr;
    }

    const selectedConversation = conversations.find(c => c.id === selectedConversationId);

    return (
        <div className="flex h-full bg-white dark:bg-luxury-950 text-gray-900 dark:text-gray-200 overflow-hidden relative">
            {/* List Sidebar */}
            <aside 
                style={{ width: selectedConversation ? `${listWidth}px` : '100%' }}
                className={`${selectedConversation ? 'hidden md:flex' : 'flex'} flex-col border-r border-gray-200 dark:border-white/5 bg-gray-50/50 dark:bg-luxury-900/50 shrink-0 transition-[width] duration-75`}
            >
                {selectedIds.size > 0 ? (
                    <div className="p-6 border-b border-gray-200 dark:border-white/5 flex flex-col gap-4 animate-in fade-in duration-200 bg-indigo-50/50 dark:bg-indigo-900/10 h-[178px] justify-center">
                        <div className="flex items-center justify-between bg-indigo-600 text-white p-4 rounded-2xl shadow-lg shadow-indigo-500/30">
                            <div className="flex items-center gap-3">
                                <div className="p-1 bg-white/20 rounded-lg">
                                    <input 
                                        type="checkbox" 
                                        checked={selectedIds.size === filteredConversations.length && filteredConversations.length > 0}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 rounded text-indigo-600 bg-white border-transparent focus:ring-0 cursor-pointer accent-white block"
                                    />
                                </div>
                                <span className="text-sm font-black uppercase tracking-widest">{selectedIds.size} Selected</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <button onClick={handleBulkDelete} className="p-2 hover:bg-white/20 rounded-xl transition-colors group" title="Delete Selected">
                                    <TrashIcon className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
                                </button>
                                <button onClick={() => setSelectedIds(new Set())} className="p-2 hover:bg-white/20 rounded-xl transition-colors group" title="Cancel">
                                    <CloseIcon className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
                                </button>
                            </div>
                        </div>
                        <p className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Bulk Actions Mode</p>
                    </div>
                ) : (
                    <div className="p-6 border-b border-gray-200 dark:border-white/5 space-y-6">
                        {showWorkspaceIdentity && activeWorkspace ? (
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden">
                                    <div className="absolute inset-0 opacity-20" style={{ backgroundColor: activeWorkspace.color || '#6366f1' }}></div>
                                    <span className="font-black text-lg" style={{ color: activeWorkspace.color || '#6366f1' }}>{activeWorkspace.name[0]}</span>
                                </div>
                                <div className="min-w-0">
                                    <h2 className="text-sm font-black text-gray-900 dark:text-white truncate uppercase tracking-tight">{activeWorkspace.name}</h2>
                                    <p className="text-[9px] text-indigo-500 font-black uppercase tracking-widest">Lead Stream</p>
                                </div>
                            </div>
                        ) : (
                            <h2 className="text-xl font-black uppercase tracking-tight">{title}</h2>
                        )}

                        <div className="relative group">
                            <SearchIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
                            <input type="text" placeholder="Search leads..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-2xl pl-11 pr-4 py-3 text-xs font-bold outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all dark:text-white" />
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <FilterMenu label="Status" icon={TagIcon} options={['New', 'Open', 'Pending', 'Resolved', 'Closed']} value={statusFilter} onChange={setStatusFilter} />
                            <FilterMenu label="Priority" icon={FilterIcon} options={['High', 'Medium', 'Low']} value={priorityFilter} onChange={setPriorityFilter} />
                            <FilterMenu label="Channel" icon={InboxIcon} options={['Web', 'WhatsApp', 'Facebook', 'Instagram']} value={channelFilter} onChange={setChannelFilter} useKebabIcon={true} />
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {filteredConversations.map(convo => {
                        const ChannelIcon = CHANNEL_ICONS[convo.channel] || MonitorIcon;
                        const isSelected = selectedIds.has(convo.id);
                        return (
                        <div key={convo.id} onClick={() => setSelectedConversationId(convo.id)} className={`p-5 border-b border-gray-100 dark:border-white/5 cursor-pointer transition-all relative group hover:bg-white dark:hover:bg-white/[0.02] ${selectedConversationId === convo.id ? 'bg-white dark:bg-white/[0.04] shadow-sm' : ''}`}>
                            {selectedConversationId === convo.id && <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-600"></div>}
                            
                            <div className="flex items-start gap-3">
                                {/* Selection Checkbox - Slide in effect */}
                                <div className={`flex items-center justify-center pt-2 transition-all duration-300 overflow-hidden ${isSelected || selectedIds.size > 0 ? 'w-6 opacity-100 mr-2' : 'w-0 opacity-0 group-hover:w-6 group-hover:opacity-100 group-hover:mr-2'}`}>
                                    <input 
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={(e) => { e.stopPropagation(); toggleSelection(convo.id); }}
                                        className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                    />
                                </div>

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

            {/* Main Chat Area */}
            <main className={`${!selectedConversation ? 'hidden md:flex' : 'flex'} flex-1 flex-col bg-white dark:bg-luxury-950 relative min-w-0`}>
                {selectedConversation ? (
                    <>
                        <header className="h-16 px-6 border-b border-gray-200 dark:border-white/5 flex items-center justify-between shrink-0 bg-white/80 dark:bg-luxury-950/80 backdrop-blur-md z-10">
                            <div className="flex items-center gap-4">
                                <button onClick={() => setSelectedConversationId(null)} className="md:hidden text-gray-500"><ArrowLeftIcon className="w-5 h-5" /></button>
                                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-xs uppercase shadow-lg shrink-0 overflow-hidden">{selectedConversation.contactName[0]}</div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <h3 className="font-black text-gray-900 dark:text-white text-sm uppercase tracking-tight truncate">{selectedConversation.contactName}</h3>
                                        <div onClick={() => setConversationToDelete(selectedConversation.id)} className="cursor-pointer hover:text-red-500 transition-colors"><TrashIcon className="w-3.5 h-3.5" /></div>
                                    </div>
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
                                </div>
                            </div>
                            <button onClick={() => setIsCrmOpen(!isCrmOpen)} className={`p-2 transition-all ${isCrmOpen ? 'text-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl' : 'text-gray-400 hover:text-indigo-600'}`}>
                                <PanelLeftCloseIcon className={`w-5 h-5 transition-transform ${isCrmOpen ? '' : 'rotate-180'}`} />
                            </button>
                        </header>
                        <div className="flex-1 overflow-y-auto p-8 space-y-2 bg-gray-50 dark:bg-luxury-950/50 custom-scrollbar">
                            {selectedConversation.messages?.map(msg => (
                                <InboxChatMessage key={msg.id} message={msg} onDeleteRequest={setMessageToDelete} contactAvatar={selectedConversation.contactAvatar} />
                            ))}
                        </div>
                        <div className="p-6 border-t border-gray-200 dark:border-white/5 shrink-0 bg-white dark:bg-luxury-950 relative">
                            <div className="bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 rounded-[32px] p-2 shadow-sm">
                                <div className="flex gap-2 mb-2 px-3 pt-2 items-center">
                                    <button onClick={() => setInputMode('reply')} className={`text-[9px] font-black uppercase px-4 py-1.5 rounded-full transition-all ${inputMode === 'reply' ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}>Message</button>
                                    <button onClick={() => setInputMode('note')} className={`flex items-center gap-2 text-[9px] font-black uppercase px-4 py-1.5 rounded-full transition-all ${inputMode === 'note' ? 'bg-yellow-500 text-white shadow-lg' : 'text-gray-500 hover:bg-white dark:hover:bg-white/5'}`}><NoteIcon className="w-3.5 h-3.5" /> Internal Note</button>
                                </div>
                                <textarea value={messageInput} onChange={e => setMessageInput(e.target.value)} placeholder={inputMode === 'note' ? "Internal team note..." : "Type your reply..."} className="w-full bg-transparent border-none text-sm font-bold p-4 min-h-[80px] resize-none outline-none dark:text-white px-6" />
                                <div className="flex justify-end p-2">
                                    <button onClick={handleSendMessage} disabled={!messageInput.trim()} className="bg-indigo-600 text-white p-3.5 rounded-2xl transition-all shadow-xl shadow-indigo-500/20"><SendIcon className="w-5 h-5" /></button>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center opacity-50 p-10 text-center">
                        <div className="w-32 h-32 bg-gray-100 dark:bg-white/5 rounded-[48px] flex items-center justify-center mb-8 shadow-inner"><InboxIcon className="w-12 h-12 text-gray-300 dark:text-gray-700" /></div>
                        <h3 className="text-lg font-black uppercase tracking-tighter text-gray-900 dark:text-white">Inbox Zero</h3>
                    </div>
                )}
            </main>

            {/* CRM Sidebar */}
            {selectedConversation && isCrmOpen && (
                <aside className="w-[280px] flex flex-col border-l border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] shrink-0 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300">
                    <div className="p-5 text-center flex flex-col items-center border-b border-gray-100 dark:border-white/5">
                        <div className="relative mb-3">
                            <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 font-black text-xl flex items-center justify-center text-indigo-600 uppercase shadow-xl">{selectedConversation.contactName[0]}</div>
                            <div className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 border-2 border-white dark:border-[#0F1115] rounded-full shadow-lg"></div>
                        </div>
                        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white leading-tight mb-1 uppercase tracking-tight truncate w-full px-2">{selectedConversation.contactName}</h3>
                        <div className="flex items-center gap-1.5 text-gray-500 text-[10px] font-bold uppercase tracking-wider mb-3"><GlobeIcon className="w-3 h-3 opacity-60" /> {selectedConversation.location || 'Unknown'}</div>
                        <div className="w-full space-y-2 bg-gray-50 dark:bg-white/5 p-3 rounded-xl mb-4 text-left">
                            <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300"><InboxIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/><span className="truncate">{selectedConversation.email || 'No email'}</span></div>
                            <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300"><PhoneIcon className="w-3.5 h-3.5 text-gray-400 shrink-0"/><span className="truncate">{selectedConversation.phone || 'No phone'}</span></div>
                        </div>
                    </div>
                    <div className="p-5 space-y-6">
                        {activeBooking ? (
                            <div onClick={() => onBookingClick && onBookingClick(new Date(activeBooking.event_date))} className="p-5 bg-indigo-600 rounded-[28px] shadow-xl relative overflow-hidden group cursor-pointer active:scale-95 transition-all">
                                <div className="flex items-center gap-2 mb-3 relative z-10"><CalendarIcon className="w-3.5 h-3.5 text-indigo-200" /><h4 className="text-[9px] font-black text-white uppercase tracking-widest">Appointment</h4></div>
                                <p className="text-white text-sm font-black mb-1 relative z-10 truncate">{activeBooking.title}</p>
                                <div className="flex justify-between text-[9px] font-black text-indigo-100 uppercase tracking-widest relative z-10"><span>{formatDate(activeBooking.event_date)}</span><span>{formatTime(activeBooking.event_time)}</span></div>
                            </div>
                        ) : (
                            <div className="text-center py-10 bg-gray-50 dark:bg-white/[0.01] rounded-[28px] border-2 border-dashed border-gray-100 dark:border-white/5 opacity-40"><CalendarIcon className="w-8 h-8 mx-auto text-gray-300 mb-3" /><p className="text-[9px] font-black uppercase tracking-widest">No bookings</p></div>
                        )}
                        <div className="space-y-3">
                            <h4 className="text-[9px] font-black text-gray-400 uppercase tracking-widest px-1">Internal Notes</h4>
                            <div className="bg-yellow-50/50 dark:bg-yellow-900/10 border border-yellow-100 dark:border-yellow-900/20 rounded-xl p-3 min-h-[80px]">
                                <p className="text-[10px] text-yellow-800 dark:text-yellow-200/80 font-bold leading-relaxed whitespace-pre-wrap">{selectedConversation.notes || "No notes yet."}</p>
                            </div>
                        </div>
                    </div>
                </aside>
            )}

            {/* FULL PURGE CONFIRMATION MODAL */}
            {conversationToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-md rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-2 border-red-500/40 p-10 relative overflow-hidden text-center animate-in zoom-in-95 duration-300">
                        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-red-600/10 to-transparent pointer-events-none"></div>
                        
                        <div className="relative z-10">
                            <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-8 text-red-500 border-2 border-red-500/20 animate-pulse">
                                <AlertTriangleIcon className="w-12 h-12" />
                            </div>
                            
                            <h3 className="text-3xl font-black text-gray-900 dark:text-white mb-4 uppercase tracking-tighter">Purge Chat?</h3>
                            
                            <div className="space-y-4 mb-10 text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest text-[10px]">
                                <div className="p-5 bg-red-600/5 dark:bg-red-500/5 rounded-3xl border border-red-500/10 text-red-600 dark:text-red-400 font-bold leading-relaxed">
                                    You are about to permanently delete this conversation AND all related calendar bookings.
                                </div>
                                <div className="flex flex-col gap-3 px-2">
                                    <p className="flex items-center justify-start gap-3">
                                        <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                                        <span className="text-red-600 dark:text-red-400">All Messages will be erased</span>
                                    </p>
                                    <p className="flex items-center justify-start gap-3">
                                        <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                                        <span className="text-red-600 dark:text-red-400">Linked Bookings will be removed</span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button 
                                    onClick={confirmPurgeConversation}
                                    disabled={isDeleting}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-5 rounded-[24px] transition-all shadow-2xl shadow-red-500/40 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
                                >
                                    {isDeleting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <TrashIcon className="w-4 h-4" />}
                                    {isDeleting ? 'PURGING DATA...' : 'CONFIRM PURGE'}
                                </button>
                                
                                <button 
                                    onClick={() => setConversationToDelete(null)}
                                    disabled={isDeleting}
                                    className="w-full text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-4 rounded-[24px] transition-all text-[10px] uppercase tracking-widest disabled:opacity-50"
                                >
                                    Cancel & Retain
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Single Message Delete Modal */}
            {messageToDelete && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-[#1A1D23] w-full max-w-sm rounded-[24px] shadow-2xl border border-gray-200 dark:border-white/10 p-6 text-center">
                        <div className="w-12 h-12 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center mb-4 text-red-500 mx-auto">
                            <AlertTriangleIcon className="w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2 tracking-tight">Delete Message?</h3>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-6 leading-relaxed">Remove this single record from the conversation trail.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setMessageToDelete(null)} className="flex-1 py-3 text-xs font-bold uppercase tracking-wider rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300">Cancel</button>
                            <button onClick={handleConfirmDeleteMessage} className="flex-1 py-3 text-xs font-bold uppercase tracking-wider rounded-xl bg-red-500 text-white shadow-lg shadow-red-500/30">Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UnifiedInboxScreen;
