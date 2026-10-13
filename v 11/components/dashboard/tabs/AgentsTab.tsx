
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Workspace, Agent, AgentChannel } from '../../../types';
import { PlusIcon } from '../../icons/PlusIcon';
import { EditIcon } from '../../icons/EditIcon';
import { WhatsAppIcon } from '../../icons/WhatsAppIcon';
import { InstagramIcon } from '../../icons/InstagramIcon';
import { VoiceIcon } from '../../icons/VoiceIcon';
import { FacebookIcon } from '../../icons/FacebookIcon';
import { MonitorIcon } from '../../icons/MonitorIcon';
import { FlowIcon } from '../../icons/FlowIcon';
import { SyncIcon } from '../../icons/SyncIcon';
import { BotIcon } from '../../icons/BotIcon';
import { AgentCardSkeleton } from '../skeletons/CardSkeleton';
import { TikTokIcon } from '../../icons/TikTokIcon';
import { InboxIcon } from '../../icons/InboxIcon';
import { MessageSquareIcon } from '../../icons/MessageSquareIcon';
import { MenuVerticalIcon } from '../../icons/MenuVerticalIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { CloseIcon } from '../../icons/CloseIcon';
import { SearchIcon } from '../../icons/SearchIcon';
import { TelegramIcon } from '../../icons/TelegramIcon';
import { CHANNEL_ICONS } from '../../../utils/constants';


const getStatusColor = (status: 'Live' | 'Draft' | 'Training') => {
    switch (status) {
        case 'Live': return 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 ring-green-200 dark:ring-green-800';
        case 'Draft': return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 ring-gray-200 dark:ring-gray-600';
        case 'Training': return 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 ring-yellow-200 dark:ring-yellow-800';
    }
}

