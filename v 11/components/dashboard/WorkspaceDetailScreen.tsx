import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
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
import { DesktopWorkspaceLayout, MobileWorkspaceLayout, useLayout } from '../layouts';

type TabName = 'agents' | 'inbox' | 'calls' | 'settings' | 'calendar' | 'forms' | 'tasks' | 'contacts' | 'automations' | 'analytics' | 'branding';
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
    onInboxTabChange?: (active: boolean) => void;
}

type ModuleCard = {
    id: TabName;
    label: string;
    icon: React.FC<any>;
    desc: string;
    eyebrow: string;
    accentClass: string;
    glowClass: string;
};

const WorkspaceDetailScreen: React.FC<WorkspaceDetailScreenProps> = ({ 
    workspace, onOpenAgent, onNewAgent, onBack, onUpdateWorkspace, onDeleteAgent, onRenameAgent, showToast, onInboxTabChange 
}) => {
    const { isDesktop } = useLayout();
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

        if (viewParam && ['team', 'channels', 'llm', 'voice'].includes(viewParam)) {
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

    const navItems: ModuleCard[] = [
        { id: 'agents', label: 'Agents', icon: BotIcon, desc: 'Build, train, and publish AI agents for every workflow.', eyebrow: 'Agent Studio', accentClass: 'text-primary-600 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10', glowClass: 'from-primary-500/20 to-cyan-500/5' },
        { id: 'inbox', label: 'Inbox', icon: InboxIcon, desc: 'Review live conversations across channels in one feed.', eyebrow: 'Customer Ops', accentClass: 'text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10', glowClass: 'from-sky-500/20 to-blue-500/5' },
        { id: 'calls', label: 'Calls', icon: PhoneIcon, desc: 'Manage voice agents, campaigns, and call infrastructure.', eyebrow: 'Voice Hub', accentClass: 'text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10', glowClass: 'from-amber-500/20 to-orange-500/5' },
        { id: 'contacts', label: 'CRM', icon: UsersIcon, desc: 'Track contacts, leads, and relationship history.', eyebrow: 'Customer Data', accentClass: 'text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10', glowClass: 'from-emerald-500/20 to-teal-500/5' },
        { id: 'calendar', label: 'Calendar', icon: CalendarIcon, desc: 'See bookings, appointments, and daily schedule flow.', eyebrow: 'Scheduling', accentClass: 'text-violet-600 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/10', glowClass: 'from-violet-500/20 to-fuchsia-500/5' },
        { id: 'forms', label: 'Forms', icon: ClipboardCheckIcon, desc: 'Create embedded forms and capture submissions fast.', eyebrow: 'Lead Capture', accentClass: 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10', glowClass: 'from-rose-500/20 to-pink-500/5' },
        { id: 'tasks', label: 'Pipeline', icon: ListCheckIcon, desc: 'Move deals across stages and monitor follow-ups.', eyebrow: 'Sales Flow', accentClass: 'text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/10', glowClass: 'from-indigo-500/20 to-primary-500/5' },
        { id: 'automations', label: 'Flows', icon: ZapIcon, desc: 'Launch automations and visual workflow sequences.', eyebrow: 'Automation', accentClass: 'text-fuchsia-600 dark:text-fuchsia-300 bg-fuchsia-50 dark:bg-fuchsia-500/10', glowClass: 'from-fuchsia-500/20 to-violet-500/5' },
        { id: 'analytics', label: 'Analytics', icon: BarChartIcon, desc: 'Inspect activity, costs, and operational performance.', eyebrow: 'Insights', accentClass: 'text-cyan-600 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/10', glowClass: 'from-cyan-500/20 to-sky-500/5' },
        { id: 'branding', label: 'Branding', icon: SettingsIcon, desc: 'Customize widget look, theme, and customer-facing identity.', eyebrow: 'Brand Layer', accentClass: 'text-orange-600 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10', glowClass: 'from-orange-500/20 to-amber-500/5' },
        { id: 'settings', label: 'Settings', icon: SettingsIcon, desc: 'Control team access, channels, and LLM configuration.', eyebrow: 'Workspace Config', accentClass: 'text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/10', glowClass: 'from-white/15 to-white/0' },
    ];

    const heroStats = [
        { label: 'Plan', value: String(workspace.currentPlanId || 'Starter').toUpperCase() },
        { label: 'Agents', value: String(workspace.agents?.length || 0) },
        { label: 'Modules', value: String(navItems.length) },
    ];

    const liveAgents = (workspace.agents || []).filter((agent) => agent.status === 'Live').length;
    const trainingAgents = (workspace.agents || []).filter((agent) => agent.status === 'Training').length;
    const draftAgents = (workspace.agents || []).filter((agent) => agent.status === 'Draft').length;
    const operationsCards = [
        { id: 'live-agents', label: 'Live Agents', value: String(liveAgents), tone: 'text-emerald-600 dark:text-emerald-300' },
        { id: 'training-agents', label: 'In Training', value: String(trainingAgents), tone: 'text-amber-600 dark:text-amber-300' },
        { id: 'draft-agents', label: 'Draft Agents', value: String(draftAgents), tone: 'text-slate-600 dark:text-slate-300' },
        { id: 'channels', label: 'Connected Channels', value: String(workspace.channelsConnected || 0), tone: 'text-sky-600 dark:text-sky-300' },
    ];

    const agentStatusRows = (workspace.agents || []).slice(0, 5);

    const handleNavigateToCalendar = (date: Date) => {
        setPreSelectedDate(date);
        setActiveTab('calendar');
    };

    const handleOpenConversationInInbox = (conversationId: string) => {
        setPreSelectedConversationId(conversationId);
        setActiveTab('inbox');
    };

    // Unified back button logic: Only one clear back action per context
    const handleGoBack = () => {
        setActiveTab(null);
        setPreSelectedDate(null);
        setPreSelectedConversationId(null);
    };

    // Flatten navigation: No tabs-within-tabs, each module is a single surface
    const renderContent = () => {
        switch (activeTab) {
            case 'agents': return <AgentsTab workspace={workspace} onOpenAgent={onOpenAgent} onNewAgent={onNewAgent} onUpdateWorkspace={onUpdateWorkspace} onDeleteAgent={onDeleteAgent} onRenameAgent={onRenameAgent} />;
            case 'inbox': return <InboxTab workspace={workspace} onBookingClick={handleNavigateToCalendar} initialConversationId={preSelectedConversationId} onConversationIdReset={() => setPreSelectedConversationId(null)} />;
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

    const desktopNavItems = navItems;
    const mobilePrimaryTabs = navItems.filter((item) => ['inbox', 'agents', 'analytics'].includes(item.id));
    const mobileSecondaryTabs = navItems.filter((item) => !['inbox', 'agents', 'analytics'].includes(item.id));

    // Only one back button, always at the top of the module view on mobile
    // Layout and sizing cleanup: tighter spacing, more minimal cards
    const content = (
        <div className={activeTab ? 'h-full' : 'h-full'}>
            {!activeTab ? (
                <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
                    <motion.section
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        className="relative overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10 bg-gradient-to-br from-white via-slate-50 to-primary-50/60 dark:from-[#0F172A] dark:via-[#101827] dark:to-[#172554] p-4 sm:p-6 shadow-[0_10px_32px_rgba(15,23,42,0.06)]"
                    >
                        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                            <div className="max-w-2xl">
                                <p className="mb-2 text-[10px] font-black uppercase tracking-[0.24em] text-primary-600 dark:text-primary-300">Workspace overview</p>
                                <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white sm:text-3xl">{workspace.name}</h1>
                                <p className="mt-2 max-w-xl text-sm leading-6 text-gray-600 dark:text-gray-300">
                                    Monitor agent readiness and connected channels from one workspace control center.
                                </p>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <button onClick={onNewAgent} className="rounded-xl bg-primary-600 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-primary-500/20 transition hover:bg-primary-700">
                                        Create agent
                                    </button>
                                    <button onClick={() => setActiveTab('inbox')} className="rounded-xl border border-gray-200 bg-white/80 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 transition hover:border-primary-300 hover:text-primary-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-gray-200 dark:hover:border-primary-400 dark:hover:text-primary-300">
                                        Open inbox
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                {heroStats.map((stat) => (
                                    <div key={stat.label} className="min-w-[78px] rounded-xl border border-white/70 bg-white/70 px-3 py-2.5 dark:border-white/10 dark:bg-black/10">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">{stat.label}</p>
                                        <p className="mt-1 text-sm font-black text-gray-900 dark:text-white">{stat.value}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </motion.section>
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: 0.04, ease: 'easeOut' }}
                        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3"
                    >
                        {operationsCards.map((card) => (
                            <div key={card.id} className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-3">
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1">{card.label}</p>
                                <p className={`text-lg font-black ${card.tone}`}>{card.value}</p>
                            </div>
                        ))}
                    </motion.div>
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
                        <div className="xl:col-span-8 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">Next steps</p>
                                    <h2 className="mt-1 text-sm font-black text-gray-900 dark:text-white">Keep your workspace ready</h2>
                                </div>
                                <button onClick={() => setActiveTab('settings')} className="text-[10px] font-black uppercase tracking-widest text-primary-600 hover:text-primary-700 dark:text-primary-300">Workspace settings</button>
                            </div>
                            <div className="mt-4 grid gap-2 sm:grid-cols-3">
                                {[
                                    { label: liveAgents > 0 ? 'Agents are live' : 'Create your first agent', action: () => setActiveTab('agents'), done: liveAgents > 0 },
                                    { label: workspace.channelsConnected > 0 ? 'Channels connected' : 'Connect a channel', action: () => setActiveTab('settings'), done: workspace.channelsConnected > 0 },
                                    { label: 'Review conversations', action: () => setActiveTab('inbox'), done: false },
                                ].map((step) => (
                                    <button key={step.label} onClick={step.action} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3 text-left transition hover:border-primary-200 hover:bg-primary-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-primary-400/40 dark:hover:bg-primary-500/10">
                                        <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${step.done ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300'}`}>{step.done ? '✓' : '→'}</span>
                                        <span className="mt-2 block text-[10px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">{step.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="xl:col-span-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">Agent health</p>
                                    <h2 className="mt-1 text-sm font-black text-gray-900 dark:text-white">Current readiness</h2>
                                </div>
                                <button onClick={() => setActiveTab('agents')} className="text-[10px] font-black uppercase tracking-widest text-primary-600 dark:text-primary-300">View all</button>
                            </div>
                            <div className="mt-4 space-y-2">
                                {agentStatusRows.length > 0 ? agentStatusRows.map((agent) => (
                                    <button key={agent.id} onClick={() => onOpenAgent(agent.id)} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition hover:bg-gray-50 dark:hover:bg-white/[0.05]">
                                        <span className="min-w-0 truncate text-xs font-bold text-gray-700 dark:text-gray-200">{agent.name}</span>
                                        <span className={`ml-2 shrink-0 text-[9px] font-black uppercase tracking-wider ${agent.status === 'Live' ? 'text-emerald-600 dark:text-emerald-300' : agent.status === 'Training' ? 'text-amber-600 dark:text-amber-300' : 'text-gray-500 dark:text-gray-400'}`}>{agent.status}</span>
                                    </button>
                                )) : <p className="rounded-lg bg-gray-50 px-3 py-4 text-xs text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">No agents yet. Create one to start configuring your workspace.</p>}
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="h-full">
                    {!isDesktop && (
                        <button
                            onClick={handleGoBack}
                            className="group inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white/80 px-2.5 py-2 shadow-sm transition-all hover:border-primary-300 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-primary-400 dark:hover:bg-white/[0.06]"
                            title="Back to Workspace Home"
                        >
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
                                <div className="absolute inset-0 opacity-25" style={{ backgroundColor: workspace.color || '#6366f1' }}></div>
                                <div className="absolute inset-0 bg-gradient-to-br from-white/25 to-transparent"></div>
                                <span className="font-black text-base relative z-10" style={{ color: workspace.color || '#6366f1' }}>{workspace.name[0]}</span>
                            </div>
                            <div className="text-left min-w-0">
                                <p className="text-[8px] font-black uppercase tracking-[0.22em] text-gray-400 dark:text-gray-500">Workspace</p>
                                <h2 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tight truncate group-hover:text-primary-600 dark:group-hover:text-primary-300 transition-colors">{workspace.name}</h2>
                                <p className="text-[8px] text-gray-500 font-black uppercase tracking-widest">{workspace.currentPlanId} Plan</p>
                            </div>
                            <span className="ml-1 inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">
                                Back <span className="text-xs leading-none transition-transform group-hover:translate-x-0.5">&rarr;</span>
                            </span>
                        </button>
                    )}
                    {renderContent()}
                </div>
            )}
        </div>
    );

    if (isDesktop) {
        return (
            <DesktopWorkspaceLayout
                workspaceName={workspace.name}
                workspaceColor={workspace.color}
                activeTab={activeTab}
                navItems={desktopNavItems}
                onSelectTab={(tab) => setActiveTab(tab as TabName | null)}
                onBack={handleGoBack}
            >
                {content}
            </DesktopWorkspaceLayout>
        );
    }

    return (
        <MobileWorkspaceLayout
            workspaceName={workspace.name}
            workspaceColor={workspace.color}
            activeTab={activeTab}
            bottomTabs={mobilePrimaryTabs}
            secondaryTabs={mobileSecondaryTabs}
            onSelectTab={(tab) => setActiveTab(tab as TabName | null)}
            onBack={handleGoBack}
        >
            {content}
        </MobileWorkspaceLayout>
    );
};

export default WorkspaceDetailScreen;