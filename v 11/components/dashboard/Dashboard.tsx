
import React, { useState, useEffect, useCallback, Suspense, lazy, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
    Bell,
    Bot as BotIcon,
    Briefcase as BriefcaseIcon,
    Inbox as InboxIcon,
    LogOut,
    Moon as MoonIcon,
    Settings2 as SettingsIcon,
    Sun as SunIcon,
    UserRound as UserIcon,
    type LucideIcon,
} from 'lucide-react';
import { supabase, isBrowserOnline } from '../../lib/supabase';
import { Toast } from '../Toast';
import LoadingSpinner from '../LoadingSpinner';
import { Agent, Workspace, User, ChatbotConfig, AgentTemplate, KnowledgeSource } from '../../types';
import { importWebsite } from '../../lib/websiteKnowledge';
import ProfileScreen from './account/ProfileScreen';
// import SettingsScreen from './account/SettingsScreen';
import { WorkspaceDataProvider } from '../../context/WorkspaceDataContext';
import { CloseIcon } from '../icons/CloseIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { DEFAULT_CONFIG } from '../../data/mock';
import { setActiveWorkspaceId as persistActiveWorkspaceId } from '../../lib/workspaceContext';

import OnboardingWizard, { OnboardingData } from '../OnboardingWizard';
import AgentCreationWizard, { AgentCreationData } from '../AgentCreationWizard';
import agentTemplates from '../../lib/mock/templates';
import NotificationCenter from '../NotificationCenter';
import { useNotifications } from '../../hooks/useNotifications';
import ErrorBoundary from '../ErrorBoundary';
import PWABanner from '../PWABanner';
import { useTheme } from '../../context/ThemeContext';
import { AsyncStateFrame, MobileNavigation, PageShell, type MobileNavigationItem } from '../layouts';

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

