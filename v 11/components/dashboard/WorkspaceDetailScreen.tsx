import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
    BarChart3 as BarChartIcon,
    Bot as BotIcon,
    CalendarDays as CalendarIcon,
    ClipboardCheck as ClipboardCheckIcon,
    Inbox as InboxIcon,
    ListChecks as ListCheckIcon,
    Palette as PaletteIcon,
    Settings2 as SettingsIcon,
    UsersRound as UsersIcon,
    Workflow as ZapIcon,
    CheckCircle2 as CheckCircleIcon,
    Clock as ClockIcon,
    Sparkles as SparklesIcon,
    Send as SendIcon,
    ArrowUpRight as ArrowUpRightIcon,
    MoreHorizontal as MoreHorizontalIcon,
    CircleDollarSign as OperationsIcon,
    type LucideIcon,
} from 'lucide-react';
import { Workspace } from '../../types';
import Button from '../atoms/Button';
import { Card } from '../atoms/Card';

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
import OperationsTab from './tabs/OperationsTab';
import { DesktopWorkspaceLayout, MobileWorkspaceLayout, useLayout } from '../layouts';

type TabName = 'agents' | 'inbox' | 'settings' | 'calendar' | 'forms' | 'tasks' | 'contacts' | 'operations' | 'automations' | 'analytics' | 'branding';
type SettingsViewType = 'general' | 'team' | 'channels' | 'llm' | 'voice';

interface WorkspaceDetailScreenProps {
    workspace: Workspace;
    onOpenAgent: (agentId: string) => void;
    onNewAgent: () => void;
    onBack: () => void;
    onUpdateWorkspace: (updates: Partial<Workspace>) => void;
    onDeleteAgent: (agentId: string) => void;
    onRenameAgent: (agentId: string, newName: string) => void;
    onOpenBilling: () => void;
    showToast: (message: string) => void;
    onInboxTabChange?: (active: boolean) => void;
}

type ModuleCard = {
    id: TabName;
    label: string;
    icon: LucideIcon;
    desc: string;
    eyebrow: string;
    accentClass: string;
    glowClass: string;
};

