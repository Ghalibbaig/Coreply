
import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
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

// Code-split heavy screens
const WorkspacesScreen = lazy(() => import('./WorkspacesScreen'));
const WorkspaceDetailScreen = lazy(() => import('./WorkspaceDetailScreen'));
const AgentBuilderScreen = lazy(() => import('./AgentBuilderScreen'));
const AllAgentsScreen = lazy(() => import('./AllAgentsScreen'));
const UnifiedInboxScreen = lazy(() => import('./UnifiedInboxScreen'));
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

    const fetchDashboardData = useCallback(async () => {
        setIsLoading(true);
        try {
            const { data: workspacesData, error: wsError } = await supabase
                .from('workspaces')
                .select(`id, name, logo_url, brand_color, plan_id, workspace_members!inner(role)`)
                .eq('workspace_members.user_id', user.id);

            if (wsError) throw wsError;

            const workspaceIds = (workspacesData || []).map(w => w.id);
            let agentsData: any[] = [];
            
            if (workspaceIds.length > 0) {
                const { data, error: agentError } = await supabase.from('agents').select('*').in('workspace_id', workspaceIds);
                if (agentError) throw agentError;
                agentsData = data;
            }

            const formattedWorkspaces: Workspace[] = (workspacesData || []).map(ws => ({
                id: ws.id,
                name: ws.name,
                logo: ws.logo_url,
                color: ws.brand_color,
                currentPlanId: ws.plan_id || 'starter',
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
                name, brand_color: color, logo_url: logo, plan_id: 'starter'
            }).select().single();
            if (wsErr) throw wsErr;

            const { error: memErr } = await supabase.from('workspace_members').insert({
                workspace_id: wsData.id, user_id: user.id, role: 'Admin'
            });
            if (memErr) throw memErr;

            showToast("Workspace Launched!");
            setWorkspaceScreen('list');
            fetchDashboardData();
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
            const currentCount = targetWorkspace.agents.length;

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
                brand_color: editedWorkspaceColor 
            }).eq('id', editingWorkspace.id);
            if (error) throw error;
            showToast("Workspace updated!");
            setEditingWorkspace(null);
            fetchDashboardData();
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
            agents: ws.agents.filter(a => a.id !== agentId)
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
            const ws = workspaces.find(w => w.agents.some(a => a.id === agentId));
            const agent = ws?.agents.find(a => a.id === agentId);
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
            const agent = workspaces.find(w => w.id === selectedWorkspaceId)?.agents.find(a => a.id === selectedAgentId);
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
            case 'inbox': return <UnifiedInboxScreen workspaces={workspaces} />;
            case 'agents': return <AllAgentsScreen 
                workspaces={workspaces} 
                onOpenAgent={(id, wsId) => { setSelectedWorkspaceId(wsId); setSelectedAgentId(id); setWorkspaceScreen('builder'); }} 
                showToast={showToast} 
                onNewAgent={(template) => {
                    if (workspaces.length > 0) {
                        handleCreateAgent(workspaces[0].id, template);
                    } else {
                        showToast("Please create a workspace first.");
                        setWorkspaceScreen('create');
                    }
                }} 
            />;
            case 'profile': return <ProfileScreen showToast={showToast} userProfile={{name: dashboardUser.name, avatar: dashboardUser.avatar}} setUserProfile={() => {}} />;
            case 'settings': return <SettingsScreen showToast={showToast} themeMode={themeMode} setThemeMode={setThemeMode} user={dashboardUser} onUpdatePlan={() => {}} />;
            case 'workspaces':
            default:
                return workspaceScreen === 'create' 
                    ? <CreateWorkspaceScreen onBack={() => setWorkspaceScreen('list')} onCreate={handleCreateWorkspace} isLoading={isSubmitting} />
                    : <WorkspacesScreen 
                        workspaces={workspaces} 
                        onOpenWorkspace={(id) => { setSelectedWorkspaceId(id); setWorkspaceScreen('detail'); }} 
                        onNewWorkspace={() => setWorkspaceScreen('create')} 
                        onEditWorkspace={(ws) => { 
                            setEditingWorkspace(ws); 
                            setEditedWorkspaceName(ws.name); 
                            setEditedWorkspaceColor(ws.color || PRESET_COLORS[0]); 
                        }} 
                        onDeleteWorkspace={() => {}} 
                        showToast={showToast} 
                        user={dashboardUser} 
                    />;
        }
    };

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
                onNotificationsClick={() => setNotifOpen(true)}
             />
             <div className="flex-1 flex flex-col overflow-hidden relative">
                <WorkspaceDataProvider workspaceId={selectedWorkspaceId}>
                    <Suspense fallback={<LoadingSpinner message="Loading workspace..." />}>
                        {renderMainContent()}
                    </Suspense>
                </WorkspaceDataProvider>
             </div>

             {editingWorkspace && (
                 <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
                     <div className="bg-white dark:bg-[#0F1115] rounded-[40px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)] w-full max-w-[95vw] sm:max-w-md p-6 sm:p-10 border border-gray-100 dark:border-white/10 animate-in zoom-in-95 pointer-events-auto">
                         <div className="flex justify-between items-center mb-8">
                             <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Settings</h2>
                             <button onClick={() => setEditingWorkspace(null)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"><CloseIcon className="w-6 h-6 text-gray-500" /></button>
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
                                         <button key={c} onClick={() => setEditedWorkspaceColor(c)} className={`w-8 h-8 rounded-full transition-all ${editedWorkspaceColor === c ? 'ring-2 ring-indigo-500 ring-offset-4 ring-offset-white dark:ring-offset-[#0F1115] scale-110' : 'hover:scale-105'}`} style={{ backgroundColor: c }} />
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
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/95 backdrop-blur-2xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-[95vw] sm:max-w-md rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-2 border-red-500/40 p-6 sm:p-10 relative overflow-hidden text-center animate-in zoom-in-95 duration-300">
                        {/* High Contrast Background Decoration */}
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

             {/* 🚀 Modern Quick Access Menu - Always Visible */}
             <IntegrationQuickAccess />

             {/* Notification Center Slide-in Panel */}
             <NotificationCenter
                isOpen={isNotifOpen}
                onClose={() => setNotifOpen(false)}
                notifications={notifications}
                onMarkRead={markRead}
                onClearAll={clearAll}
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
