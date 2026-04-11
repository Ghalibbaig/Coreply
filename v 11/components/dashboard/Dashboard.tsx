
import React, { useState, useEffect, useCallback, Suspense, lazy, useRef } from 'react';
import { supabase, isBrowserOnline } from '../../lib/supabase';
import { Toast } from '../Toast';
import LoadingSpinner from '../LoadingSpinner';
import { Agent, Workspace, User, ChatbotConfig, AgentTemplate } from '../../types';
import ProfileScreen from './account/ProfileScreen';
import SettingsScreen from './account/SettingsScreen';
import { WorkspaceDataProvider } from '../../context/WorkspaceDataContext';
import { CloseIcon } from '../icons/CloseIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { DEFAULT_CONFIG } from '../../data/mock';
import { setActiveWorkspaceId as persistActiveWorkspaceId } from '../../lib/workspaceContext';

import OnboardingWizard, { OnboardingData } from '../OnboardingWizard';
import AgentCreationWizard, { AgentCreationData } from '../AgentCreationWizard';
import NotificationCenter from '../NotificationCenter';
import { useNotifications } from '../../hooks/useNotifications';
import ErrorBoundary from '../ErrorBoundary';
import PWABanner from '../PWABanner';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { BotIcon } from '../icons/BotIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { UserIcon } from '../icons/UserIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { SunIcon } from '../icons/SunIcon';

// Code-split screens still used for workspace detail + agent builder paths
const WorkspaceDetailScreen = lazy(() => import('./WorkspaceDetailScreen'));
const AgentBuilderScreen    = lazy(() => import('./AgentBuilderScreen'));
const CreateWorkspaceScreen = lazy(() => import('./CreateWorkspaceScreen'));
const WorkspacesScreen      = lazy(() => import('./WorkspacesScreen'));
const AllAgentsScreen       = lazy(() => import('./AllAgentsScreen'));
const UnifiedInboxScreen    = lazy(() => import('./UnifiedInboxScreen'));

export type MainView = 'workspaces' | 'inbox' | 'agents' | 'profile' | 'settings' | 'affiliate';

const PRESET_COLORS = ['#6366f1', '#ec4899', '#22c55e', '#f97316', '#3b82f6', '#8b5cf6', '#1f2937'];

const AGENT_LIMITS: Record<string, number> = {
    'starter': 2,
    'pro': 10,
    'agency': 50,
    'enterprise': 100
};

const WORKSPACE_LIMITS: Record<string, number> = {
    'starter': 1,
    'pro': 3,
    'agency': 10,
    'enterprise': 50
};