const AgentCard: React.FC<{ agent: Agent, onOpen: () => void, onEdit: () => void, onDelete: () => void }> = ({ agent, onOpen, onEdit, onDelete }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="bg-white dark:bg-[#0F1115] rounded-[28px] border border-gray-100 dark:border-white/5 p-5 flex flex-col hover:border-primary-500/40 hover:-translate-y-1 transition-all group relative">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                     <img src={agent.config.avatarUrl} alt={agent.name} className="w-11 h-11 rounded-full object-cover border border-gray-100 dark:border-white/10" />
                     <div>
                        <h4 className="font-black text-gray-900 dark:text-white uppercase text-[13px] tracking-tight">{agent.name}</h4>
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{agent.category}</p>
                     </div>
                </div>
                <div className="flex items-center gap-2">
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ring-1 ring-inset ${getStatusColor(agent.status)}`}>{agent.status}</span>
                    
                    <div className="relative" ref={menuRef}>
                        <button 
                            onClick={(e) => { e.stopPropagation(); setIsMenuOpen(!isMenuOpen); }} 
                            className="p-1 text-gray-400 hover:text-gray-900 dark:hover:text-white rounded-lg transition-colors"
                            aria-label={`Actions for ${agent.name}`}
                            aria-expanded={isMenuOpen}
                        >
                            <MenuVerticalIcon className="w-4 h-4" />
                        </button>
                        {isMenuOpen && (
                            <div className="absolute top-full right-0 mt-1 w-48 bg-white dark:bg-[#1A1D23] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 z-[100] py-1 overflow-hidden fade-in zoom-in-95 duration-100 origin-top-right">
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onOpen(); setIsMenuOpen(false); }} 
                                    className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"
                                >
                                    <BotIcon className="w-4 h-4 text-primary-500" /> Open Builder
                                </button>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onEdit(); setIsMenuOpen(false); }} 
                                    className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"
                                >
                                    <EditIcon className="w-4 h-4 text-primary-500" /> Rename Agent
                                </button>
                                <div className="h-px bg-gray-100 dark:bg-white/5 my-1 mx-2"></div>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onDelete(); setIsMenuOpen(false); }} 
                                    className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2"
                                >
                                    <TrashIcon className="w-4 h-4" /> Delete Agent
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <div className="flex-grow"></div>
            <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-50 dark:border-white/5">
                <div className="flex items-center gap-2">
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Channels</span>
                    <div className="flex -space-x-1.5">
                        {agent.channels.map(channel => {
                            const Icon = CHANNEL_ICONS[channel];
                            return Icon ? <div key={channel} className="w-5 h-5 bg-gray-100 dark:bg-white/5 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-[#0F1115]" title={channel}><Icon className="w-3 h-3 text-gray-500 dark:text-gray-400" /></div> : null
                        })}
                    </div>
                </div>
                <button onClick={onOpen} className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-primary-600 dark:text-primary-400 hover:gap-2 transition-all">
                    Open Builder &rarr;
                </button>
            </div>
        </div>
    );
};

interface AgentsTabProps {
    workspace: Workspace;
    onOpenAgent: (agentId: string) => void;
    onNewAgent: () => void;
    onUpdateWorkspace: (updates: Partial<Workspace>) => void;
    onDeleteAgent: (agentId: string) => void;
    onRenameAgent: (agentId: string, newName: string) => void;
}

const AgentsTab: React.FC<AgentsTabProps> = ({ workspace, onOpenAgent, onNewAgent, onDeleteAgent, onRenameAgent }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'All' | 'Live' | 'Draft' | 'Training'>('All');
    
    const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
    const [editAgentName, setEditAgentName] = useState('');
    
    useEffect(() => {
        const timer = setTimeout(() => setIsLoading(false), 700);
        return () => clearTimeout(timer);
    }, []);

    const handleDeleteClick = (agentId: string) => {
        // Confirmation is handled in the parent handler in Dashboard.tsx
        onDeleteAgent(agentId);
    };

    const handleEditAgent = (agent: Agent) => {
        setEditingAgent(agent);
        setEditAgentName(agent.name);
    };

    const handleSaveAgentChanges = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingAgent || !editAgentName.trim()) return;
        onRenameAgent(editingAgent.id, editAgentName);
        setEditingAgent(null);
    };

    const filteredAgents = useMemo(() => {
        return workspace.agents
            .filter(agent => agent.name.toLowerCase().includes(search.toLowerCase()))
            .filter(agent => statusFilter === 'All' || agent.status === statusFilter);
    }, [workspace.agents, search, statusFilter]);

    const statusSummary = [
        { label: 'Total', value: workspace.agents.length, tone: 'text-gray-900 dark:text-white' },
        { label: 'Live', value: workspace.agents.filter(agent => agent.status === 'Live').length, tone: 'text-emerald-600 dark:text-emerald-300' },
        { label: 'Training', value: workspace.agents.filter(agent => agent.status === 'Training').length, tone: 'text-amber-600 dark:text-amber-300' },
        { label: 'Draft', value: workspace.agents.filter(agent => agent.status === 'Draft').length, tone: 'text-gray-500 dark:text-gray-300' },
    ];
    
    const renderContent = () => {
        if (isLoading) {
            return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {Array.from({ length: 4 }).map((_, i) => <AgentCardSkeleton key={i} />)}
                </div>
            );
        }

        if (filteredAgents.length > 0) {
            return (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-500">
                    {filteredAgents.map(agent => (
                        <AgentCard 
                            key={agent.id} 
                            agent={agent} 
                            onOpen={() => onOpenAgent(agent.id)} 
                            onEdit={() => handleEditAgent(agent)}
                            onDelete={() => handleDeleteClick(agent.id)}
                        />
                    ))}
                 </div>
            )
        }

        return (
             <div className="text-center py-16 bg-white dark:bg-[#0F1115] rounded-[28px] border-2 border-dashed border-gray-100 dark:border-white/5 animate-in fade-in duration-500">
                <BotIcon className="mx-auto w-12 h-12 text-gray-200 dark:text-gray-700 mb-4" />
             <h3 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white">{workspace.agents.length === 0 ? 'Create your first agent' : 'No matching agents'}</h3>
             <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-gray-500 dark:text-gray-400">
                {workspace.agents.length === 0 ? 'Start with an agent, then configure its channels and behavior in Builder.' : 'Try a different search or status filter.'}
             </p>
             <div className="mt-8">
                <button onClick={onNewAgent} className={`${workspace.agents.length === 0 ? '' : 'hidden'} flex items-center justify-center gap-3 bg-primary-600 text-white font-black uppercase tracking-[0.2em] text-[10px] px-8 py-3.5 rounded-2xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/20 mx-auto active:scale-95`}>
                        <PlusIcon className="w-4 h-4" />
                        <span>Create Agent</span>
                    </button>
                </div>
            </div>
        )
    };

    return (
        <div className="p-6 md:p-10">
             <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 mb-10">
                <div>
                    <h2 className="text-3xl font-black text-gray-900 dark:text-white uppercase tracking-tighter mb-1">Agents</h2>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[3px] opacity-60">Manage your fleet of AI assistants</p>
                </div>
                 <div className="flex w-full lg:w-auto items-center gap-3">
                    <div className="relative flex-grow lg:flex-grow-0 group">
                        <SearchIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-primary-500 transition-colors" />
                        <input type="text" placeholder="Search agents..." value={search} onChange={e => setSearch(e.target.value)} className="w-full lg:w-64 bg-gray-50 dark:bg-[#0F1115] border-none rounded-2xl pl-11 pr-4 py-3 text-xs font-semibold focus:ring-4 focus:ring-primary-500/10 dark:text-white outline-none ring-0" />
                    </div>
                    <button onClick={onNewAgent} className="flex items-center gap-3 bg-primary-600 text-white font-black text-[10px] uppercase tracking-widest px-6 py-3.5 rounded-2xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/20 shrink-0 active:scale-95">
                        <PlusIcon className="w-4 h-4" />
                        <span className="hidden sm:inline">New Agent</span>
                    </button>
                 </div>
            </div>
            <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {statusSummary.map((item) => (
                    <div key={item.label} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 dark:border-white/5 dark:bg-white/[0.03]">
                        <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">{item.label}</p>
                        <p className={`mt-1 text-lg font-black ${item.tone}`}>{item.value}</p>
                    </div>
                ))}
            </div>
            <div className="mb-8">
                <div className="flex gap-2 p-1 bg-gray-100 dark:bg-white/5 rounded-2xl w-fit border border-gray-200 dark:border-white/5">
                    {(['All', 'Live', 'Draft', 'Training'] as const).map(status => (
                        <button key={status} onClick={() => setStatusFilter(status)} className={`px-5 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${statusFilter === status ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-xl' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                            {status}
                        </button>
                    ))}
                </div>
            </div>
             {renderContent()}

             {/* Rename Agent Modal */}
             {editingAgent && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0F1115] rounded-[40px] shadow-2xl w-full max-w-md border border-gray-100 dark:border-white/10 p-10 m-4 relative overflow-hidden">
                        <button onClick={() => setEditingAgent(null)} aria-label="Close rename dialog" className="absolute top-6 right-6 p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors">
                            <CloseIcon className="w-5 h-5 text-gray-400" />
                        </button>
                        <div className="text-center mb-8">
                            <div className="w-16 h-16 bg-primary-50 dark:bg-primary-900/30 rounded-3xl flex items-center justify-center mx-auto mb-6">
                                <EditIcon className="w-7 h-7 text-primary-600 dark:text-primary-400" />
                            </div>
                            <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Rename Agent</h2>
                        </div>
                        <form onSubmit={handleSaveAgentChanges} className="space-y-6">
                            <div>
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block px-1">Agent Name</label>
                                <input
                                    type="text"
                                    value={editAgentName}
                                    onChange={(e) => setEditAgentName(e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-5 text-sm font-bold text-gray-900 dark:text-white focus:ring-4 focus:ring-primary-500/10 outline-none ring-0"
                                    placeholder="e.g., Sales Assistant"
                                    autoFocus
                                />
                            </div>
                            <button type="submit" disabled={!editAgentName.trim()} className="w-full bg-primary-600 text-white font-black py-5 rounded-2xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/30 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50">
                                Save Changes
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AgentsTab;
