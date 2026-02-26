
import React, { useState, useEffect, useCallback, Suspense, lazy, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import Sidebar from './Sidebar';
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
import IntegrationQuickAccess from '../IntegrationQuickAccess';
import OnboardingWizard, { OnboardingData } from '../OnboardingWizard';
import NotificationCenter from '../NotificationCenter';
import { useNotifications } from '../../hooks/useNotifications';
import ErrorBoundary from '../ErrorBoundary';
import PWABanner from '../PWABanner';
import { QK } from '../../hooks/useQueries';
// Container components (data-layer wrappers for presenter screens)
import { WorkspacesContainer, AgentsContainer, InboxContainer } from '../screens';

// Code-split screens still used for workspace detail + agent builder paths
const WorkspaceDetailScreen = lazy(() => import('./WorkspaceDetailScreen'));
const AgentBuilderScreen    = lazy(() => import('./AgentBuilderScreen'));
const CreateWorkspaceScreen = lazy(() => import('./CreateWorkspaceScreen'));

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
    const queryClient = useQueryClient();
    const [dashboardUser, setDashboardUser] = useState<User>(user);
    const [mainView, setMainView] = useState<MainView>('workspaces');
    const [workspaceScreen, setWorkspaceScreen] = useState<'list' | 'detail' | 'builder' | 'create'>('list');
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
    const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
    const [isToastVisible, setIsToastVisible] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    
    // Deletion State
    const [agentToDelete, setAgentToDelete] = useState<string | null>(null);
    
    const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => (localStorage.getItem('themeMode') as 'light' | 'dark') || 'light');
    const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const { notifications, isOpen: isNotifOpen, setIsOpen: setNotifOpen, addNotification, markRead, clearAll, unreadCount } = useNotifications();

    const [editingWorkspace, setEditingWorkspace] = useState<Workspace | null>(null);
    const [editedWorkspaceName, setEditedWorkspaceName] = useState('');
    const [editedWorkspaceColor, setEditedWorkspaceColor] = useState(PRESET_COLORS[0]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const notifiedMessageIdsRef = useRef<Set<string>>(new Set());
    const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => localStorage.getItem('notif_sound') !== 'false');

    const toggleSound = () => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        localStorage.setItem('notif_sound', next ? 'true' : 'false');
    };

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

        // Realtime: recount unread when inbox_conversations mutated
        const unreadChannel = supabase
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
        const channel = supabase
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

        return () => {
            supabase.removeChannel(unreadChannel);
            supabase.removeChannel(channel);
        };
    }, [workspaces, addNotification, user.id]);

    const showToast = (message: string) => { setToastMessage(message); setIsToastVisible(true); };

    const handleCreateWorkspace = async (name: string, color: string, logo: string | null) => {
        const currentPlan = dashboardUser.planId || 'starter';
        const limit = WORKSPACE_LIMITS[currentPlan] || 1;
        
        if (workspaces.length >= limit) {
            showToast(`🚫 Upgrade Plan! ${currentPlan.toUpperCase()} allows only ${limit} workspace(s).`);
            return;
        }

        setIsSubmitting(true);
        try {
            const { data: wsData, error: wsErr } = await supabase.from('workspaces').insert({
                name,
                accent_color: color,
                logo_url: logo
            }).select().single();
            if (wsErr) throw wsErr;

            const { error: memErr } = await supabase.from('workspace_members').insert({
                workspace_id: wsData.id, user_id: user.id, role: 'Admin'
            });
            if (memErr) throw memErr;

            showToast("Workspace Launched!");
            setWorkspaceScreen('list');
            fetchDashboardData();
            queryClient.invalidateQueries({ queryKey: QK.workspaces });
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

    const handleCreateAgent = async (workspaceId: string, template?: AgentTemplate) => {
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
            const templateConfig = template ? {
                assistantName: template.name,
                systemPrompt: `${template.description}\n\n${DEFAULT_CONFIG.systemPrompt}`,
            } : {};

            const newAgentPayload = {
                workspace_id: workspaceId,
                name: template ? template.name : 'New Assistant',
                status: 'Draft',
                category: template ? template.category : 'Customer Support',
                channels: ['web'],
                config: { ...DEFAULT_CONFIG, ...templateConfig }
            };

            const { data, error } = await supabase.from('agents').insert(newAgentPayload).select().single();
            
            if (error) throw error;

            showToast("Agent initialized successfully!");
            await fetchDashboardData(); 
            queryClient.invalidateQueries({ queryKey: QK.workspaces });
            
            setSelectedWorkspaceId(workspaceId);
            setSelectedAgentId(data.id);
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
            const { error } = await supabase.from('workspaces').update({ 
                name: editedWorkspaceName, 
                accent_color: editedWorkspaceColor 
            }).eq('id', editingWorkspace.id);
            if (error) throw error;
            showToast("Workspace updated!");
            setEditingWorkspace(null);
            fetchDashboardData();
            queryClient.invalidateQueries({ queryKey: QK.workspaces });
        } catch (e: any) { 
             showToast(`Update failed: ${e.message}`);
        }
        finally { setIsSubmitting(false); }
    };

    const confirmDeleteAgent = async () => {
        if (!agentToDelete) return;
        const agentId = agentToDelete;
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
            await supabase.from('contacts').update({ assigned_agent_id: null }).eq('assigned_agent_id', agentId);
            await supabase.from('inbox_conversations').update({ agent_id: null }).eq('agent_id', agentId);
            await supabase.from('calendar_events').update({ agent_id: null }).eq('agent_id', agentId);

            const { error: deleteError } = await supabase.from('agents').delete().eq('id', agentId);
            if (deleteError) throw deleteError;

            showToast("Agent purged successfully.");
            queryClient.invalidateQueries({ queryKey: QK.workspaces });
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

            const { error } = await supabase.from('agents').update({ 
                name: newName,
                config: updatedConfig
            }).eq('id', agentId);
            
            if (error) throw error;
            showToast("Agent synced and renamed!");
            fetchDashboardData();
            queryClient.invalidateQueries({ queryKey: QK.workspaces });
        } catch (e: any) { 
             showToast(`Error: ${e.message}`);
        }
    };

    const handleSetActiveView = (view: MainView) => {
        setMainView(view);
        setWorkspaceScreen('list'); 
        setSelectedAgentId(null);
    };

    const isFocusMode = workspaceScreen === 'detail' || workspaceScreen === 'builder' || mainView === 'inbox';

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
                onNewAgent={() => handleCreateAgent(ws.id)} 
                onBack={() => setWorkspaceScreen('list')} 
                onUpdateWorkspace={() => {}} 
                onDeleteAgent={(id) => setAgentToDelete(id)} 
                onRenameAgent={handleRenameAgent} 
                onUpdateGlobalPlan={() => {}} 
                showToast={showToast} 
            />;
        }

        switch (mainView) {
            case 'inbox':
                return <InboxContainer user={dashboardUser} />;
            case 'agents':
                return <AgentsContainer
                    user={dashboardUser}
                    showToast={showToast}
                    onOpenAgent={(id, wsId) => { setSelectedWorkspaceId(wsId); setSelectedAgentId(id); setWorkspaceScreen('builder'); }}
                    onNewAgent={(template) => {
                        if (workspaces.length > 0) {
                            handleCreateAgent(workspaces[0].id, template);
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
            case 'workspaces':
            default:
                return workspaceScreen === 'create'
                    ? <CreateWorkspaceScreen onBack={() => setWorkspaceScreen('list')} onCreate={handleCreateWorkspace} isLoading={isSubmitting} />
                    : <WorkspacesContainer
                        user={dashboardUser}
                        onOpenWorkspace={(id) => { setSelectedWorkspaceId(id); setWorkspaceScreen('detail'); }}
                        onNewWorkspace={() => setWorkspaceScreen('create')}
                        onEditWorkspace={(ws) => {
                            setEditingWorkspace(ws);
                            setEditedWorkspaceName(ws.name);
                            setEditedWorkspaceColor(ws.color || PRESET_COLORS[0]);
                        }}
                        onDeleteWorkspace={() => {}}
                        showToast={showToast}
                    />;
        }
    };

    const currentWorkspace = selectedWorkspaceId
        ? workspaces.find(ws => ws.id === selectedWorkspaceId) || null
        : null;

    return (
        <div className={`fixed inset-0 bg-white dark:bg-[#020617] flex overflow-hidden text-gray-900 dark:text-gray-100 transition-colors duration-300 ${isFocusMode ? 'flex-col' : 'flex-row'}`}>
             <Toast message={toastMessage} isVisible={isToastVisible} onClose={() => setIsToastVisible(false)} />
             <Sidebar 
                activeView={mainView} 
                setActiveView={handleSetActiveView} 
                themeMode={themeMode} 
                setThemeMode={setThemeMode} 
                showToast={showToast} 
                user={dashboardUser} 
                onLogout={onLogout} 
                mode={isFocusMode ? 'header' : 'sidebar'}
                unreadCount={unreadCount}
                inboxUnreadCount={inboxUnreadCount}
                onNotificationsClick={() => setNotifOpen(true)}
                currentWorkspaceName={currentWorkspace?.name}
                workspaceOptions={workspaces.map(ws => ({ id: ws.id, name: ws.name, color: ws.color || '#6366f1' }))}
                onSelectWorkspace={(workspaceId) => {
                    setSelectedWorkspaceId(workspaceId);
                    setSelectedAgentId(null);
                    setMainView('workspaces');
                    setWorkspaceScreen('detail');
                }}
             />
                 <div className={`flex-1 flex flex-col overflow-hidden relative ${isFocusMode ? 'pb-16' : ''}`}>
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

             {/* 🚀 Modern Quick Access Menu - Always Visible */}
             <IntegrationQuickAccess />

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
        </div>
    );
};

export default Dashboard;
