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
import { BarChartIcon } from '../icons/BarChartIcon';
import { PhoneIcon } from '../icons/PhoneIcon';

import AgentsTab from './tabs/AgentsTab';
import InboxTab from './tabs/InboxTab';
import SettingsTab from './tabs/SettingsTab';
import CalendarTab from './tabs/CalendarTab';
import FormsTab from './tabs/FormsTab';
import TasksTab from './tabs/TasksTab';
import ContactsTab from './tabs/ContactsTab';
import AutomationsTab from './tabs/AutomationsTab';
import AnalyticsTab from './tabs/AnalyticsTab';
import BrandingTab from './tabs/BrandingTab';
import CallsTab from './tabs/CallsTab';

type TabName = 'agents' | 'inbox' | 'calls' | 'settings' | 'calendar' | 'forms' | 'tasks' | 'contacts' | 'automations' | 'analytics' | 'branding';
type SettingsViewType = 'team' | 'channels' | 'llm';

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
    onInboxTabChange?: (active: boolean) => void;
}

const WorkspaceDetailScreen: React.FC<WorkspaceDetailScreenProps> = ({ 
    workspace, onOpenAgent, onNewAgent, onBack, onUpdateWorkspace, onDeleteAgent, onRenameAgent, showToast, onInboxTabChange 
}) => {
    const [activeTab, setActiveTab] = useState<TabName | null>(null);

    useEffect(() => {
        onInboxTabChange?.(activeTab === 'inbox');
    }, [activeTab, onInboxTabChange]);
    const [settingsView, setSettingsView] = useState<SettingsViewType>('team');
    const [preSelectedDate, setPreSelectedDate] = useState<Date | null>(null);
    const [preSelectedConversationId, setPreSelectedConversationId] = useState<string | null>(null);

    // Deep-linking support for URL parameters — read once then clear so they
    // don't re-trigger on the next workspace open.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get('tab') as TabName;
        const viewParam = params.get('view');

        let didNavigate = false;

        if (tabParam && ['agents', 'inbox', 'calls', 'settings', 'calendar', 'forms', 'tasks', 'contacts', 'automations', 'analytics', 'branding'].includes(tabParam)) {
            setActiveTab(tabParam);
            didNavigate = true;
        }

        if (viewParam === 'voice') {
            setActiveTab('calls');
            didNavigate = true;
        }

        if (viewParam && ['team', 'channels', 'llm'].includes(viewParam)) {
            setSettingsView(viewParam as SettingsViewType);
            setActiveTab('settings');
            didNavigate = true;
        }

        // Clear deep-link params from the URL so they don't trigger again
        // on the next workspace open (avoids "always lands on Team" bug).
        if (didNavigate) {
            const clean = window.location.pathname;
            window.history.replaceState({}, '', clean);
        }
    }, []);

    const navItems: { id: TabName; label: string; icon: React.FC<any> }[] = [
        { id: 'agents', label: 'Agents', icon: BotIcon },
        { id: 'inbox', label: 'Inbox', icon: InboxIcon },
        { id: 'calls', label: 'Calls', icon: PhoneIcon },
        { id: 'contacts', label: 'CRM', icon: UsersIcon },
        { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
        { id: 'forms', label: 'Forms', icon: ClipboardCheckIcon },
        { id: 'tasks', label: 'Pipeline', icon: ListCheckIcon },
        { id: 'automations', label: 'Flows', icon: ZapIcon },
        { id: 'analytics', label: 'Analytics', icon: BarChartIcon },
        { id: 'branding', label: 'Branding', icon: SettingsIcon },
        { id: 'settings', label: 'Settings', icon: SettingsIcon },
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
            case 'agents': return <AgentsTab workspace={workspace} onOpenAgent={onOpenAgent} onNewAgent={onNewAgent} onUpdateWorkspace={onUpdateWorkspace} onDeleteAgent={onDeleteAgent} onRenameAgent={onRenameAgent} />;
            case 'inbox': return <InboxTab workspace={workspace} onBookingClick={handleNavigateToCalendar} initialConversationId={preSelectedConversationId} onConversationIdReset={() => setPreSelectedConversationId(null)} onBack={() => setActiveTab(null)} />;
            case 'calls': return <CallsTab workspace={workspace} showToast={showToast} />;
            case 'contacts': return <ContactsTab showToast={showToast} onOpenConversationInInbox={handleOpenConversationInInbox} />;
            case 'automations': return <AutomationsTab />;
            case 'calendar': return <CalendarTab initialDate={preSelectedDate || undefined} onDateReset={() => setPreSelectedDate(null)} />;
            case 'forms': return <FormsTab />;
            case 'tasks': return <TasksTab />;
            case 'analytics': return <AnalyticsTab workspaceId={workspace.id} />;
            case 'branding': return <BrandingTab workspace={workspace} showToast={showToast} onUpdateWorkspace={onUpdateWorkspace} />;
            case 'settings': return <SettingsTab showToast={showToast} workspaceId={workspace.id} initialView={settingsView} onViewChange={setSettingsView} />;
            default: return null;
        }
    }

    return (
        <div className="w-full h-full flex flex-col bg-white dark:bg-[#020617] animate-in fade-in duration-300">
            <main className={`flex-1 ${activeTab === 'inbox' ? 'overflow-hidden p-0' : 'overflow-y-auto custom-scrollbar p-6'}`}>
                {activeTab !== 'inbox' && (
                <div className="max-w-6xl mx-auto mb-4">
                    <button
                        onClick={() => {
                            if (activeTab) {
                                setActiveTab(null);
                                setPreSelectedDate(null);
                                setPreSelectedConversationId(null);
                                return;
                            }
                            onBack();
                        }}
                        className="inline-flex items-center gap-3"
                        title={activeTab ? 'Back to Workspace Home' : 'Back'}
                    >
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden">
                            <div className="absolute inset-0 opacity-20" style={{ backgroundColor: workspace.color || '#6366f1' }}></div>
                            <span className="font-black text-lg" style={{ color: workspace.color || '#6366f1' }}>{workspace.name[0]}</span>
                        </div>
                        <div className="text-left">
                            <h2 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{workspace.name}</h2>
                            <p className="text-[9px] text-gray-500 font-black uppercase tracking-widest">{workspace.currentPlanId} PLAN</p>
                        </div>
                    </button>
                </div>
                )}

                {!activeTab ? (
                    <div className="max-w-6xl mx-auto">
                        <h1 className="text-3xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Workspace Modules</h1>
                        <p className="mt-1 text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">Select a section to open</p>

                        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {navItems.map(item => (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        setActiveTab(item.id);
                                        if (item.id !== 'calendar') setPreSelectedDate(null);
                                        if (item.id !== 'inbox') setPreSelectedConversationId(null);
                                    }}
                                    className="w-full text-left p-5 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] hover:border-indigo-300 dark:hover:border-indigo-400 hover:shadow-lg transition-all"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                                        <item.icon className="w-5 h-5" />
                                    </div>
                                    <h3 className="mt-3 text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">{item.label}</h3>
                                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">Open {item.label} Window</p>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className={activeTab === 'inbox' ? 'h-full' : 'h-full'}>
                        {renderContent()}
                    </div>
                )}
            </main>
        </div>
    );
};

export default WorkspaceDetailScreen;