
import React, { useState, useMemo, useEffect } from 'react';
import { Agent, AgentChannel, AgentTemplate, TemplateIcon, Workspace } from '../../types';
import { PlusIcon } from '../icons/PlusIcon';
import { EditIcon } from '../icons/EditIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { InstagramIcon } from '../icons/InstagramIcon';
import { VoiceIcon } from '../icons/VoiceIcon';
import { FacebookIcon } from '../icons/FacebookIcon';
import { MonitorIcon } from '../icons/MonitorIcon';
import { FlowIcon } from '../icons/FlowIcon';
import { SyncIcon } from '../icons/SyncIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { BotIcon } from '../icons/BotIcon';
import { AgentCardSkeleton } from './skeletons/CardSkeleton';
import { MOCK_AGENT_TEMPLATES } from '../../data/mock';
import { MessageSquareIcon } from '../icons/MessageSquareIcon';
import { FileIcon } from '../icons/FileIcon';
import { TikTokIcon } from '../icons/TikTokIcon';
import { InboxIcon } from '../icons/InboxIcon';


const TEMPLATE_ICONS: Record<TemplateIcon, React.FC<any>> = {
    support: MessageSquareIcon,
    sales: BotIcon,
    internal: FileIcon
};

export const CHANNEL_ICONS: Record<AgentChannel, React.FC<any>> = {
    web: MonitorIcon,
    whatsapp: WhatsAppIcon,
    instagram: InstagramIcon,
    voice: VoiceIcon,
    facebook: FacebookIcon,
    flows: FlowIcon,
    integrations: SyncIcon,
    tiktok: TikTokIcon,
    email: InboxIcon,
    chat: MessageSquareIcon,
};

const getStatusColor = (status: 'Live' | 'Draft' | 'Training') => {
    switch (status) {
        case 'Live': return 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 ring-green-200 dark:ring-green-800';
        case 'Draft': return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 ring-gray-200 dark:ring-gray-600';
        case 'Training': return 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 ring-yellow-200 dark:ring-yellow-800';
    }
}