const WorkspaceDetailScreen: React.FC<WorkspaceDetailScreenProps> = ({ 
    workspace, onOpenAgent, onNewAgent, onBack, onUpdateWorkspace, onDeleteAgent, onRenameAgent, onOpenBilling, showToast, onInboxTabChange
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

        if (tabParam && ['agents', 'inbox', 'settings', 'calendar', 'forms', 'tasks', 'contacts', 'operations', 'automations', 'analytics', 'branding'].includes(tabParam)) {
            setActiveTab(tabParam);
            didNavigate = true;
        }

        if (viewParam && ['general', 'team', 'channels', 'llm', 'voice'].includes(viewParam)) {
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
        { id: 'contacts', label: 'CRM', icon: UsersIcon, desc: 'Track contacts, leads, and relationship history.', eyebrow: 'Customer Data', accentClass: 'text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10', glowClass: 'from-emerald-500/20 to-teal-500/5' },
        { id: 'calendar', label: 'Calendar', icon: CalendarIcon, desc: 'See bookings, appointments, and daily schedule flow.', eyebrow: 'Scheduling', accentClass: 'text-violet-600 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/10', glowClass: 'from-violet-500/20 to-fuchsia-500/5' },
        { id: 'forms', label: 'Forms', icon: ClipboardCheckIcon, desc: 'Create embedded forms and capture submissions fast.', eyebrow: 'Lead Capture', accentClass: 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10', glowClass: 'from-rose-500/20 to-pink-500/5' },
        { id: 'tasks', label: 'Pipeline', icon: ListCheckIcon, desc: 'Move deals across stages and monitor follow-ups.', eyebrow: 'Sales Flow', accentClass: 'text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/10', glowClass: 'from-indigo-500/20 to-primary-500/5' },
        { id: 'operations', label: 'Operations', icon: OperationsIcon, desc: 'Manage staff, job assignments, invoices, payments and expenses.', eyebrow: 'Business Finance', accentClass: 'text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10', glowClass: 'from-amber-500/20 to-orange-500/5' },
        { id: 'automations', label: 'Flows', icon: ZapIcon, desc: 'Launch automations and visual workflow sequences.', eyebrow: 'Automation', accentClass: 'text-fuchsia-600 dark:text-fuchsia-300 bg-fuchsia-50 dark:bg-fuchsia-500/10', glowClass: 'from-fuchsia-500/20 to-violet-500/5' },
        { id: 'analytics', label: 'Analytics', icon: BarChartIcon, desc: 'Inspect activity, costs, and operational performance.', eyebrow: 'Insights', accentClass: 'text-cyan-600 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/10', glowClass: 'from-cyan-500/20 to-sky-500/5' },
        { id: 'branding', label: 'Branding', icon: PaletteIcon, desc: 'Customize widget look, theme, and customer-facing identity.', eyebrow: 'Brand Layer', accentClass: 'text-orange-600 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10', glowClass: 'from-orange-500/20 to-amber-500/5' },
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
        { id: 'live-agents', label: 'Live Agents', value: String(liveAgents), tone: 'text-state-success', cardClass: 'bg-mint' },
        { id: 'draft-agents', label: 'Draft Agents', value: String(draftAgents), tone: 'text-fg-secondary', cardClass: 'bg-blush' },
        { id: 'channels', label: 'Connected Channels', value: String(workspace.channelsConnected || 0), tone: 'text-violet', cardClass: 'bg-sky' },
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

    // Flatten navigation: No tabs-within-tabs, each module is a single surface
    const renderContent = () => {
        switch (activeTab) {
            case 'agents': return <AgentsTab workspace={workspace} onOpenAgent={onOpenAgent} onNewAgent={onNewAgent} onUpdateWorkspace={onUpdateWorkspace} onDeleteAgent={onDeleteAgent} onRenameAgent={onRenameAgent} />;
            case 'inbox': return <InboxTab workspace={workspace} onBookingClick={handleNavigateToCalendar} initialConversationId={preSelectedConversationId} onConversationIdReset={() => setPreSelectedConversationId(null)} />;
            case 'contacts': return <ContactsTab showToast={showToast} onOpenConversationInInbox={handleOpenConversationInInbox} />;
            case 'automations': return <AutomationsTab />;
            case 'calendar': return <CalendarTab initialDate={preSelectedDate || undefined} onDateReset={() => setPreSelectedDate(null)} />;
            case 'forms': return <FormsTab />;
            case 'tasks': return <TasksTab />;
            case 'operations': return <OperationsTab />;
            case 'analytics': return <AnalyticsTab workspaceId={workspace.id} />;
            case 'branding': return <BrandingTab workspace={workspace} showToast={showToast} onUpdateWorkspace={onUpdateWorkspace} />;
            case 'settings': return <SettingsTab showToast={showToast} workspaceId={workspace.id} initialView={settingsView} onViewChange={setSettingsView} onOpenBilling={onOpenBilling} />;
            default: return null;
        }
    }

    const desktopNavItems = navItems;
    const mobilePrimaryTabs = navItems.filter((item) => ['inbox', 'agents', 'analytics'].includes(item.id));
    const mobileSecondaryTabs = navItems.filter((item) => !['inbox', 'agents', 'analytics'].includes(item.id));

    // Keep overview pages content-sized while module pages fill the available viewport.
    const content = (
        <div className={activeTab ? 'h-full min-h-0' : 'min-h-full'}>
            {!activeTab ? (
                <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
                    <motion.section
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                    >
                        <Card as="div" variant="default" padding="lg" className="relative border-0 bg-lavender shadow-card">
                            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                            <div className="max-w-2xl">
                                <p className="mb-2 text-xs font-medium text-primary-700 dark:text-primary-300">Workspace overview</p>
                                <h1 className="text-2xl font-semibold tracking-tight text-fg-primary sm:text-3xl">{workspace.name}</h1>
                                <p className="mt-2 max-w-xl text-sm leading-6 text-fg-secondary">
                                    Monitor agent readiness and connected channels from one workspace control center.
                                </p>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <Button onClick={onNewAgent} size="pill" variant="ink">
                                        Create agent
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setActiveTab('inbox')}>
                                        Open inbox
                                    </Button>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                {heroStats.map((stat) => (
                                    <Card key={stat.label} variant="raised" padding="sm" className="min-w-[78px]">
                                        <p className="text-xs font-medium text-fg-muted">{stat.label}</p>
                                        <p className="mt-1 text-sm font-semibold text-fg-primary">{stat.value}</p>
                                    </Card>
                                ))}
                            </div>
                        </div>
                        </Card>
                    </motion.section>
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: 0.04, ease: 'easeOut' }}
                        className="grid grid-cols-1 gap-3 md:grid-cols-3"
                    >
                        {operationsCards.map((card) => (
                            <Card key={card.id} variant="default" padding="md" className={`border-0 shadow-card ${card.cardClass}`}>
                                <p className="mb-1 text-xs font-medium text-fg-muted">{card.label}</p>
                                <p className={`text-lg font-semibold ${card.tone}`}>{card.value}</p>
                            </Card>
                        ))}
                    </motion.div>
                    <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                        <Card variant="default" padding="md" className="xl:col-span-7">
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-sm font-semibold text-fg-primary">Workspace statistics</h2>
                                <div className="flex rounded-full bg-bg-muted p-1 text-[11px]">
                                    {['Weekly', 'Monthly'].map((range) => (
                                        <button key={range} type="button" className={`rounded-full px-3 py-1.5 ${range === 'Weekly' ? 'bg-surface font-medium text-fg-primary shadow-sm' : 'text-fg-muted'}`}>{range}</button>
                                    ))}
                                </div>
                            </div>
                            <div className="mt-5 grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-3xl font-bold text-fg-primary">{liveAgents + draftAgents}</p>
                                    <p className="mt-1 text-[11px] text-fg-muted">agents in workspace</p>
                                </div>
                                <div>
                                    <p className="text-3xl font-bold text-fg-primary">{workspace.channelsConnected || 0}</p>
                                    <p className="mt-1 text-[11px] text-fg-muted">channels connected</p>
                                </div>
                            </div>
                            <div className="mt-5 grid grid-cols-2 gap-2.5">
                                <div className="rounded-2xl bg-lavender p-3">
                                    <CheckCircleIcon className="h-4 w-4 text-violet" />
                                    <p className="mt-2 text-[11px] font-medium text-fg-primary">Agents live</p>
                                    <p className="text-lg font-bold text-fg-primary">{liveAgents > 0 ? 'Ready' : '0%'}</p>
                                </div>
                                <div className="rounded-2xl bg-bg-subtle p-3">
                                    <ClockIcon className="h-4 w-4 text-fg-muted" />
                                    <p className="mt-2 text-[11px] font-medium text-fg-primary">Agent readiness</p>
                                    <p className="text-lg font-bold text-fg-primary">{draftAgents > 0 ? 'In setup' : 'Clear'}</p>
                                </div>
                            </div>
                        </Card>

                        <Card variant="default" padding="md" className="border-0 bg-ink text-ink-foreground xl:col-span-5">
                            <div className="mb-3 flex items-center gap-2 text-[12px] font-medium">
                                <SparklesIcon className="h-3.5 w-3.5 text-lavender-strong" />
                                Breakthrough Brainstorm
                            </div>
                            <div className="flex items-center gap-2 rounded-2xl bg-surface p-2 pl-3">
                                <input
                                    placeholder="Drop an idea for the team..."
                                    className="min-w-0 flex-1 bg-transparent text-xs text-fg-primary outline-none placeholder:text-fg-muted"
                                />
                                <button type="button" aria-label="Send idea" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-white shadow-sm">
                                    <SendIcon className="h-4 w-4" />
                                </button>
                            </div>
                        </Card>

                        <Card variant="default" padding="md" className="xl:col-span-7">
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-sm font-semibold text-fg-primary">Next steps</h2>
                                <Button type="button" variant="ghost" size="sm" onClick={() => setActiveTab('settings')}>Workspace settings</Button>
                            </div>
                            <div className="mt-4 grid gap-2 sm:grid-cols-3">
                                {[
                                    { label: liveAgents > 0 ? 'Agents are live' : 'Create your first agent', action: () => setActiveTab('agents'), done: liveAgents > 0 },
                                    { label: workspace.channelsConnected > 0 ? 'Channels connected' : 'Connect a channel', action: () => setActiveTab('settings'), done: workspace.channelsConnected > 0 },
                                    { label: 'Review conversations', action: () => setActiveTab('inbox'), done: false },
                                ].map((step) => (
                                    <Button type="button" variant="outline" key={step.label} onClick={step.action} className="h-auto flex-col items-start whitespace-normal px-3 py-3 text-left">
                                        <span className="flex items-center gap-2">
                                            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${step.done ? 'bg-state-success/10 text-state-success' : 'bg-lavender text-violet'}`}>{step.done ? '✓' : '→'}</span>
                                            <span className="text-sm font-medium text-fg-primary">{step.label}</span>
                                        </span>
                                    </Button>
                                ))}
                            </div>
                        </Card>

                        <Card variant="default" padding="md" className="xl:col-span-5">
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-fg-primary">Agent health</h2>
                                <Button type="button" variant="ghost" size="sm" onClick={() => setActiveTab('agents')}>View all</Button>
                            </div>
                            <div className="mt-4 space-y-2">
                                {agentStatusRows.length > 0 ? agentStatusRows.map((agent) => (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        key={agent.id}
                                        onClick={() => onOpenAgent(agent.id)}
                                        fullWidth
                                        leftIcon={<span className="min-w-0 truncate text-sm font-medium text-fg-primary">{agent.name}</span>}
                                        rightIcon={<span className={`shrink-0 text-xs font-medium ${agent.status === 'Live' ? 'text-state-success' : agent.status === 'Training' ? 'text-state-warning' : 'text-fg-muted'}`}>{agent.status}</span>}
                                        className="h-auto justify-between px-2 py-2 text-left"
                                    />
                                )) : <p className="rounded-lg bg-bg-subtle px-3 py-4 text-sm text-fg-secondary">No agents yet. Create one to start configuring your workspace.</p>}
                            </div>
                        </Card>
                    </div>
                </div>
            ) : (
                <div className="h-full min-h-0">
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
                onBack={onBack}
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
            primaryTabs={mobilePrimaryTabs}
            secondaryTabs={mobileSecondaryTabs}
            onSelectTab={(tab) => {
                if (tab === null) {
                    setPreSelectedDate(null);
                    setPreSelectedConversationId(null);
                }
                setActiveTab(tab as TabName | null);
            }}
            onBack={onBack}
        >
            {content}
        </MobileWorkspaceLayout>
    );
};

export default WorkspaceDetailScreen;