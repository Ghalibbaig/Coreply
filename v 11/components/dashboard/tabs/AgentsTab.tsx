
import React, { useState, useMemo, useEffect } from 'react';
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
import { SearchIcon } from '../../icons/SearchIcon';
import { TelegramIcon } from '../../icons/TelegramIcon';
import { CHANNEL_ICONS } from '../../../utils/constants';
import Button from '../../atoms/Button';
import Input from '../../atoms/Input';
import Modal from '../../atoms/Modal';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '../../atoms/DropdownMenu';
import { PageShell } from '../../layouts';


const getStatusColor = (status: 'Live' | 'Draft' | 'Training') => {
    switch (status) {
        case 'Live': return 'bg-state-success/10 text-state-success ring-state-success/30';
        case 'Draft': return 'bg-bg-muted text-fg-muted ring-border-default';
        case 'Training': return 'bg-state-warning/10 text-state-warning ring-state-warning/30';
    }
}

const AgentCard: React.FC<{ agent: Agent, onOpen: () => void, onEdit: () => void, onDelete: () => void }> = ({ agent, onOpen, onEdit, onDelete }) => {
    return (
        <article className="group relative flex flex-col rounded-xl border border-border-default bg-surface p-4 transition-colors hover:border-border-strong">
            <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                     <img src={agent.config.avatarUrl || '/icons/icon-192.svg'} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = '/icons/icon-192.svg'; }} alt="" className="h-10 w-10 rounded-full border border-border-default object-cover" />
                     <div>
                        <h3 className="truncate text-sm font-semibold text-fg-primary">{agent.name}</h3>
                        <p className="mt-0.5 text-xs text-fg-muted">{agent.category}</p>
                     </div>
                </div>
                <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${getStatusColor(agent.status)}`}>{agent.status}</span>
                    
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                            aria-label={`Actions for ${agent.name}`}
                          >
                            <MenuVerticalIcon className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onSelect={onOpen}>
                                <BotIcon className="h-4 w-4 text-primary-600" /> Open Builder
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onEdit}>
                                <EditIcon className="h-4 w-4 text-primary-600" /> Rename Agent
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={onDelete} className="text-state-error focus:bg-state-error/10 focus:text-state-error">
                                <TrashIcon className="h-4 w-4" /> Delete Agent
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border-default pt-4">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-fg-muted">Channels</span>
                    <div className="flex -space-x-1.5">
                        {agent.channels.map(channel => {
                            const Icon = CHANNEL_ICONS[channel];
                            return Icon ? <div key={channel} className="flex h-6 w-6 items-center justify-center rounded-full bg-bg-muted ring-2 ring-surface" title={channel}><Icon className="h-3.5 w-3.5 text-fg-secondary" /></div> : null
                        })}
                    </div>
                </div>
                <Button variant="ghost" size="sm" onClick={onOpen} className="text-primary-700 dark:text-primary-300">
                    Open Builder
                </Button>
            </div>
        </article>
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
        { label: 'Total', value: workspace.agents.length, tone: 'text-fg-primary' },
        { label: 'Live', value: workspace.agents.filter(agent => agent.status === 'Live').length, tone: 'text-state-success' },
        { label: 'Training', value: workspace.agents.filter(agent => agent.status === 'Training').length, tone: 'text-state-warning' },
        { label: 'Draft', value: workspace.agents.filter(agent => agent.status === 'Draft').length, tone: 'text-fg-secondary' },
    ];
    
    const renderContent = () => {
        if (isLoading) {
            return (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 4 }).map((_, i) => <AgentCardSkeleton key={i} />)}
                </div>
            );
        }

        if (filteredAgents.length > 0) {
            return (
                 <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 animate-in fade-in duration-300">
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
             <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center animate-in fade-in duration-300">
                <BotIcon className="mx-auto mb-4 h-10 w-10 text-fg-muted" />
             <h3 className="text-base font-semibold text-fg-primary">{workspace.agents.length === 0 ? 'Create your first agent' : 'No matching agents'}</h3>
             <p className="mx-auto mt-2 max-w-sm text-sm leading-5 text-fg-secondary">
                {workspace.agents.length === 0 ? 'Start with an agent, then configure its channels and behavior in Builder.' : 'Try a different search or status filter.'}
             </p>
             <div className="mt-8">
                {workspace.agents.length === 0 && (
                    <Button onClick={onNewAgent} leftIcon={<PlusIcon className="h-4 w-4" />}>
                        Create agent
                    </Button>
                )}
                </div>
            </div>
        )
    };

    return (
        <PageShell
            title="Agents"
            subtitle="Manage your agents, review their status, and continue configuration in Agent Builder."
            className="min-h-full"
            viewportClassName="overflow-visible"
            bodyClassName="space-y-6"
            actions={
                <Button onClick={onNewAgent} leftIcon={<PlusIcon className="h-4 w-4" />}>
                    New agent
                </Button>
            }
        >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {statusSummary.map((item) => (
                    <div key={item.label} className="rounded-xl border border-border-default bg-surface px-4 py-3">
                        <p className="text-xs font-medium text-fg-muted">{item.label}</p>
                        <p className={`mt-1 text-xl font-semibold ${item.tone}`}>{item.value}</p>
                    </div>
                ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex w-fit flex-wrap gap-1 rounded-lg border border-border-default bg-surface-raised p-1">
                    {(['All', 'Live', 'Draft', 'Training'] as const).map(status => (
                        <Button
                            key={status}
                            type="button"
                            variant={statusFilter === status ? 'secondary' : 'ghost'}
                            size="sm"
                            aria-pressed={statusFilter === status}
                            onClick={() => setStatusFilter(status)}
                            className="capitalize"
                        >{status}</Button>
                    ))}
                </div>
                <Input
                    type="search"
                    placeholder="Search agents"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    leftIcon={<SearchIcon className="h-4 w-4" />}
                    className="sm:max-w-xs"
                />
            </div>
             {renderContent()}

             <Modal
                isOpen={!!editingAgent}
                onClose={() => setEditingAgent(null)}
                title="Rename agent"
                subtitle="Update the display name for this agent."
                size="sm"
            >
                <form onSubmit={handleSaveAgentChanges} className="space-y-5">
                    <Input
                        label="Agent name"
                        type="text"
                        value={editAgentName}
                        onChange={(e) => setEditAgentName(e.target.value)}
                        placeholder="e.g., Sales assistant"
                        autoFocus
                    />
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setEditingAgent(null)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={!editAgentName.trim()}>
                            Save changes
                        </Button>
                    </div>
                </form>
            </Modal>
        </PageShell>
    )
}

export default AgentsTab;