const AgentCard: React.FC<{ agent: Agent & { workspaceName: string }, onOpen: () => void }> = ({ agent, onOpen }) => (
    <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 flex flex-col hover:border-indigo-500 dark:hover:border-indigo-500 transition-colors group">
        <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
                 <img src={agent.config.avatarUrl} alt={agent.name} className="w-10 h-10 rounded-full object-cover" />
                 <div>
                    <h4 className="font-bold text-gray-900 dark:text-white">{agent.name}</h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{agent.workspaceName}</p>
                 </div>
            </div>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ring-1 ring-inset ${getStatusColor(agent.status)}`}>{agent.status}</span>
        </div>
        <div className="flex-grow"></div>
        <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100 dark:border-gray-700/50">
            <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Channels:</span>
                <div className="flex -space-x-2">
                    {agent.channels.map(channel => {
                        const Icon = CHANNEL_ICONS[channel];
                        return Icon ? <div key={channel} className="w-6 h-6 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-gray-800/50" title={channel}><Icon className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300" /></div> : null
                    })}
                </div>
            </div>
            <button onClick={onOpen} className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity">
                <EditIcon className="w-4 h-4" /> Edit
            </button>
        </div>
    </div>
);

const CreateAgentCard: React.FC<{ onClick: () => void }> = ({ onClick }) => (
    <button 
        onClick={onClick}
        className="group text-left p-6 bg-transparent rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-indigo-500 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition-all duration-300 flex flex-col h-full"
    >
        <div className="flex-1">
            <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 rounded-lg flex items-center justify-center mb-4 transition-colors group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/60 group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                <PlusIcon className="w-7 h-7" />
            </div>
            <h3 className="font-bold text-gray-800 dark:text-white mb-1">Create New Agent</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">Start from a blank canvas and build a custom agent.</p>
        </div>
    </button>
);

const TemplateCard: React.FC<{ template: AgentTemplate, onClick: () => void }> = ({ template, onClick }) => {
    const Icon = TEMPLATE_ICONS[template.icon];
    return (
        <button 
            onClick={onClick}
            className="group text-left p-6 bg-white dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-500 dark:hover:border-indigo-500 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col h-full"
        >
            <div className="flex-1">
                <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg flex items-center justify-center mb-4 transition-colors group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/50 group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                    <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-gray-800 dark:text-white mb-1">{template.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{template.description}</p>
            </div>
            <div className="mt-4 text-sm font-semibold text-indigo-600 dark:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                Use Template &rarr;
            </div>
        </button>
    )
};

interface AllAgentsScreenProps {
    workspaces: Workspace[];
    onOpenAgent: (agentId: string, workspaceId: string) => void;
    showToast: (message: string) => void;
    onNewAgent: (template?: AgentTemplate) => void;
}

const AllAgentsScreen: React.FC<AllAgentsScreenProps> = ({ workspaces, onOpenAgent, showToast, onNewAgent }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'All' | 'Live' | 'Draft' | 'Training'>('All');
    
    const allAgents = useMemo(() => 
        workspaces.flatMap(ws => 
            ws.agents.map(agent => ({ ...agent, workspaceId: ws.id, workspaceName: ws.name }))
    ), [workspaces]);

    useEffect(() => {
        const timer = setTimeout(() => setIsLoading(false), 700);
        return () => clearTimeout(timer);
    }, []);

    const filteredAgents = useMemo(() => {
        return allAgents
            .filter(agent => agent.name.toLowerCase().includes(search.toLowerCase()))
            .filter(agent => statusFilter === 'All' || agent.status === statusFilter);
    }, [allAgents, search, statusFilter]);
    
    const renderAgentsList = () => {
        if (isLoading) {
            return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {Array.from({ length: 4 }).map((_, i) => <AgentCardSkeleton key={i} />)}
                </div>
            );
        }

        if (filteredAgents.length > 0) {
            return (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-300">
                    {filteredAgents.map(agent => (
                        <AgentCard key={agent.id} agent={agent} onOpen={() => onOpenAgent(agent.id, agent.workspaceId)} />
                    ))}
                 </div>
            )
        }

        return (
             <div className="text-center py-20 bg-white dark:bg-gray-800/30 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 animate-in fade-in duration-300">
                <BotIcon className="mx-auto w-12 h-12 text-gray-300 dark:text-gray-600" />
                <h3 className="mt-4 text-lg font-semibold text-gray-800 dark:text-gray-200">No agents found for this filter</h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Try adjusting your search or filter criteria.</p>
            </div>
        )
    };

    return (
        <div className="w-full h-full flex flex-col">
             <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 h-16 flex justify-between items-center flex-shrink-0 z-10 sticky top-0">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">Agent Builder</h1>
             </header>
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-12">
                <section>
                    <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-200 mb-1">Start a New Agent</h2>
                    <p className="text-gray-500 dark:text-gray-400 mb-6">Create a new agent from scratch or use one of our pre-built templates.</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        <CreateAgentCard onClick={() => onNewAgent()} />
                        {MOCK_AGENT_TEMPLATES.map(template => (
                             <TemplateCard key={template.id} template={template} onClick={() => onNewAgent(template)} />
                        ))}
                    </div>
                </section>
                <section>
                     <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
                        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Your Agents ({allAgents.length})</h2>
                        <div className="flex w-full md:w-auto items-center gap-2">
                             <div className="relative flex-grow md:flex-grow-0">
                                <SearchIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input type="text" placeholder="Search your agents..." value={search} onChange={e => setSearch(e.target.value)} className="w-full bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg pl-9 pr-4 py-1.5 text-sm focus:ring-indigo-500 focus:border-indigo-500" />
                            </div>
                            <div className="flex gap-1 p-1 bg-gray-200/50 dark:bg-gray-900/50 rounded-lg w-fit shrink-0">
                                {(['All', 'Live', 'Draft', 'Training'] as const).map(status => (
                                    <button key={status} onClick={() => setStatusFilter(status)} className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${statusFilter === status ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:bg-white/50 dark:hover:bg-gray-800/50'}`}>
                                        {status}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    {renderAgentsList()}
                </section>
            </main>
        </div>
    )
}

export default AllAgentsScreen;