const Dashboard: React.FC<{ user: User; onLogout: () => void }> = ({ user, onLogout }) => {
    const [dashboardUser, setDashboardUser] = useState<User>(user);
    const [mainView, setMainView] = useState<MainView>('workspaces');
    const [workspaceScreen, setWorkspaceScreen] = useState<'list' | 'detail' | 'builder' | 'create'>('list');
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
    const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
    const [isToastVisible, setIsToastVisible] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    
    // Deletion State
    const [agentToDelete, setAgentToDelete] = useState<string | null>(null);
    
    const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => (localStorage.getItem('themeMode') as 'light' | 'dark') || 'light');
    const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const [showAgentWizard, setShowAgentWizard] = useState(false);
    const [wizardWorkspaceId, setWizardWorkspaceId] = useState<string | null>(null);
    const { notifications, isOpen: isNotifOpen, setIsOpen: setNotifOpen, addNotification, markRead, clearAll, unreadCount } = useNotifications();

    const [editingWorkspace, setEditingWorkspace] = useState<Workspace | null>(null);
    const [editedWorkspaceName, setEditedWorkspaceName] = useState('');
    const [editedWorkspaceColor, setEditedWorkspaceColor] = useState(PRESET_COLORS[0]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isWorkspaceInboxActive, setIsWorkspaceInboxActive] = useState(false);
    const notifiedMessageIdsRef = useRef<Set<string>>(new Set());
    const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => localStorage.getItem('notif_sound') !== 'false');

    useEffect(() => {
        persistActiveWorkspaceId(selectedWorkspaceId);
    }, [selectedWorkspaceId]);

    const toggleSound = () => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        localStorage.setItem('notif_sound', next ? 'true' : 'false');
    };

    const getAuthHeaders = useCallback(async (workspaceId?: string) => {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('Authentication required. Please sign in again.');
        }

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        };

        if (workspaceId) {
            headers['x-workspace-id'] = workspaceId;
        }

        return headers;
    }, []);

    const playNotifSound = () => {
        try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.4);
        } catch { /* silent fail if audio not available */ }
    };

    const fetchDashboardData = useCallback(async () => {
        setIsLoading(true);
        try {
            const { data: workspacesData, error: wsError } = await supabase
                .from('workspaces')
                .select(`id, name, logo_url, accent_color, workspace_members!inner(role)`)
                .eq('workspace_members.user_id', user.id);

            if (wsError) throw wsError;

            const workspaceIds = (workspacesData || []).map(w => w.id);
            let agentsData: any[] = [];
            
            if (workspaceIds.length > 0) {
                const { data, error: agentError } = await supabase.from('agents').select('*').in('workspace_id', workspaceIds);
                if (agentError) throw agentError;
                agentsData = data || [];
            }

            const formattedWorkspaces: Workspace[] = (workspacesData || []).map(ws => ({
                id: ws.id,
                name: ws.name,
                logo: ws.logo_url,
                color: ws.accent_color || PRESET_COLORS[0],
                currentPlanId: 'starter',
                role: (ws as any).workspace_members?.[0]?.role || 'Viewer',
                agents: agentsData.filter(a => a.workspace_id === ws.id).map(a => ({
                    id: a.id, name: a.name, category: a.category, status: a.status, channels: a.channels, config: a.config
                })),
                channelsConnected: 0 
            }));
            setWorkspaces(formattedWorkspaces);
            
            // Show onboarding for first-time users with no workspaces
            if (formattedWorkspaces.length === 0 && !localStorage.getItem('onboarding_completed')) {
                setShowOnboarding(true);
            }
        } catch (error: any) {
            console.error("Dashboard Sync Error:", error.message || error);
            showToast("Failed to load workspaces. Please check your connection.");
            setWorkspaces([]); // Ensure no mock data is shown on error
        } finally {
            setIsLoading(false);
        }
    }, [user.id]);

    useEffect(() => { if (user?.id) fetchDashboardData(); }, [user.id, fetchDashboardData]);

    useEffect(() => {
        if (themeMode === 'dark') {
            document.documentElement.classList.add('dark');
            localStorage.setItem('themeMode', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('themeMode', 'light');
        }
    }, [themeMode]);

    // Fetch initial inbox unread count from DB
    useEffect(() => {
        if (workspaces.length === 0) { setInboxUnreadCount(0); return; }
        const workspaceIds = workspaces.map(w => w.id);
        supabase
            .from('inbox_conversations')
            .select('id', { count: 'exact', head: true })
            .in('workspace_id', workspaceIds)
            .eq('unread', true)
            .then(({ count }) => setInboxUnreadCount(count ?? 0));
    }, [workspaces]);

    useEffect(() => {
        if (workspaces.length === 0) return;

        const workspaceIds = workspaces.map(w => w.id);

        let unreadChannel: ReturnType<typeof supabase.channel> | null = null;
        let channel: ReturnType<typeof supabase.channel> | null = null;

        const subscribeRealtime = () => {
            if (!isBrowserOnline() || unreadChannel || channel) return;

            // Realtime: recount unread when inbox_conversations mutated
            unreadChannel = supabase
                .channel(`inbox-unread-count-${user.id}`)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, async () => {
                    const { count } = await supabase
                        .from('inbox_conversations')
                        .select('id', { count: 'exact', head: true })
                        .in('workspace_id', workspaceIds)
                        .eq('unread', true);
                    setInboxUnreadCount(count ?? 0);
                })
                .subscribe();

            // Realtime: toast notification + sound on new user messages
            channel = supabase
                .channel(`dashboard-inbox-notif-${user.id}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inbox_messages' }, async (payload: any) => {
                    const message = payload?.new;
                    if (!message || message.role !== 'user') return;
                    if (notifiedMessageIdsRef.current.has(message.id)) return;

                    const { data: convo } = await supabase
                        .from('inbox_conversations')
                        .select('id, workspace_id, contact_name, channel')
                        .eq('id', message.conversation_id)
                        .maybeSingle();

                    if (!convo || !workspaceIds.includes(convo.workspace_id)) return;

                    notifiedMessageIdsRef.current.add(message.id);
                    if (soundEnabled) playNotifSound();
                    addNotification({
                        type: 'info',
                        title: `New ${String(convo.channel || 'message').toUpperCase()} message`,
                        message: `${convo.contact_name || 'Unknown contact'} sent a new message.`,
                        action: {
                            label: 'Open Inbox',
                            onClick: () => {
                                setMainView('inbox');
                                setWorkspaceScreen('list');
                                setSelectedAgentId(null);
                            }
                        }
                    });
                })
                .subscribe();
        };

        const unsubscribeRealtime = () => {
            if (unreadChannel) {
                supabase.removeChannel(unreadChannel);
                unreadChannel = null;
            }
            if (channel) {
                supabase.removeChannel(channel);
                channel = null;
            }
        };

        const handleOnline = () => subscribeRealtime();
        const handleOffline = () => unsubscribeRealtime();

        subscribeRealtime();
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            unsubscribeRealtime();
        };
    }, [workspaces, addNotification, user.id]);

    const showToast = (message: string) => {
        setToastMessage(message);
        setIsToastVisible(true);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
            setIsToastVisible(false);
        }, 3000);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    const [isNavProfileOpen, setIsNavProfileOpen] = useState(false);
    const navProfileRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (navProfileRef.current && !navProfileRef.current.contains(e.target as Node)) setIsNavProfileOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const toggleTheme = () => {
        const next = themeMode === 'dark' ? 'light' : 'dark';
        setThemeMode(next);
        localStorage.setItem('themeMode', next);
        document.documentElement.classList.toggle('dark', next === 'dark');
    };

    const topNavItems: { view: MainView; label: string; Icon: React.FC<any> }[] = [
        { view: 'workspaces', label: user.role === 'agency' ? 'Envs' : 'Workspaces', Icon: BriefcaseIcon },
        { view: 'inbox',      label: 'Inbox',    Icon: InboxIcon },
        { view: 'agents',     label: 'Builders', Icon: BotIcon },
    ];

    const handleCreateWorkspace = async (name: string, color: string, logo: string | null) => {
        const currentPlan = dashboardUser.planId || 'starter';
        const limit = WORKSPACE_LIMITS[currentPlan] || 1;
        
        if (workspaces.length >= limit) {
            showToast(`🚫 Upgrade Plan! ${currentPlan.toUpperCase()} allows only ${limit} workspace(s).`);
            return;
        }

        setIsSubmitting(true);
        try {
            const headers = await getAuthHeaders();
            const response = await fetch('/api/workspaces', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    name,
                    accent_color: color,
                    logo_url: logo,
                }),
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to create workspace');
            }

            showToast("Workspace Launched!");
            setWorkspaceScreen('list');
            await fetchDashboardData();
        } catch (e: any) {
            console.error("Create Workspace Failed:", e);
            const msg = String(e?.message || 'Failed to create workspace');
            if (msg.toLowerCase().includes('infinite recursion') && msg.toLowerCase().includes('workspace_members')) {
                showToast("Database policy error detected. Run: supabase/fix_workspace_members_recursion.sql in Supabase SQL Editor.");
            } else {
                showToast(`Error: ${msg}`);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleShowAgentWizard = (workspaceId: string) => {
        setWizardWorkspaceId(workspaceId);
        setShowAgentWizard(true);
    };

    const handleWizardComplete = async (data: AgentCreationData) => {
        setShowAgentWizard(false);
        if (wizardWorkspaceId) {
            await handleCreateAgent(wizardWorkspaceId, undefined, data);
        }
        setWizardWorkspaceId(null);
    };

    const handleWizardCancel = () => {
        setShowAgentWizard(false);
        setWizardWorkspaceId(null);
    };

    const handleCreateAgent = async (workspaceId: string, template?: AgentTemplate, wizardData?: AgentCreationData) => {
        const targetWorkspace = workspaces.find(w => w.id === workspaceId);
        if (targetWorkspace) {
            const currentPlan = targetWorkspace.currentPlanId || 'starter';
            const limit = AGENT_LIMITS[currentPlan] || 2;
            const currentCount = targetWorkspace.agents?.length || 0;

            if (currentCount >= limit) {
                showToast(`🚫 Limit Reached! ${currentPlan.toUpperCase()} plan allows ${limit} agents.`);
                return;
            }
        } else {
            showToast("Workspace not found.");
            return;
        }

        setIsSubmitting(true);
        try {
            let agentConfig = { ...DEFAULT_CONFIG };
            let agentName = 'New Assistant';
            let agentCategory = 'Customer Support';
            let agentChannels: string[] = ['web'];

            // Handle wizard data (highest priority)
            if (wizardData) {
                const selectedRole = ['support', 'sales', 'hr', 'scheduler', 'custom'].find(r => r === wizardData.role);
                const rolePrompts: Record<string, string> = {
                    'support': 'You are a helpful customer support assistant.',
                    'sales': 'You are a sales assistant helping customers find the right products.',
                    'hr': 'You are an HR assistant helping with employee inquiries.',
                    'scheduler': 'You are an appointment scheduling assistant.',
                    'custom': 'You are a helpful AI assistant.',
                };

                agentConfig = {
                    ...DEFAULT_CONFIG,
                    assistantName: wizardData.name,
                    systemPrompt: rolePrompts[selectedRole || 'support'],
                    avatarUrl: wizardData.avatarUrl,
                    voice: wizardData.voice,
                };
                agentName = wizardData.name;
                agentCategory = selectedRole === 'support' ? 'Customer Support' : 
                               selectedRole === 'sales' ? 'Sales' : 
                               selectedRole === 'hr' ? 'HR' : 
                               selectedRole === 'scheduler' ? 'Scheduling' : 'Custom';
                agentChannels = [wizardData.primaryChannel];
            }
            // Handle template (fallback)
            else if (template) {
                agentConfig = {
                    ...DEFAULT_CONFIG,
                    assistantName: template.name,
                    systemPrompt: `${template.description}\n\n${DEFAULT_CONFIG.systemPrompt}`,
                };
                agentName = template.name;
                agentCategory = template.category;
            }

            const newAgentPayload = {
                workspace_id: workspaceId,
                name: agentName,
                status: 'Draft',
                category: agentCategory,
                channels: agentChannels,
                config: agentConfig
            };

            const headers = await getAuthHeaders(workspaceId);
            const response = await fetch('/api/agents', {
                method: 'POST',
                headers,
                body: JSON.stringify(newAgentPayload),
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to create agent');
            }

            const createdAgent = payload?.agent;
            if (!createdAgent?.id) {
                throw new Error('Agent created but response was invalid');
            }

            showToast("Agent initialized successfully!");
            await fetchDashboardData();

            setSelectedWorkspaceId(workspaceId);
            setSelectedAgentId(createdAgent.id);
            setWorkspaceScreen('builder');
            
        } catch(err: any) {
            console.error("Creation failed:", err);
            showToast(`Error: ${err.message}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleUpdateWorkspace = async () => {
        if (!editingWorkspace || !editedWorkspaceName.trim()) return;
        setIsSubmitting(true);
        try {
            const headers = await getAuthHeaders(editingWorkspace.id);
            const response = await fetch(`/api/workspaces/${editingWorkspace.id}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                    name: editedWorkspaceName,
                    accent_color: editedWorkspaceColor,
                }),
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to update workspace');
            }

            showToast("Workspace updated!");
            setEditingWorkspace(null);
            await fetchDashboardData();
        } catch (e: any) { 
             showToast(`Update failed: ${e.message}`);
        }
        finally { setIsSubmitting(false); }
    };

    const handleDeleteWorkspace = async (ws: Workspace) => {
        if (!window.confirm(`Delete "${ws.name}"? This cannot be undone.`)) return;
        setIsSubmitting(true);
        try {
            const headers = await getAuthHeaders(ws.id);
            const response = await fetch(`/api/workspaces/${ws.id}`, {
                method: 'DELETE',
                headers,
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to delete workspace');
            }

            showToast(`"${ws.name}" deleted.`);
            await fetchDashboardData();
        } catch (e: any) {
            showToast(`Delete failed: ${e.message}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const confirmDeleteAgent = async () => {
        if (!agentToDelete) return;
        const agentId = agentToDelete;
        const ownerWorkspace = workspaces.find(ws => (ws.agents || []).some(a => a.id === agentId));
        const ownerWorkspaceId = ownerWorkspace?.id;

        if (!ownerWorkspaceId) {
            showToast('Unable to resolve agent workspace.');
            setAgentToDelete(null);
            return;
        }

        setIsSubmitting(true);
        const prevWorkspaces = [...workspaces]; 
        
        // Optimistic UI Update
        setWorkspaces(prev => prev.map(ws => ({
            ...ws,
            agents: (ws.agents || []).filter(a => a.id !== agentId)
        })));

        if (selectedAgentId === agentId) {
            setSelectedAgentId(null);
            setWorkspaceScreen('list');
        }

        try {
            const headers = await getAuthHeaders(ownerWorkspaceId);
            const response = await fetch(`/api/agents/${agentId}`, {
                method: 'DELETE',
                headers,
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to delete agent');
            }

            showToast("Agent purged successfully.");
            await fetchDashboardData();
        } catch (e: any) { 
            console.error("Delete Flow Error:", e);
            setWorkspaces(prevWorkspaces); // Rollback
            showToast(`System Error: ${e.message}`);
        } finally {
            setIsSubmitting(false);
            setAgentToDelete(null);
        }
    };

    const handleRenameAgent = async (agentId: string, newName: string) => {
        try {
            const ws = workspaces.find(w => w.agents?.some(a => a.id === agentId));
            const agent = ws?.agents?.find(a => a.id === agentId);
            if (!agent) throw new Error("Agent not found");

            const oldName = agent.config.assistantName;
            const updatedConfig = {
                ...agent.config,
                assistantName: newName,
                welcomeMessage: agent.config.welcomeMessage.replace(new RegExp(oldName, 'gi'), newName),
                systemPrompt: agent.config.systemPrompt.replace(new RegExp(oldName, 'gi'), newName)
            };

            const headers = await getAuthHeaders(ws?.id);
            const response = await fetch(`/api/agents/${agentId}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                    name: newName,
                    config: updatedConfig,
                }),
            });
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error || 'Failed to rename agent');
            }

            showToast("Agent synced and renamed!");
            await fetchDashboardData();
        } catch (e: any) { 
             showToast(`Error: ${e.message}`);
        }
    };

    const handleSetActiveView = (view: MainView) => {
        setMainView(view);
        setWorkspaceScreen('list'); 
        setSelectedAgentId(null);
    };

    const handleWorkspaceLocalUpdate = (updates: Partial<Workspace>) => {
        if (!selectedWorkspaceId) return;
        setWorkspaces(prev => prev.map(ws => (
            ws.id === selectedWorkspaceId ? { ...ws, ...updates } : ws
        )));
    };

    const renderMainContent = () => {
        if (workspaceScreen === 'builder' && selectedAgentId && selectedWorkspaceId) {
            const agent = workspaces.find(w => w.id === selectedWorkspaceId)?.agents?.find(a => a.id === selectedAgentId);
            if (!agent) return null;
            return <AgentBuilderScreen 
                agent={{...agent, workspaceId: selectedWorkspaceId}} 
                workspaceName={workspaces.find(w => w.id === selectedWorkspaceId)?.name || ''} 
                onBack={() => setWorkspaceScreen('detail')} 
                showToast={showToast} 
                onUpdateAgent={fetchDashboardData} 
            />;
        }
        
        if (workspaceScreen === 'detail' && selectedWorkspaceId) {
            const ws = workspaces.find(w => w.id === selectedWorkspaceId);
            if (!ws) return null;
            return <WorkspaceDetailScreen 
                workspace={ws} 
                onOpenAgent={(id) => { setSelectedAgentId(id); setWorkspaceScreen('builder'); }} 
                onNewAgent={() => handleShowAgentWizard(ws.id)} 
                onBack={() => { setWorkspaceScreen('list'); setIsWorkspaceInboxActive(false); }} 
                onUpdateWorkspace={handleWorkspaceLocalUpdate} 
                onDeleteAgent={(id) => setAgentToDelete(id)} 
                onRenameAgent={handleRenameAgent} 
                onUpdateGlobalPlan={() => {}} 
                showToast={showToast}
                onInboxTabChange={setIsWorkspaceInboxActive}
            />;
        }

        switch (mainView) {
            case 'inbox':
                return (
                    <UnifiedInboxScreen
                        workspaces={workspaces}
                        brandLabel="Coreply"
                        onBrandClick={() => handleSetActiveView('workspaces')}
                        showWorkspaceSelector={true}
                    />
                );
            case 'agents':
                return <AllAgentsScreen
                    workspaces={workspaces}
                    showToast={showToast}
                    onOpenAgent={(id, wsId) => { setSelectedWorkspaceId(wsId); setSelectedAgentId(id); setWorkspaceScreen('builder'); }}
                    onNewAgent={(template) => {
                        if (workspaces.length > 0) {
                            // If template is provided, use it directly (legacy template behavior)
                            // Otherwise, show the wizard
                            if (template) {
                                handleCreateAgent(workspaces[0].id, template);
                            } else {
                                handleShowAgentWizard(workspaces[0].id);
                            }
                        } else {
                            showToast('Please create a workspace first.');
                            setWorkspaceScreen('create');
                        }
                    }}
                />;
            case 'profile':
                return <ProfileScreen showToast={showToast} userProfile={{name: dashboardUser.name, avatar: dashboardUser.avatar}} setUserProfile={() => {}} />;
            case 'settings':
                return <SettingsScreen showToast={showToast} themeMode={themeMode} setThemeMode={setThemeMode} user={dashboardUser} onUpdatePlan={() => {}} />;
            case 'affiliate':
                return (
                    <div className="flex flex-col items-center justify-center h-full p-12 text-center">
                        <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/30 rounded-3xl flex items-center justify-center mb-6">
                            <span className="text-4xl">🤝</span>
                        </div>
                        <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-3">Affiliate Program</h2>
                        <p className="text-gray-500 dark:text-gray-400 max-w-sm text-sm leading-relaxed">
                            Earn commission by referring new customers to Coreply. The affiliate portal is coming soon — check back shortly.
                        </p>
                    </div>
                );
            case 'workspaces':
            default:
                return workspaceScreen === 'create'
                    ? <CreateWorkspaceScreen onBack={() => setWorkspaceScreen('list')} onCreate={handleCreateWorkspace} isLoading={isSubmitting} />
                    : <WorkspacesScreen
                        user={dashboardUser}
                        workspaces={workspaces}
                        onOpenWorkspace={(id) => { setSelectedWorkspaceId(id); setWorkspaceScreen('detail'); }}
                        onNewWorkspace={() => setWorkspaceScreen('create')}
                        onEditWorkspace={(ws) => {
                            setEditingWorkspace(ws);
                            setEditedWorkspaceName(ws.name);
                            setEditedWorkspaceColor(ws.color || PRESET_COLORS[0]);
                        }}
                        onDeleteWorkspace={(ws) => handleDeleteWorkspace(ws)}
                        showToast={showToast}
                    />;
        }
    };

    const currentWorkspace = selectedWorkspaceId
        ? workspaces.find(ws => ws.id === selectedWorkspaceId) || null
        : null;

    return (
        <div className="fixed inset-0 bg-white dark:bg-[#020617] flex flex-col overflow-hidden text-gray-900 dark:text-gray-100 transition-colors duration-300">
             <Toast message={toastMessage} isVisible={isToastVisible} onClose={() => setIsToastVisible(false)} />
             {/* ── Slim top navigation bar — hidden inside inbox ── */}
             <header className={`shrink-0 flex items-center justify-between px-3 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#0A0B0F] z-50 ${(mainView === 'inbox' || isWorkspaceInboxActive) ? 'hidden' : 'h-10'}`}>
                 {/* Left: logo */}
                 <button onClick={() => handleSetActiveView('workspaces')} className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center shadow shrink-0">
                     <span className="font-black text-sm text-white leading-none">C</span>
                 </button>
                 {/* Center: nav items */}
                 <nav className="flex items-center gap-0.5">
                     {topNavItems.map(({ view, label, Icon }) => (
                         <button
                             key={view}
                             onClick={() => handleSetActiveView(view)}
                             className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all ${
                                 mainView === view
                                     ? 'bg-indigo-600 text-white shadow'
                                     : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                             }`}
                         >
                             <Icon className="w-3.5 h-3.5 shrink-0" />
                             <span className="hidden sm:inline">{label}</span>
                         </button>
                     ))}
                 </nav>
                 {/* Right: theme + notifications + avatar */}
                 <div className="flex items-center gap-1">
                     <button onClick={toggleTheme} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                         {themeMode === 'dark' ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
                     </button>
                     <button onClick={() => setNotifOpen(true)} className="relative p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                         {(unreadCount > 0 || inboxUnreadCount > 0) && (
                             <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-red-500 text-white text-[7px] font-bold rounded-full flex items-center justify-center">{Math.max(unreadCount, inboxUnreadCount) > 9 ? '9+' : Math.max(unreadCount, inboxUnreadCount)}</span>
                         )}
                     </button>
                     <div className="relative" ref={navProfileRef}>
                         <button onClick={() => setIsNavProfileOpen(p => !p)} className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                             <img src={dashboardUser.avatar} className="w-6 h-6 rounded-full object-cover border border-white/10" alt="" />
                         </button>
                         {isNavProfileOpen && (
                             <div className="absolute top-full right-0 mt-1 w-44 bg-white dark:bg-[#1A1D23] border border-gray-100 dark:border-white/10 rounded-xl shadow-2xl py-1 z-[200] fade-in zoom-in-95 origin-top-right">
                                 <button onClick={() => { handleSetActiveView('profile'); setIsNavProfileOpen(false); }} className="w-full text-left px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"><UserIcon className="w-3.5 h-3.5 text-indigo-400" /> Profile</button>
                                 <button onClick={() => { handleSetActiveView('settings'); setIsNavProfileOpen(false); }} className="w-full text-left px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"><SettingsIcon className="w-3.5 h-3.5 text-indigo-400" /> Settings</button>
                                 <div className="h-px bg-gray-100 dark:bg-white/5 my-0.5" />
                                 <button onClick={onLogout} className="w-full text-left px-3 py-2 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2">Logout</button>
                             </div>
                         )}
                     </div>
                 </div>
             </header>
                 <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
                <WorkspaceDataProvider workspaceId={selectedWorkspaceId}>
                    <Suspense fallback={<LoadingSpinner message="Loading workspace..." />}>
                        <ErrorBoundary>
                            {renderMainContent()}
                        </ErrorBoundary>
                    </Suspense>
                </WorkspaceDataProvider>
             </div>

             {editingWorkspace && (
                 <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md sm:p-4 animate-in fade-in">
                     <div className="bg-white dark:bg-[#0F1115] rounded-t-[32px] sm:rounded-[40px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)] w-full sm:max-w-md p-6 sm:p-10 border border-gray-100 dark:border-white/10 animate-in slide-in-from-bottom sm:zoom-in-95 pointer-events-auto max-h-[90vh] overflow-y-auto">
                         {/* Drag handle on mobile */}
                         <div className="w-10 h-1 bg-gray-300 dark:bg-white/20 rounded-full mx-auto mb-6 sm:hidden" />
                         <div className="flex justify-between items-center mb-8">
                             <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Settings</h2>
                             <button onClick={() => setEditingWorkspace(null)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors no-min"><CloseIcon className="w-6 h-6 text-gray-500" /></button>
                         </div>
                         <div className="space-y-8">
                             <div>
                                 <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-3 block px-1">Display Name</label>
                                 <input type="text" value={editedWorkspaceName} onChange={e => setEditedWorkspaceName(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-5 text-sm font-bold text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 outline-none ring-0" />
                             </div>
                             <div>
                                 <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4 block px-1">Brand Palette</label>
                                 <div className="flex gap-3 flex-wrap">
                                     {PRESET_COLORS.map(c => (
                                         <button key={c} onClick={() => setEditedWorkspaceColor(c)} className={`w-8 h-8 rounded-full transition-all no-min ${editedWorkspaceColor === c ? 'ring-2 ring-indigo-500 ring-offset-4 ring-offset-white dark:ring-offset-[#0F1115] scale-110' : 'hover:scale-105'}`} style={{ backgroundColor: c }} />
                                     ))}
                                 </div>
                             </div>
                             <button onClick={handleUpdateWorkspace} disabled={isSubmitting} className="w-full bg-indigo-600 text-white font-black py-5 rounded-2xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/30 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50">
                                 {isSubmitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto"></div> : 'Save Changes'}
                             </button>
                         </div>
                     </div>
                 </div>
             )}

             {agentToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/95 backdrop-blur-2xl sm:p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full sm:max-w-md rounded-t-[40px] sm:rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-t-2 sm:border-2 border-red-500/40 p-6 sm:p-10 relative overflow-hidden text-center animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto">
                        {/* Drag handle on mobile */}
                        <div className="w-10 h-1 bg-red-300/30 rounded-full mx-auto mb-4 sm:hidden" />
                        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-red-600/10 to-transparent pointer-events-none"></div>
                        
                        <div className="relative z-10">
                            <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-8 text-red-500 border-2 border-red-500/20 animate-pulse">
                                <AlertTriangleIcon className="w-12 h-12" />
                            </div>
                            
                            <h3 className="text-3xl font-black text-gray-900 dark:text-white mb-4 uppercase tracking-tighter">Purge Agent?</h3>
                            
                            <div className="space-y-4 mb-10 text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest text-[10px]">
                                <div className="p-5 bg-red-600/5 dark:bg-red-500/5 rounded-3xl border border-red-500/10 text-red-600 dark:text-red-400 font-bold leading-relaxed">
                                    You are about to delete this agent identity forever. 
                                    This action is <span className="underline decoration-2">irreversible</span>.
                                </div>
                                <div className="flex flex-col gap-3 px-2">
                                    <p className="flex items-center justify-start gap-3">
                                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                        <span className="text-green-600 dark:text-green-400">All Inbox Chats will remain available</span>
                                    </p>
                                    <p className="flex items-center justify-start gap-3">
                                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                        <span className="text-green-600 dark:text-green-400">All Calendar Bookings will remain available</span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button 
                                    onClick={confirmDeleteAgent}
                                    disabled={isSubmitting}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-5 rounded-[24px] transition-all shadow-2xl shadow-red-500/40 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
                                >
                                    {isSubmitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <TrashIcon className="w-4 h-4" />}
                                    {isSubmitting ? 'PURGING AGENT...' : 'CONFIRM PURGE'}
                                </button>
                                
                                <button 
                                    onClick={() => setAgentToDelete(null)}
                                    disabled={isSubmitting}
                                    className="w-full text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-4 rounded-[24px] transition-all text-[10px] uppercase tracking-widest disabled:opacity-50"
                                >
                                    KEEP AGENT IDENTITY
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
             )}

             {/* PWA Install / Update Banner */}
             <PWABanner />

             {/* Notification Center Slide-in Panel */}
             <NotificationCenter
                isOpen={isNotifOpen}
                onClose={() => setNotifOpen(false)}
                notifications={notifications}
                onMarkRead={markRead}
                onClearAll={clearAll}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
             />

             {/* Onboarding Wizard for New Users */}
             {showOnboarding && (
                <OnboardingWizard
                    userName={dashboardUser.name}
                    onComplete={(data: OnboardingData) => {
                        localStorage.setItem('onboarding_completed', 'true');
                        localStorage.setItem('onboarding_data', JSON.stringify(data));
                        setShowOnboarding(false);
                        setWorkspaceScreen('create');
                        showToast('Welcome aboard! Create your first workspace.');
                    }}
                    onSkip={() => {
                        localStorage.setItem('onboarding_completed', 'true');
                        setShowOnboarding(false);
                    }}
                />
             )}

             {/* Agent Creation Wizard */}
             {showAgentWizard && (
                <AgentCreationWizard
                    onComplete={handleWizardComplete}
                    onCancel={handleWizardCancel}
                />
             )}
        </div>
    );
};

export default Dashboard;
