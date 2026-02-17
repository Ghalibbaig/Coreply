import React, { useState, useEffect } from 'react';
import { Workspace } from '../../types';
import { BotIcon } from '../icons/BotIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { CalendarIcon } from '../icons/CalendarIcon';
import { UsersIcon } from '../icons/UsersIcon';
import { ListCheckIcon } from '../icons/ListCheckIcon';
import { ZapIcon } from '../icons/ZapIcon';
import { ClipboardCheckIcon } from '../icons/ClipboardCheckIcon';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import { PanelLeftCloseIcon } from '../icons/PanelLeftCloseIcon';
import { PanelLeftOpenIcon } from '../icons/PanelLeftOpenIcon';
import { BarChartIcon } from '../icons/BarChartIcon';

import AgentsTab from './tabs/AgentsTab';
import InboxTab from './tabs/InboxTab';
import SettingsTab from './tabs/SettingsTab';
import CalendarTab from './tabs/CalendarTab';
import FormsTab from './tabs/FormsTab';
import TasksTab from './tabs/TasksTab';
import ContactsTab from './tabs/ContactsTab';
import AutomationsTab from './tabs/AutomationsTab';
import AnalyticsTab from './tabs/AnalyticsTab';

type TabName = 'agents' | 'inbox' | 'settings' | 'calendar' | 'forms' | 'tasks' | 'contacts' | 'automations' | 'analytics';
type SettingsViewType = 'team' | 'channels' | 'llm' | 'voice';

interface WorkspaceDetailScreenProps {
    workspace: Workspace;
    onOpenAgent: (agentId: string) => void;
    onNewAgent: () => void;
    onBack: () => void;
    onUpdateWorkspace: (updates: Partial<Workspace>) => void;
    onDeleteAgent: (agentId: string) => void;
    onRenameAgent: (agentId: string, newName: string) => void;
    onUpdateGlobalPlan: (planId: string) => void;
    showToast: (message: string) => void;
}

