
import React, { useState, useEffect } from 'react';
import { TeamMember } from '../../../types';
import { PlusIcon } from '../../icons/PlusIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { CloseIcon } from '../../icons/CloseIcon';
import { UsersIcon } from '../../icons/UsersIcon';
import { MessageSquareIcon } from '../../icons/MessageSquareIcon';
import { BotIcon } from '../../icons/BotIcon';
import { PhoneIcon } from '../../icons/PhoneIcon';
import { SettingsIcon } from '../../icons/SettingsIcon';
import { UserIcon } from '../../icons/UserIcon';
import { CopyIcon } from '../../icons/CopyIcon';
import { supabase } from '../../../lib/supabase';
import ChannelsConfigTab from '../settings/ChannelsConfigTab';
import LLMConfigTab from '../settings/LLMConfigTab';
import VoiceSettingsTab from '../settings/VoiceSettingsTab';
import ConfirmDialog from '../../atoms/ConfirmDialog';

type SettingsView = 'general' | 'team' | 'channels' | 'llm' | 'voice';

const isUploadedPhoto = (src?: string) => Boolean(src) && !/ui-avatars\.com|dicebear|api\.dicebear/i.test(src || '');

const BlankAvatar: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400 ring-1 ring-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10 ${className}`} aria-hidden="true">
        <UserIcon className="h-[52%] w-[52%]" strokeWidth={1.75} />
    </span>
);

const getRoleColor = (role: 'Admin' | 'Editor' | 'Viewer' | 'Pending') => {
    switch (role) {
        case 'Admin': return 'bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300';
        case 'Editor': return 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300';
        case 'Viewer': return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300';
        case 'Pending': return 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-800';
        default: return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300';
    }
}

interface SettingsTabProps {
    showToast: (message: string) => void;
    workspaceId?: string;
    initialView?: SettingsView;
    onViewChange?: (view: SettingsView) => void;
    onOpenBilling?: () => void;
}

const SettingsTab: React.FC<SettingsTabProps> = ({ showToast, workspaceId, initialView = 'team', onViewChange, onOpenBilling }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
    const [activeView, setActiveView] = useState<SettingsView>(initialView as SettingsView);
    
    // Invite Modal State
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState<'Admin' | 'Editor' | 'Viewer'>('Viewer');
    const [pendingInvites, setPendingInvites] = useState<{id: string, email: string, role: string}[]>([]);
    const [pendingRemoveMemberId, setPendingRemoveMemberId] = useState<string | null>(null);

    // Edit Role State
    const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
    const [workspaceName, setWorkspaceName] = useState('');
    const [savedWorkspaceName, setSavedWorkspaceName] = useState('');
    const [workspacePlan, setWorkspacePlan] = useState('');
    const [isSavingGeneral, setIsSavingGeneral] = useState(false);

    const fetchData = async () => {
        if (!workspaceId) return;
        setIsLoading(true);
        try {
            // 1. Fetch Members
            const { data: membersData, error: memberError } = await supabase
                .from('workspace_members')
                .select(`
                    user_id,
                    role,
                    profiles:user_id (
                        full_name,
                        email,
                        avatar_url
                    )
                `)
                .eq('workspace_id', workspaceId);

            if (memberError) throw memberError;

            if (membersData) {
                const formattedMembers: TeamMember[] = membersData.map((m: any) => ({
                    id: m.user_id,
                    name: m.profiles?.full_name || 'Unknown User',
                    email: m.profiles?.email || '',
                    avatar: m.profiles?.avatar_url || '',
                    role: m.role
                }));
                setTeamMembers(formattedMembers);
            }

            // 2. Fetch Pending Invites
            const { data: invitesData, error: inviteError } = await supabase
                .from('workspace_invites')
                .select('*')
                .eq('workspace_id', workspaceId)
                .eq('status', 'pending');

            if (!inviteError && invitesData) {
                setPendingInvites(invitesData.map(inv => ({
                    id: inv.id,
                    email: inv.email,
                    role: inv.role
                })));
            }

            const { data: workspaceRow } = await supabase
                .from('workspaces')
                .select('name, plan_id')
                .eq('id', workspaceId)
                .single();
            if (workspaceRow) {
                setWorkspaceName(workspaceRow.name || '');
                setSavedWorkspaceName(workspaceRow.name || '');
                setWorkspacePlan(workspaceRow.plan_id || 'starter');
            }

        } catch (error) {
            console.error("Error fetching team settings:", error);
            showToast("Failed to load team members.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [workspaceId]);

    const handleViewChange = (view: SettingsView) => {
        setActiveView(view);
        onViewChange?.(view);
        // Update URL for deep-linking
        const params = new URLSearchParams(window.location.search);
        params.set('tab', 'settings');
        params.set('view', view);
        window.history.replaceState({}, '', `${window.location.pathname}?${params}`);
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!workspaceId || !inviteEmail) return;

        try {
            const { data: userData } = await supabase.auth.getUser();
            
            const { error } = await supabase
                .from('workspace_invites')
                .insert({
                    workspace_id: workspaceId,
                    email: inviteEmail,
                    role: inviteRole,
                    invited_by: userData.user?.id,
                    status: 'pending'
                });

            if (error) throw error;

            showToast(`Invitation sent to ${inviteEmail}`);
            setInviteEmail('');
            setIsInviteModalOpen(false);
            fetchData(); // Refresh list
        } catch (err: any) {
            console.error(err);
            showToast(err.message || "Failed to send invite");
        }
    };

    const handleRemoveMember = async (id: string) => {
        if (!workspaceId) return;
        try {
            const { error } = await supabase
                .from('workspace_members')
                .delete()
                .eq('workspace_id', workspaceId)
                .eq('user_id', id);

            if (error) throw error;

            setTeamMembers(prev => prev.filter(m => m.id !== id));
            showToast('Team member removed.');
        } catch (err) {
            console.error(err);
            showToast('Failed to remove member.');
        } finally {
            setPendingRemoveMemberId(null);
        }
    };

    const handleCancelInvite = async (inviteId: string) => {
        try {
            const { error } = await supabase
                .from('workspace_invites')
                .delete()
                .eq('id', inviteId);
            
            if (error) throw error;
            
            setPendingInvites(prev => prev.filter(i => i.id !== inviteId));
            showToast("Invitation cancelled.");
        } catch (err) {
            console.error(err);
            showToast("Failed to cancel invite.");
        }
    };

    const handleUpdateRole = async (newRole: 'Admin' | 'Editor' | 'Viewer') => {
        if(!editingMember || !workspaceId) return;
        
        try {
            const { error } = await supabase
                .from('workspace_members')
                .update({ role: newRole })
                .eq('workspace_id', workspaceId)
                .eq('user_id', editingMember.id);

            if (error) throw error;

            setTeamMembers(prev => prev.map(m => m.id === editingMember.id ? { ...m, role: newRole } : m));
            setEditingMember(null);
            showToast(`Role updated for ${editingMember.name}`);
        } catch (err) {
            console.error(err);
            showToast("Failed to update role.");
        }
    };

    const handleSaveGeneral = async () => {
        if (!workspaceId) return;
        const name = workspaceName.trim();
        if (!name) {
            showToast('Workspace name is required.');
            return;
        }
        setIsSavingGeneral(true);
        const { error } = await supabase.from('workspaces').update({ name }).eq('id', workspaceId);
        setIsSavingGeneral(false);
        if (error) {
            showToast('Could not save workspace settings.');
            return;
        }
        setSavedWorkspaceName(name);
        showToast('Workspace settings saved.');
    };

    if (isLoading) {
        return (
             <div className="p-4 sm:p-6 lg:p-8 animate-pulse max-w-4xl mx-auto bg-bg-subtle">
                <div className="space-y-10">
                    <div>
                        <div className="h-7 w-48 bg-gray-200 dark:bg-gray-700 rounded mb-6"></div>
                        <div className="bg-surface border border-border-default rounded-xl p-6 space-y-4">
                            <div className="h-5 w-1/4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                             <div className="h-10 w-full bg-gray-200 dark:bg-gray-700 rounded"></div>
                             <div className="h-5 w-1/4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                             <div className="h-10 w-full bg-gray-200 dark:bg-gray-700 rounded"></div>
                        </div>
                    </div>
                </div>
             </div>
        )
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 relative h-full bg-bg-subtle text-fg-primary">
            {/* Settings Navigation Tabs */}
            <div className="mb-8">
                <div className="flex flex-wrap gap-2 mb-6 border-b border-border-default">
                    {([
                        { id: 'general', label: 'General', Icon: SettingsIcon },
                        { id: 'team', label: 'Team', Icon: UsersIcon },
                        { id: 'channels', label: 'Messaging', Icon: MessageSquareIcon },
                        { id: 'llm', label: 'LLM Models', Icon: BotIcon },
                        { id: 'voice', label: 'Voice', Icon: PhoneIcon },
                    ] as const).map(({ id, label, Icon }) => (
                    <button
                        key={id}
                        onClick={() => handleViewChange(id)}
                        className={`inline-flex items-center gap-2 px-3 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition ${
                            activeView === id
                                ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-fg-secondary hover:text-fg-primary'
                        }`}
                    >
                        <Icon className="h-4 w-4" />
                        {label}
                    </button>
                    ))}
                </div>
            </div>

            {/* Settings Content */}
            <div className="max-w-4xl mx-auto">
                {activeView === 'general' && (
                    <div className="space-y-6">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Workspace configuration</p>
                            <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">General</h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Name, plan, and the ID support uses for this workspace.</p>
                        </div>
                        <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                            <label className="mb-1.5 block text-xs font-semibold text-gray-500" htmlFor="workspaceName">Workspace name</label>
                            <input id="workspaceName" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-primary-400 dark:border-white/10 dark:bg-white/5 dark:text-white" />
                            <div className="mt-4 flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Plan</p>
                                    <p className="text-sm font-semibold capitalize text-gray-800 dark:text-gray-100">{workspacePlan || 'Starter'}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                {onOpenBilling && <button type="button" onClick={onOpenBilling} className="rounded-lg border border-primary-200 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 dark:text-primary-300">View plans</button>}
                                <button type="button" onClick={() => void handleSaveGeneral()} disabled={isSavingGeneral || workspaceName.trim() === savedWorkspaceName} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                                    {isSavingGeneral ? 'Saving…' : 'Save'}
                                </button>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                            <div className="min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Workspace ID</p>
                                <p className="truncate font-mono text-xs text-gray-600 dark:text-gray-300">{workspaceId}</p>
                            </div>
                            <button type="button" onClick={() => { void navigator.clipboard.writeText(workspaceId || ''); showToast('Workspace ID copied'); }} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-500 dark:border-white/10" aria-label="Copy workspace ID">
                                <CopyIcon className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Team Management Tab */}
                {activeView === 'team' && (
                    <div className="space-y-12">
                {/* Team Members */}
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Workspace configuration</p>
                            <h2 className="mt-1 text-2xl font-black mb-1 text-gray-900 dark:text-white">Team Members</h2>
                            <p className="text-gray-500 dark:text-gray-400">Manage team access and invitations for this workspace.</p>
                        </div>
                        <button onClick={() => setIsInviteModalOpen(true)} className="flex items-center gap-2 bg-primary-600 text-white font-semibold px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm shadow-sm">
                            <PlusIcon className="w-5 h-5" />
                            Invite Member
                        </button>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                        <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                            {/* Existing Members */}
                            {teamMembers.map(member => (
                                <li key={member.id} className="p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                    <div className="flex items-center gap-4">
                                        {isUploadedPhoto(member.avatar) ? (
                                            <img src={member.avatar} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200 dark:ring-white/10" />
                                        ) : (
                                            <BlankAvatar />
                                        )}
                                        <div>
                                            <p className="font-semibold text-gray-800 dark:text-gray-100">{member.name}</p>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">{member.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        {editingMember?.id === member.id ? (
                                            <select 
                                                autoFocus
                                                className="text-xs font-semibold px-2 py-1 rounded-full bg-white border border-gray-300 outline-none"
                                                value={member.role}
                                                onChange={(e) => handleUpdateRole(e.target.value as any)}
                                                onBlur={() => setEditingMember(null)}
                                            >
                                                <option value="Admin">Admin</option>
                                                <option value="Editor">Editor</option>
                                                <option value="Viewer">Viewer</option>
                                            </select>
                                        ) : (
                                            <button onClick={() => setEditingMember(member)} className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getRoleColor(member.role)}`}>
                                                {member.role}
                                            </button>
                                        )}
                                        
                                        {/* Don't allow removing yourself blindly, though backend handles it */}
                                        <button onClick={() => setPendingRemoveMemberId(member.id)} className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 dark:hover:bg-red-900/50 transition-colors" title="Remove member"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                </li>
                            ))}
                            
                            {/* Pending Invites */}
                            {pendingInvites.map((invite) => (
                                <li key={invite.id} className="p-4 flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/50 opacity-80">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-gray-400 border-2 border-dashed border-gray-300 dark:border-gray-600">
                                            <span className="text-xs">?</span>
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-500 dark:text-gray-400 italic">Pending Acceptance...</p>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">{invite.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getRoleColor('Pending')}`}>{invite.role}</span>
                                        <button onClick={() => handleCancelInvite(invite.id)} className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 dark:hover:bg-red-900/50 transition-colors" title="Cancel Invite"><CloseIcon className="w-4 h-4" /></button>
                                    </div>
                                </li>
                            ))}
                            
                            {teamMembers.length === 0 && pendingInvites.length === 0 && (
                                <li className="p-8 text-center text-gray-500 dark:text-gray-400">
                                    No team members found. Invite someone to collaborate!
                                </li>
                            )}
                        </ul>
                    </div>
                </div>
            </div>
                )}

                {/* Messaging Channels Tab */}
                {activeView === 'channels' && (
                    <ChannelsConfigTab 
                        workspaceId={workspaceId} 
                        showToast={showToast}
                    />
                )}

                {/* LLM Models Tab */}
                {activeView === 'llm' && (
                    <LLMConfigTab 
                        workspaceId={workspaceId} 
                        showToast={showToast}
                    />
                )}

                {activeView === 'voice' && (
                    <VoiceSettingsTab
                        workspaceId={workspaceId}
                        showToast={showToast}
                    />
                )}
            </div>

            <ConfirmDialog
                isOpen={!!pendingRemoveMemberId}
                title="Remove Team Member"
                message="This member will lose access to the workspace immediately."
                confirmLabel="Remove"
                isDestructive
                onConfirm={() => {
                    if (!pendingRemoveMemberId) return;
                    return handleRemoveMember(pendingRemoveMemberId);
                }}
                onClose={() => setPendingRemoveMemberId(null)}
            />

            {/* Invite Modal */}
            {isInviteModalOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Invite Team Member</h3>
                        <form onSubmit={handleInvite} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email Address</label>
                                <input autoFocus type="email" required value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-primary-500 focus:border-primary-500" placeholder="colleague@company.com" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label>
                                <select value={inviteRole} onChange={e => setInviteRole(e.target.value as any)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm">
                                    <option value="Admin">Admin (Full Access)</option>
                                    <option value="Editor">Editor (Can edit agents)</option>
                                    <option value="Viewer">Viewer (Read only)</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <button type="button" onClick={() => setIsInviteModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                <button type="submit" disabled={!inviteEmail} className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed">Send Invitation</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SettingsTab;