// Generate a stable-ish id for demo/mock agents; prefer UUID when available
const genDemoAgentId = () => {
    try {
        // use browser crypto if available for proper UUIDs
        if (typeof globalThis?.crypto?.randomUUID === 'function') return (globalThis.crypto as any).randomUUID();
    } catch (e) { /* ignore */ }
    return `mock-agent-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
};

const Dashboard: React.FC<{ user: User; onLogout: () => void; onOpenBilling: () => void }> = ({ user, onLogout, onOpenBilling }) => {
    const [dashboardUser, setDashboardUser] = useState<User>(user);
    const [mainView, setMainView] = useState<MainView>('workspaces');
    const [workspaceScreen, setWorkspaceScreen] = useState<'list' | 'detail' | 'builder' | 'create'>('list');
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
    const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
    const [builderInitialChannel, setBuilderInitialChannel] = useState<any | undefined>(undefined);
    const [isToastVisible, setIsToastVisible] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    
    // Deletion State
    const [agentToDelete, setAgentToDelete] = useState<string | null>(null);
    
    const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => (localStorage.getItem('themeMode') as 'light' | 'dark') || 'light');
    const { theme, setTheme: setContextTheme, isDark } = useTheme();
    // Sync themeMode state with ThemeProvider for components that still use it as prop
    useEffect(() => {
        const next = isDark ? 'dark' : 'light';
        if (next !== themeMode) setThemeMode(next);
    }, [isDark]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const [inboxAlerts, setInboxAlerts] = useState<Array<{ id: string; workspaceId: string; title: string; message: string; channel: string }>>([]);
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
            // DEV: when running locally, skip Supabase and seed a demo workspace so the builder can be explored without auth/backends
            if ((import.meta as any).env?.DEV && user.id === 'user-dev-demo') {
                const demoAgents = (agentTemplates || []).slice(0, 8).map((t, i) => ({
                    id: genDemoAgentId(),
                    name: t.name,
                    category: (t.industry || 'Demo') as any,
                    status: 'Draft' as const,
                    channels: (t.channels || []).map((c: any) => {
                        const map: Record<string, string> = {
                            web_chat: 'web',
                            gmail: 'gmail',
                            facebook_messenger: 'facebook',
                            instagram_dm: 'instagram',
                            whatsapp: 'whatsapp',
                            sms: 'sms',
                            voice: 'voice',
                            telegram: 'telegram',
                            facebook_comments: 'facebook_comments'
                        };
                        return (map[c] || c) as any;
                    }),
                    config: { ...DEFAULT_CONFIG, assistantName: t.name, systemPrompt: t.instructions || t.description, headerColor: t.color || DEFAULT_CONFIG.headerColor }
                }));

                const mockWs = {
                    id: 'mock-ws',
                    name: 'Demo Workspace',
                    logo: null,
                    color: PRESET_COLORS[0],
                    currentPlanId: 'pro',
                    role: 'Admin' as any,
                    agents: demoAgents,
                    channelsConnected: 0
                };

                setWorkspaces([mockWs]);
                setShowOnboarding(false);
                setIsLoading(false);
                return;
            }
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
            
            // New accounts should create a real workspace instead of seeing demo data.
            if (formattedWorkspaces.length === 0) {
                setSelectedWorkspaceId(null);
                setSelectedAgentId(null);
                setWorkspaceScreen('create');
                setShowOnboarding(false);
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

    const location = useLocation();

    // Deep-link handling for /agents paths
    useEffect(() => {
        if (!workspaces || workspaces.length === 0) return;
        const path = location.pathname;
        // /agents/new -> open wizard for first workspace
        if (path === '/agents/new') {
            setMainView('agents');
            setWorkspaceScreen('list');
            setShowAgentWizard(true);
            setWizardWorkspaceId(workspaces[0]?.id || null);
            return;
        }

        // /agents -> open agents list
        if (path === '/agents' || path === '/agents/') {
            setMainView('agents');
            setWorkspaceScreen('list');
            return;
        }

        // /agents/:agentId or /agents/:agentId/deploy/:channel
        const deployMatch = path.match(/^\/agents\/([^\/]+)\/deploy\/([^\/]+)/i);
        const agentMatch = path.match(/^\/agents\/([^\/]+)/i);

        if (deployMatch) {
            const agentId = deployMatch[1];
            const channel = deployMatch[2];
            // find workspace that contains this agent
            const foundWs = workspaces.find(ws => (ws.agents||[]).some(a => a.id === agentId));
            if (foundWs) {
                setSelectedWorkspaceId(foundWs.id);
                setSelectedAgentId(agentId);
                setWorkspaceScreen('builder');
                setMainView('agents');
                setBuilderInitialChannel(channel as any);
            }
            return;
        }

        if (agentMatch) {
            const agentId = agentMatch[1];
            const foundWs = workspaces.find(ws => (ws.agents||[]).some(a => a.id === agentId));
            if (foundWs) {
                setSelectedWorkspaceId(foundWs.id);
                setSelectedAgentId(agentId);
                setWorkspaceScreen('builder');
                setMainView('agents');
                setBuilderInitialChannel(undefined);
            }
            return;
        }
    }, [location.pathname, workspaces]);

    // Fetch initial inbox unread count from DB
    useEffect(() => {
        if (workspaces.length === 0) { setInboxUnreadCount(0); return; }
        const workspaceIds = workspaces.map(w => w.id);
        supabase
            .from('inbox_conversations')
            .select('id, contact_name, channel, last_message_preview, workspace_id', { count: 'exact' })
            .in('workspace_id', workspaceIds)
            .eq('unread', true)
            .order('created_at', { ascending: false })
            .limit(8)
            .then(({ data, count }) => {
                setInboxUnreadCount(count ?? data?.length ?? 0);
                setInboxAlerts((data || []).map((row: any) => ({
                    id: row.id,
                    workspaceId: row.workspace_id,
                    title: row.contact_name || 'New conversation',
                    message: row.last_message_preview || `Unread ${row.channel || 'inbox'} message`,
                    channel: row.channel || 'inbox',
                })));
            });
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
        const next = isDark ? 'light' : 'dark';
        setThemeMode(next);
        setContextTheme(next);
    };

    const topNavItems: { view: MainView; label: string; Icon: LucideIcon }[] = [
        { view: 'workspaces', label: user.role === 'agency' ? 'Envs' : 'Workspaces', Icon: BriefcaseIcon },
        { view: 'inbox',      label: 'Inbox',    Icon: InboxIcon },
        { view: 'agents',     label: 'Builders', Icon: BotIcon },
    ];
    const mobileNavItems: MobileNavigationItem<MainView>[] = [
        ...topNavItems.map(({ view, label, Icon }) => ({ id: view, label, icon: Icon })),
        { id: 'profile', label: 'Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: SettingsIcon },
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
        if (wizardWorkspaceId && !isSubmitting && await handleCreateAgent(wizardWorkspaceId, undefined, data)) {
            setShowAgentWizard(false);
            setWizardWorkspaceId(null);
        }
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
            // If a template was supplied, merge relevant fields into the default config
            if (template) {
                agentConfig.assistantName = template.name || agentConfig.assistantName;
                agentConfig.role = template.role || agentConfig.role;
                agentConfig.systemPrompt = template.instructions || agentConfig.systemPrompt;
                agentConfig.headerColor = template.color || agentConfig.headerColor;
                agentConfig.previewTheme = 'jotform';
            }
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
                const sources: KnowledgeSource[] = [];
                for (const file of wizardData.knowledgeFiles) {
                    if (!/\.(txt|md|csv|json)$/i.test(file.name)) throw new Error(`Unsupported file: ${file.name}`);
                    const content = await file.text();
                    if (!content.trim()) throw new Error(`Empty file: ${file.name}`);
                    sources.push({ id: crypto.randomUUID(), type: 'file', status: 'ready', name: file.name, content });
                }
                for (const url of new Set(wizardData.websiteUrls)) {
                    if (workspaceId === 'mock-ws') throw new Error('Website import requires a connected workspace.');
                    const page = await importWebsite(url, await getAuthHeaders(workspaceId));
                    sources.push({ id: crypto.randomUUID(), type: 'url', status: 'ready', name: url, content: page.content });
                }
                agentConfig.knowledgeSources = sources;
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

            if (!wizardData?.avatarUrl) {
                const { data: gallery, error: galleryError } = await supabase
                    .from('avatar_gallery')
                    .select('url')
                    .eq('is_active', true)
                    .limit(1);
                if (galleryError) console.error('Could not load the default agent avatar:', galleryError);
                if (gallery?.[0]?.url) agentConfig.avatarUrl = gallery[0].url;
            }

            const newAgentPayload = {
                workspace_id: workspaceId,
                name: agentName,
                status: 'Draft',
                category: agentCategory,
                channels: agentChannels,
                config: agentConfig
            };

            // If this is the demo/mock workspace, create the agent locally without hitting the API
            if (workspaceId === 'mock-ws') {
                const createdAgent = {
                    id: genDemoAgentId(),
                    workspace_id: workspaceId,
                    name: agentName,
                    status: 'Draft' as const,
                    category: agentCategory as any,
                    channels: agentChannels as any,
                    config: agentConfig
                };

                setWorkspaces(prev => prev.map(ws => ws.id === workspaceId ? { ...ws, agents: [...(ws.agents || []), createdAgent] } : ws));
                showToast('Agent created (demo mode).');
                setSelectedWorkspaceId(workspaceId);
                setSelectedAgentId(createdAgent.id);
                setWorkspaceScreen('builder');
                return true;
            }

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
            return true;
            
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
                onUpdateAgent={(savedConfig) => setWorkspaces(prev => prev.map(workspace =>
                    workspace.id === selectedWorkspaceId
                        ? { ...workspace, agents: workspace.agents.map(item => item.id === selectedAgentId
                            ? { ...item, name: savedConfig.assistantName, config: savedConfig }
                            : item) }
                        : workspace
                ))}
                onAgentStatusChange={(status) => setWorkspaces(prev => prev.map(workspace =>
                    workspace.id === selectedWorkspaceId
                        ? { ...workspace, agents: workspace.agents.map(item => item.id === selectedAgentId ? { ...item, status } : item) }
                        : workspace
                ))}
                initialChannel={builderInitialChannel}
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
                onOpenBilling={onOpenBilling}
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
                return (
                    <PageShell title="Settings">
                        <div className="flex flex-col items-center justify-center h-full p-4 sm:p-12 text-center">
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-2 sm:mb-3">Settings screen is unavailable.</h2>
                            <p className="text-gray-500 dark:text-gray-400 max-w-xs sm:max-w-sm text-xs sm:text-sm leading-relaxed">
                                The settings module is not available in this build.
                            </p>
                        </div>
                    </PageShell>
                );
            case 'affiliate':
                return (
                    <PageShell title="Affiliate Program" subtitle="Earn commission by referring new customers to Coreply.">
                        <div className="flex flex-col items-center justify-center h-full p-4 sm:p-12 text-center">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-primary-100 dark:bg-primary-900/30 rounded-3xl flex items-center justify-center mb-4 sm:mb-6">
                                <span className="text-2xl sm:text-4xl">🤝</span>
                            </div>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-2 sm:mb-3">Affiliate Program</h2>
                            <p className="text-gray-500 dark:text-gray-400 max-w-xs sm:max-w-sm text-xs sm:text-sm leading-relaxed">
                                The affiliate portal is coming soon. Check back shortly for referral links and commissions.
                            </p>
                        </div>
                    </PageShell>
                );
            case 'workspaces':
            default:
                return (
                    <AsyncStateFrame isLoading={isLoading} isEmpty={!isLoading && workspaceScreen !== 'create' && workspaces.length === 0}>
                        {workspaceScreen === 'create'
                            ? <CreateWorkspaceScreen onBack={() => setWorkspaceScreen('list')} onCreate={handleCreateWorkspace} isLoading={isSubmitting} />
                            : <WorkspacesScreen
                                workspaces={workspaces}
                                onOpenWorkspace={(id: string) => { setSelectedWorkspaceId(id); setWorkspaceScreen('detail'); }}
                                onNewWorkspace={() => setWorkspaceScreen('create')}
                                onEditWorkspace={(ws: Workspace) => {
                                    setEditingWorkspace(ws);
                                    setEditedWorkspaceName(ws.name);
                                    setEditedWorkspaceColor(ws.color || PRESET_COLORS[0]);
                                }}
                                onDeleteWorkspace={(ws: Workspace) => handleDeleteWorkspace(ws)}
                            />}
                    </AsyncStateFrame>
                );
        }
    };

    const currentWorkspace = selectedWorkspaceId
        ? workspaces.find(ws => ws.id === selectedWorkspaceId) || null
        : null;

    return (
        <div className="w-full bg-white dark:bg-[#020617] flex flex-col overflow-hidden text-gray-900 dark:text-gray-100 transition-colors duration-300" style={{ height: '100dvh' }}>
             <Toast message={toastMessage} isVisible={isToastVisible} onClose={() => setIsToastVisible(false)} />
             {/* ── Slim top navigation bar — hidden inside inbox ── */}
            {workspaceScreen === 'list' && (
                <header className="z-50 flex min-h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center justify-between border-b border-border-default bg-surface px-3 pb-0 pt-[env(safe-area-inset-top)] sm:px-5">
                 <div className="flex min-w-0 items-center gap-1">
                     <div className="md:hidden">
                         <MobileNavigation
                             label="Main navigation"
                             activeId={mainView}
                             primaryItems={mobileNavItems.slice(0, 3)}
                             secondaryItems={mobileNavItems.slice(3)}
                             onSelect={(view) => { if (view) handleSetActiveView(view); }}
                         />
                     </div>
                     <button type="button" onClick={() => handleSetActiveView('workspaces')} aria-label="Go to workspaces" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-600 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                         <span className="font-black text-sm text-white leading-none">C</span>
                     </button>
                 </div>
                 {/* Center: nav items */}
                 <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
                     {topNavItems.map(({ view, label, Icon }) => (
                         <button
                             type="button"
                             key={view}
                             onClick={() => handleSetActiveView(view)}
                             aria-current={mainView === view ? 'page' : undefined}
                             aria-label={label}
                             className={`flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:px-3 ${
                                 mainView === view
                                     ? 'bg-primary-600 text-white shadow-sm'
                                     : 'text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary'
                             }`}
                         >
                             <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
                             <span className="hidden sm:inline">{label}</span>
                         </button>
                     ))}
                 </nav>
                 {/* Right: theme + notifications + avatar */}
                 <div className="flex items-center gap-1">
                     <button type="button" onClick={toggleTheme} aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`} className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                         {isDark ? <SunIcon className="h-5 w-5" strokeWidth={1.8} /> : <MoonIcon className="h-5 w-5" strokeWidth={1.8} />}
                     </button>
                     <button type="button" onClick={() => setNotifOpen(true)} aria-label={`Notifications${Math.max(unreadCount, inboxUnreadCount) > 0 ? `, ${Math.max(unreadCount, inboxUnreadCount)} unread` : ''}`} className="relative rounded-lg p-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                         <Bell className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                         {(unreadCount > 0 || inboxUnreadCount > 0) && (
                             <span aria-hidden="true" className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-state-error px-1 text-[9px] font-bold text-white">{Math.max(unreadCount, inboxUnreadCount) > 9 ? '9+' : Math.max(unreadCount, inboxUnreadCount)}</span>
                         )}
                     </button>
                     <div className="relative" ref={navProfileRef}>
                         <button type="button" onClick={() => setIsNavProfileOpen(p => !p)} aria-label="Open profile menu" aria-expanded={isNavProfileOpen} className="flex items-center gap-1 rounded-lg p-1.5 transition-colors hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                             {dashboardUser.avatar && !/dicebear|ui-avatars/i.test(dashboardUser.avatar) ? (
                                 <img src={dashboardUser.avatar} className="h-7 w-7 rounded-full object-cover ring-1 ring-border-default" alt="" />
                             ) : (
                                 <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500 ring-1 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/10" aria-hidden="true">
                                     <UserIcon className="h-4 w-4" strokeWidth={1.8} />
                                 </span>
                             )}
                         </button>
                         {isNavProfileOpen && (
                             <div id="profile-menu" role="group" aria-label="Profile menu" className="absolute right-0 top-full z-[200] mt-2 w-48 rounded-xl border border-border-default bg-surface p-1 shadow-xl">
                                 <button type="button" onClick={() => { handleSetActiveView('profile'); setIsNavProfileOpen(false); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"><UserIcon className="h-5 w-5 text-primary-600" strokeWidth={1.8} /> Profile</button>
                                 <button type="button" onClick={() => { handleSetActiveView('settings'); setIsNavProfileOpen(false); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"><SettingsIcon className="h-5 w-5 text-primary-600" strokeWidth={1.8} /> Settings</button>
                                 <div className="my-1 h-px bg-border-default" />
                                 <button type="button" onClick={onLogout} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-state-error hover:bg-state-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"><LogOut className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" /> Logout</button>
                             </div>
                         )}
                     </div>
                 </div>
                </header>
            )}
                 <div className="flex-1 min-h-0 flex flex-row overflow-hidden relative">
                {/* Main Content */}
                <main className="flex-1 min-w-0 min-h-0 h-full overflow-y-auto">
                    <WorkspaceDataProvider workspaceId={selectedWorkspaceId}>
                        <Suspense fallback={<LoadingSpinner message="Loading workspace..." />}>
                            <ErrorBoundary>
                                {renderMainContent()}
                            </ErrorBoundary>
                        </Suspense>
                    </WorkspaceDataProvider>
                </main>
             </div>

             {editingWorkspace && (
                 <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 animate-in fade-in">
                     <div className="bg-white dark:bg-[#0F1115] rounded-t-[24px] sm:rounded-[40px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)] w-full max-w-xs sm:max-w-md p-4 sm:p-10 border border-gray-100 dark:border-white/10 animate-in slide-in-from-bottom sm:zoom-in-95 pointer-events-auto max-h-[90vh] overflow-y-auto">
                         {/* Drag handle on mobile */}
                         <div className="w-10 h-1 bg-gray-300 dark:bg-white/20 rounded-full mx-auto mb-4 sm:mb-6" />
                         <div className="flex justify-between items-center mb-4 sm:mb-8">
                             <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Settings</h2>
                             <button onClick={() => setEditingWorkspace(null)} className="p-1 sm:p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors no-min"><CloseIcon className="w-6 h-6 text-gray-500" /></button>
                         </div>
                         <div className="space-y-4 sm:space-y-8">
                             <div>
                                 <label className="text-xs font-black text-gray-500 uppercase tracking-[0.2em] mb-2 block px-1">Display Name</label>
                                 <input type="text" value={editedWorkspaceName} onChange={e => setEditedWorkspaceName(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-3 sm:p-5 text-sm font-bold text-gray-900 dark:text-white focus:ring-4 focus:ring-primary-500/10 outline-none ring-0 min-h-[44px]" />
                             </div>
                             <div>
                                 <label className="text-xs font-black text-gray-500 uppercase tracking-[0.2em] mb-2 sm:mb-4 block px-1">Brand Palette</label>
                                 <div className="flex gap-2 sm:gap-3 flex-wrap">
                                     {PRESET_COLORS.map(c => (
                                         <button key={c} onClick={() => setEditedWorkspaceColor(c)} className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full transition-all no-min ${editedWorkspaceColor === c ? 'ring-2 ring-primary-500 ring-offset-4 ring-offset-white dark:ring-offset-[#0F1115] scale-110' : 'hover:scale-105'}`} style={{ backgroundColor: c }} />
                                     ))}
                                 </div>
                             </div>
                             <button onClick={handleUpdateWorkspace} disabled={isSubmitting} className="w-full bg-primary-600 text-white font-black py-3 sm:py-5 rounded-2xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/30 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 min-h-[44px]">
                                 {isSubmitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto"></div> : 'Save Changes'}
                             </button>
                         </div>
                     </div>
                 </div>
             )}

             {agentToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/95 backdrop-blur-2xl p-2 sm:p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-xs sm:max-w-md rounded-t-[32px] sm:rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-t-2 sm:border-2 border-red-500/40 p-4 sm:p-10 relative overflow-hidden text-center animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto">
                        {/* Drag handle on mobile */}
                        <div className="w-10 h-1 bg-red-300/30 rounded-full mx-auto mb-2 sm:mb-4" />
                        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-red-600/10 to-transparent pointer-events-none"></div>
                        
                        <div className="relative z-10">
                            <div className="w-16 h-16 sm:w-24 sm:h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-8 text-red-500 border-2 border-red-500/20 animate-pulse">
                                <AlertTriangleIcon className="w-12 h-12" />
                            </div>
                            
                            <h3 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white mb-2 sm:mb-4 uppercase tracking-tighter">Purge Agent?</h3>
                            
                            <div className="space-y-2 sm:space-y-4 mb-6 sm:mb-10 text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest text-xs">
                                <div className="p-3 sm:p-5 bg-red-600/5 dark:bg-red-500/5 rounded-2xl sm:rounded-3xl border border-red-500/10 text-red-600 dark:text-red-400 font-bold leading-relaxed">
                                    You are about to delete this agent identity forever. 
                                    This action is <span className="underline decoration-2">irreversible</span>.
                                </div>
                                <div className="flex flex-col gap-2 sm:gap-3 px-1 sm:px-2">
                                    <p className="flex items-center justify-start gap-2 sm:gap-3">
                                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                        <span className="text-green-600 dark:text-green-400 text-xs">All Inbox Chats will remain available</span>
                                    </p>
                                    <p className="flex items-center justify-start gap-2 sm:gap-3">
                                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                                        <span className="text-green-600 dark:text-green-400 text-xs">All Calendar Bookings will remain available</span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 sm:gap-3">
                                <button 
                                    onClick={confirmDeleteAgent}
                                    disabled={isSubmitting}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-3 sm:py-5 rounded-2xl sm:rounded-[24px] transition-all shadow-2xl shadow-red-500/40 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 sm:gap-3 min-h-[44px]"
                                >
                                    {isSubmitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <TrashIcon className="w-4 h-4" />}
                                    {isSubmitting ? 'PURGING AGENT...' : 'CONFIRM PURGE'}
                                </button>
                                
                                <button 
                                    onClick={() => setAgentToDelete(null)}
                                    disabled={isSubmitting}
                                    className="w-full text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-3 sm:py-4 rounded-2xl sm:rounded-[24px] transition-all text-xs uppercase tracking-widest disabled:opacity-50 min-h-[44px]"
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
                inboxAlerts={inboxAlerts}
                onOpenInbox={(workspaceId) => {
                    setSelectedWorkspaceId(workspaceId);
                    setWorkspaceScreen('detail');
                    setMainView('workspaces');
                    setNotifOpen(false);
                }}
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
                    saving={isSubmitting}
                    onComplete={handleWizardComplete}
                    onCancel={handleWizardCancel}
                />
             )}
        </div>
    );
};

export default Dashboard;