const WorkspaceDetailScreen: React.FC<WorkspaceDetailScreenProps> = ({ 
    workspace, onOpenAgent, onNewAgent, onBack, onDeleteAgent, onRenameAgent, showToast 
}) => {
    const [activeTab, setActiveTab] = useState<TabName>('agents');
    const [settingsView, setSettingsView] = useState<SettingsViewType>('team');
    const [preSelectedDate, setPreSelectedDate] = useState<Date | null>(null);
    const [preSelectedConversationId, setPreSelectedConversationId] = useState<string | null>(null);
    const [isCollapsed, setIsCollapsed] = useState(false);

    // Deep-linking support for URL parameters
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get('tab') as TabName;
        const viewParam = params.get('view') as SettingsViewType;
        
        if (tabParam && ['agents', 'inbox', 'settings', 'calendar', 'forms', 'tasks', 'contacts', 'automations', 'analytics'].includes(tabParam)) {
            setActiveTab(tabParam);
        }
        
        if (viewParam && ['team', 'channels', 'llm', 'voice'].includes(viewParam)) {
            setSettingsView(viewParam);
            // Auto-navigate to settings if view is specified
            setActiveTab('settings');
        }
    }, []);

    const navItems: { id: TabName; label: string; icon: React.FC<any> }[] = [
        { id: 'agents', label: 'Agents', icon: BotIcon },
        { id: 'inbox', label: 'Inbox', icon: InboxIcon },
        { id: 'contacts', label: 'CRM', icon: UsersIcon },
        { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
        { id: 'forms', label: 'Forms', icon: ClipboardCheckIcon },
        { id: 'tasks', label: 'Pipeline', icon: ListCheckIcon },
        { id: 'automations', label: 'Flows', icon: ZapIcon },
        { id: 'analytics', label: 'Analytics', icon: BarChartIcon },
        { id: 'settings', label: 'Team', icon: SettingsIcon },
    ];

    const handleNavigateToCalendar = (date: Date) => {
        setPreSelectedDate(date);
        setActiveTab('calendar');
    };

    const handleOpenConversationInInbox = (conversationId: string) => {
        setPreSelectedConversationId(conversationId);
        setActiveTab('inbox');
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'agents': return <AgentsTab workspace={workspace} onOpenAgent={onOpenAgent} onNewAgent={onNewAgent} onUpdateWorkspace={() => {}} onDeleteAgent={onDeleteAgent} onRenameAgent={onRenameAgent} />;
            case 'inbox': return <InboxTab workspace={workspace} onBookingClick={handleNavigateToCalendar} initialConversationId={preSelectedConversationId} onConversationIdReset={() => setPreSelectedConversationId(null)} />;
            case 'contacts': return <ContactsTab showToast={showToast} onOpenConversationInInbox={handleOpenConversationInInbox} />;
            case 'automations': return <AutomationsTab />;
            case 'calendar': return <CalendarTab initialDate={preSelectedDate || undefined} onDateReset={() => setPreSelectedDate(null)} />;
            case 'forms': return <FormsTab />;
            case 'tasks': return <TasksTab />;
            case 'analytics': return <AnalyticsTab workspaceId={workspace.id} />;
            case 'settings': return <SettingsTab showToast={showToast} workspaceId={workspace.id} initialView={settingsView} onViewChange={setSettingsView} />;
            default: return null;
        }
    }

    return (
        <div className="w-full h-full flex bg-white dark:bg-[#020617] animate-in fade-in duration-300">
            {/* Internal Workspace Sidebar */}
            <aside className={`${isCollapsed ? 'w-20' : 'w-64'} border-r border-gray-100 dark:border-white/5 flex flex-col shrink-0 bg-gray-50/50 dark:bg-transparent transition-all duration-300 ease-in-out`}>
                <div className={`p-6 border-b border-gray-100 dark:border-white/5 flex flex-col gap-6 ${isCollapsed ? 'items-center px-2' : ''}`}>
                    
                    <div className={`flex items-center ${isCollapsed ? 'flex-col gap-4' : 'justify-between'} w-full`}>
                        <button 
                            onClick={onBack} 
                            className={`flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 transition-all ${isCollapsed ? 'justify-center w-10 h-10 bg-white dark:bg-white/5 rounded-xl shadow-sm border border-gray-200 dark:border-white/10' : ''}`} 
                            title="Exit Studio"
                        >
                            <ArrowLeftIcon className="w-4 h-4" />
                            {!isCollapsed && <span>Exit Studio</span>}
                        </button>

                        <button 
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            className="flex items-center justify-center w-8 h-8 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg hover:bg-gray-50 dark:hover:bg-white/10 text-gray-400 hover:text-indigo-600 transition-all shadow-sm"
                            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                        >
                            {isCollapsed ? <PanelLeftOpenIcon className="w-4 h-4" /> : <PanelLeftCloseIcon className="w-4 h-4" />}
                        </button>
                    </div>

                    <div className={`flex items-center gap-3 ${isCollapsed ? 'flex-col' : ''}`}>
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden group cursor-default">
                             <div className="absolute inset-0 opacity-20" style={{ backgroundColor: workspace.color || '#6366f1' }}></div>
                             <span className="font-black text-lg" style={{ color: workspace.color || '#6366f1' }}>{workspace.name[0]}</span>
                        </div>
                        {!isCollapsed && (
                            <div className="min-w-0 animate-in fade-in slide-in-from-left-2 duration-300">
                                <h2 className="text-sm font-black text-gray-900 dark:text-white truncate uppercase tracking-tight">{workspace.name}</h2>
                                <p className="text-[9px] text-gray-500 font-black uppercase tracking-widest">{workspace.currentPlanId} PLAN</p>
                            </div>
                        )}
                    </div>
                </div>
                
                <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                    {navItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => {
                                setActiveTab(item.id);
                                if (item.id !== 'calendar') setPreSelectedDate(null);
                                if (item.id !== 'inbox') setPreSelectedConversationId(null);
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl transition-all group relative ${isCollapsed ? 'justify-center' : ''} ${activeTab === item.id ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-500/20' : 'text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-white hover:bg-white dark:hover:bg-white/5'}`}
                            title={isCollapsed ? item.label : ''}
                        >
                            <item.icon className={`w-4 h-4 shrink-0 transition-transform ${activeTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`} />
                            {!isCollapsed && <span className="text-[10px] font-black uppercase tracking-[2px] truncate">{item.label}</span>}
                            
                            {isCollapsed && activeTab === item.id && (
                                <div className="absolute right-0 top-1/2 -translate-x-1/2 w-1 h-1 bg-white rounded-full"></div>
                            )}
                        </button>
                    ))}
                </nav>
            </aside>

            {/* Content Area */}
            <main className="flex-1 overflow-y-auto custom-scrollbar">
                {renderContent()}
            </main>
        </div>
    );
};

export default WorkspaceDetailScreen;