
import React, { useState, useMemo, useEffect } from 'react';
import { User, UserRole, BillingPlan, AgentTemplate, Announcement, AuditLog, SupportTicket, TemplateIcon } from '../../types';
import { UsersIcon } from '../icons/UsersIcon';
import { CreditCardIcon } from '../icons/CreditCardIcon';
import { BotIcon } from '../icons/BotIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { BarChartIcon } from '../icons/BarChartIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { DollarSignIcon } from '../icons/DollarSignIcon';
import { EditIcon } from '../icons/EditIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { LockIcon } from '../icons/LockIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { DownloadIcon } from '../icons/DownloadIcon';
import { LayoutIcon } from '../icons/LayoutIcon';
import { MegaphoneIcon } from '../icons/MegaphoneIcon';
import { ClipboardListIcon } from '../icons/ClipboardListIcon';
import { LifeBuoyIcon } from '../icons/LifeBuoyIcon';
import { MessageSquareIcon } from '../icons/MessageSquareIcon';
import { FileIcon } from '../icons/FileIcon';
import { PanelLeftCloseIcon } from '../icons/PanelLeftCloseIcon';
import { PanelLeftOpenIcon } from '../icons/PanelLeftOpenIcon';
import { MobileNavigation, SidebarNavItem, type MobileNavigationItem } from '../layouts';
import { supabase } from '../../lib/supabase';

type AdminView = 'dashboard' | 'users' | 'plans' | 'settings' | 'templates' | 'announcements' | 'logs' | 'support' | 'gallery' | 'usage';

interface AdminDashboardProps {
    user: User;
    onLogout: () => void;
    onLoginAs: (user: User) => void;
    showToast: (message: string) => void;
}

// --- Reusable UI Components for Admin ---

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-lg border border-gray-200 dark:border-gray-700 flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center shrink-0">
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"><CloseIcon className="w-5 h-5 text-gray-500" /></button>
                </div>
                <div className="p-6 overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
};

const Badge: React.FC<{ color: string; text: string }> = ({ color, text }) => (
    <span className={`px-2 py-1 text-xs font-semibold rounded-full capitalize ${color}`}>
        {text}
    </span>
);

// --- Custom SVG Charts ---

const SimpleAreaChart: React.FC<{ data: number[]; color: string; height?: number }> = ({ data, color, height = 60 }) => {
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    
    const points = data.map((val, i) => {
        const x = (i / (data.length - 1)) * 100;
        const y = 100 - ((val - min) / range) * 100;
        return `${x},${y}`;
    }).join(' ');

    return (
        <div className="relative w-full overflow-hidden" style={{ height }}>
             <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
                 <defs>
                    <linearGradient id={`grad-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                 </defs>
                 <path d={`M0,100 ${points} 100,100 Z`} fill={`url(#grad-${color})`} />
                 <polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
                 {data.map((val, i) => (
                     <circle key={i} cx={`${(i / (data.length - 1)) * 100}%`} cy={`${100 - ((val - min) / range) * 100}%`} r="3" fill={color} className="opacity-0 hover:opacity-100 transition-opacity cursor-pointer">
                        <title>{val}</title>
                     </circle>
                 ))}
             </svg>
        </div>
    )
};

const SimpleBarChart: React.FC<{ data: number[]; labels: string[] }> = ({ data, labels }) => {
    const max = Math.max(...data);
    return (
        <div className="flex items-end justify-between h-48 gap-2 pt-4">
            {data.map((val, i) => (
                <div key={i} className="flex flex-col items-center gap-2 flex-1 group cursor-pointer">
                    <div className="relative w-full flex justify-end flex-col h-full">
                        <div className="w-full bg-primary-100 dark:bg-primary-900/30 rounded-t-md overflow-hidden relative h-full">
                             <div 
                                className="absolute bottom-0 left-0 right-0 bg-primary-500 rounded-t-md transition-all duration-500 ease-out group-hover:bg-primary-400"
                                style={{ height: `${max > 0 ? (val / max) * 100 : 0}%` }}
                             />
                        </div>
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                            {val}
                        </div>
                    </div>
                    <span className="text-xs text-gray-400 font-medium">{labels[i]}</span>
                </div>
            ))}
        </div>
    )
}

// --- Main Admin Components ---

const StatCard: React.FC<{ title: string; value: string; icon: React.FC<any>; trend?: string; trendUp?: boolean; chartData?: number[] }> = ({ title, value, icon: Icon, trend, trendUp, chartData }) => (
    <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col justify-between h-full hover:shadow-md transition-shadow">
        <div className="flex justify-between items-start mb-4">
            <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{value}</h3>
            </div>
            <div className="w-10 h-10 bg-primary-50 dark:bg-primary-900/30 rounded-lg flex items-center justify-center text-primary-600 dark:text-primary-400">
                <Icon className="w-5 h-5" />
            </div>
        </div>
        {chartData && (
            <div className="mb-2">
                <SimpleAreaChart data={chartData} color={trendUp ? '#10b981' : '#6366f1'} height={40} />
            </div>
        )}
        {trend && (
             <div className={`text-xs font-medium flex items-center gap-1 ${trendUp ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
                {trendUp ? '↑' : '↓'} {trend} <span className="text-gray-400 font-normal">vs last month</span>
            </div>
        )}
    </div>
);

const getRoleColor = (role: UserRole) => {
    switch (role) {
        case 'admin': return 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300';
        case 'agency': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300';
        case 'influencer': return 'bg-pink-100 text-pink-700 dark:bg-pink-900/50 dark:text-pink-300';
        case 'user':
        default: return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
    }
};

const getPlanColor = (planId: string | null) => {
    switch (planId) {
        case 'agency': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300';
        case 'pro': return 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300';
        case 'starter': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300';
        default: return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
    }
}

// ─── WorkspaceUsageView ───────────────────────────────────────────────────────
// Admin view: per-workspace usage for the current billing period
interface WorkspaceUsageRow {
    workspace_id: string;
    workspace_name: string;
    plan_id: string;
    messages_used: number;
    voice_minutes_used: number;
    api_calls_used: number;
    agents_count: number;
    period_start: string;
    max_messages: number;
    max_voice_minutes: number;
    max_agents: number;
}

const UsageMiniBar: React.FC<{ used: number; max: number; color: string }> = ({ used, max, color }) => {
    const unlimited = max === -1;
    const pct = unlimited ? 0 : Math.min((used / Math.max(max, 1)) * 100, 100);
    const danger  = !unlimited && pct >= 90;
    const warning = !unlimited && pct >= 70;
    return (
        <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                    className={`h-full rounded-full transition-all ${danger ? 'bg-red-500' : warning ? 'bg-yellow-400' : color}`}
                    style={{ width: unlimited ? '0%' : `${pct}%` }}
                />
            </div>
            <span className={`text-[10px] font-bold w-8 text-right ${danger ? 'text-red-500' : warning ? 'text-yellow-500' : 'text-gray-500 dark:text-gray-400'}`}>
                {unlimited ? '∞' : `${Math.round(pct)}%`}
            </span>
        </div>
    );
};

const WorkspaceUsageView: React.FC<{ showToast: (m: string) => void }> = ({ showToast }) => {
    const [rows, setRows] = React.useState<WorkspaceUsageRow[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [search, setSearch] = React.useState('');

    React.useEffect(() => {
        const load = async () => {
            setLoading(true);
            const { data, error } = await supabase.rpc('get_all_workspaces_usage');
            if (error) {
                showToast('Failed to load usage data');
            } else {
                setRows((data as WorkspaceUsageRow[]) || []);
            }
            setLoading(false);
        };
        load();
    }, []);

    const filtered = rows.filter(r =>
        r.workspace_name.toLowerCase().includes(search.toLowerCase()) ||
        r.plan_id.toLowerCase().includes(search.toLowerCase())
    );

    const period = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

    return (
        <div className="space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Usage Monitor</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Per-workspace API & message usage — billing period: <strong>{period}</strong></p>
                </div>
                <div className="relative w-full md:w-72 shrink-0">
                    <input
                        type="text"
                        placeholder="Search workspace or plan..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm outline-none focus:ring-2 focus:ring-primary-500"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                </div>
            </div>

            {/* Summary cards */}
            {!loading && rows.length > 0 && (() => {
                const totalMsg  = rows.reduce((s, r) => s + r.messages_used, 0);
                const totalVoice = rows.reduce((s, r) => s + r.voice_minutes_used, 0);
                const totalApi  = rows.reduce((s, r) => s + r.api_calls_used, 0);
                const nearLimit = rows.filter(r => r.max_messages > 0 && (r.messages_used / r.max_messages) >= 0.8).length;
                return (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                            { label: 'Total Messages', value: totalMsg.toLocaleString(), color: 'text-primary-600', bg: 'bg-primary-50 dark:bg-primary-900/20' },
                            { label: 'Voice Minutes', value: totalVoice.toLocaleString(), color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
                            { label: 'API Calls', value: totalApi.toLocaleString(), color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' },
                            { label: 'Near Limit', value: `${nearLimit} workspace${nearLimit !== 1 ? 's' : ''}`, color: nearLimit > 0 ? 'text-red-600' : 'text-green-600', bg: nearLimit > 0 ? 'bg-red-50 dark:bg-red-900/20' : 'bg-green-50 dark:bg-green-900/20' },
                        ].map(c => (
                            <div key={c.label} className={`${c.bg} rounded-xl p-4`}>
                                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">{c.label}</p>
                                <p className={`text-2xl font-extrabold ${c.color}`}>{c.value}</p>
                            </div>
                        ))}
                    </div>
                );
            })()}

            {/* Table */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-500 uppercase bg-gray-50 dark:bg-gray-700/50">
                            <tr>
                                <th className="px-5 py-3">Workspace</th>
                                <th className="px-5 py-3">Plan</th>
                                <th className="px-5 py-3">Agents</th>
                                <th className="px-5 py-3 min-w-[160px]">Messages</th>
                                <th className="px-5 py-3 min-w-[140px]">Voice Minutes</th>
                                <th className="px-5 py-3 min-w-[140px]">API Calls</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                            {loading ? (
                                Array.from({ length: 6 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 6 }).map((__, j) => (
                                            <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : filtered.length === 0 ? (
                                <tr><td colSpan={6} className="px-5 py-12 text-center text-gray-400">No workspaces found</td></tr>
                            ) : filtered.map(r => {
                                const msgPct  = r.max_messages > 0 ? r.messages_used / r.max_messages : 0;
                                const rowBg   = msgPct >= 0.9 ? 'bg-red-50/30 dark:bg-red-900/10' : msgPct >= 0.7 ? 'bg-yellow-50/30 dark:bg-yellow-900/10' : '';
                                return (
                                    <tr key={r.workspace_id} className={`hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors ${rowBg}`}>
                                        <td className="px-5 py-3 font-semibold text-gray-900 dark:text-white">{r.workspace_name}</td>
                                        <td className="px-5 py-3">
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${getPlanColor(r.plan_id)}`}>{r.plan_id}</span>
                                        </td>
                                        <td className="px-5 py-3">
                                            <span className={`font-semibold ${r.max_agents > 0 && Number(r.agents_count) >= r.max_agents ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
                                                {r.agents_count} / {r.max_agents === -1 ? '∞' : r.max_agents}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="text-xs text-gray-500 mb-0.5">{r.messages_used.toLocaleString()} / {r.max_messages === -1 ? '∞' : r.max_messages.toLocaleString()}</div>
                                            <UsageMiniBar used={r.messages_used} max={r.max_messages} color="bg-primary-500" />
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="text-xs text-gray-500 mb-0.5">{r.voice_minutes_used} / {r.max_voice_minutes === -1 ? '∞' : r.max_voice_minutes} min</div>
                                            <UsageMiniBar used={r.voice_minutes_used} max={r.max_voice_minutes} color="bg-blue-500" />
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="text-xs text-gray-500 mb-0.5">{r.api_calls_used.toLocaleString()}</div>
                                            <UsageMiniBar used={r.api_calls_used} max={-1} color="bg-purple-500" />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
// ─────────────────────────────────────────────────────────────────────────────

const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onLogout, onLoginAs, showToast }) => {
    const [activeView, setActiveView] = useState<AdminView>('dashboard');
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    
    // Stats State
    const [stats, setStats] = useState({
        totalUsers: 0,
        activeAgents: 0,
        totalRevenue: 0,
        mrr: 0
    });

    // Gallery State
    const [avatarGallery, setAvatarGallery] = useState<{id: string; url: string; name: string}[]>([]);
    const [newAvatarUrl, setNewAvatarUrl] = useState('');
    const [newAvatarName, setNewAvatarName] = useState('');
    const [isAddingAvatar, setIsAddingAvatar] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [uploadProgress, setUploadProgress] = useState('');
    const adminAvatarRef = React.useRef<HTMLInputElement>(null);
    
    // Users State
    const [users, setUsers] = useState<User[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<'edit' | 'create'>('edit');
    
    // Plans State
    const [plans, setPlans] = useState<BillingPlan[]>([]);
    const [editingPlan, setEditingPlan] = useState<BillingPlan | null>(null);
    const [isEditPlanModalOpen, setIsEditPlanModalOpen] = useState(false);

    // Templates State
    const [templates, setTemplates] = useState<AgentTemplate[]>([]);
    const [editingTemplate, setEditingTemplate] = useState<AgentTemplate | null>(null);
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

    // Announcements State
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
    const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);

    // Logs State
    const [logs, setLogs] = useState<AuditLog[]>([]);

    // Support State
    const [tickets, setTickets] = useState<SupportTicket[]>([]);

    // Settings State
    const [platformSettings, setPlatformSettings] = useState({
        maintenanceMode: false,
        allowSignups: true,
        requireEmailVerification: true,
        platformName: 'Coreply AI',
    });

    // --- Data Fetching ---
    const fetchData = async () => {
        setIsLoading(true);
        try {
            // Plans
            const { data: plansData } = await supabase.from('billing_plans').select('*');
            if (plansData) {
                setPlans(plansData.map(p => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    features: p.features || [],
                    isCurrent: false,
                    cta: p.cta
                })));
            }

            // Users
            const { data: usersData, error: usersError } = await supabase.from('profiles').select('*');
            if (usersError) {
                console.error("Error fetching users:", JSON.stringify(usersError));
                showToast("Failed to fetch users.");
            }
            
            if (usersData) {
                const mappedUsers = usersData.map(u => ({
                    id: u.id,
                    name: u.full_name || 'Unknown',
                    email: u.email || 'No Email',
                    avatar: u.avatar_url,
                    role: u.role as UserRole,
                    planId: u.plan_id,
                    joinDate: u.created_at || u.updated_at || new Date().toISOString()
                }));
                
                // Client-side sort: Newest first
                mappedUsers.sort((a, b) => new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime());
                setUsers(mappedUsers);

                // Calculate Real Stats
                const { count: agentCount } = await supabase.from('agents').select('*', { count: 'exact', head: true });
                
                let revenue = 0;
                mappedUsers.forEach(u => {
                    const plan = plansData?.find(p => p.id === u.planId);
                    if (plan) {
                        const price = parseFloat(plan.price.replace(/[^0-9.]/g, '')) || 0;
                        revenue += price;
                    }
                });

                setStats({
                    totalUsers: mappedUsers.length,
                    activeAgents: agentCount || 0,
                    totalRevenue: revenue * 12, // Estimate annual for "Total Revenue" label
                    mrr: revenue
                });
            }

            // Templates
            const { data: templatesData } = await supabase.from('agent_templates').select('*');
            if (templatesData) {
                setTemplates(templatesData.map(t => ({
                    id: t.id,
                    name: t.name,
                    description: t.description,
                    category: t.category as any,
                    icon: t.icon as any
                })));
            }

            // Announcements
            const { data: announcementsData } = await supabase.from('announcements').select('*');
            if (announcementsData) {
                setAnnouncements(announcementsData.map(a => ({
                    id: a.id,
                    title: a.title,
                    message: a.message,
                    type: a.type as any,
                    active: a.active,
                    date: new Date(a.created_at || Date.now()).toLocaleDateString()
                })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
            }

            // Logs
            const { data: logsData } = await supabase.from('audit_logs').select('*').limit(50);
            if (logsData) {
                setLogs(logsData.map(l => ({
                    id: l.id,
                    userId: l.user_id,
                    userName: l.user_name || 'System',
                    action: l.action,
                    details: l.details,
                    timestamp: new Date(l.created_at || Date.now()).toLocaleString()
                })).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
            }

            // Tickets
            const { data: ticketsData } = await supabase.from('support_tickets').select('*, profiles(full_name, email)');
            if (ticketsData) {
                setTickets(ticketsData.map(t => ({
                    id: t.id,
                    userId: t.user_id,
                    // @ts-ignore
                    userName: t.profiles?.full_name || 'User',
                    // @ts-ignore
                    userEmail: t.profiles?.email || 'Unknown',
                    subject: t.subject,
                    message: t.message,
                    status: t.status as any,
                    date: new Date(t.created_at || Date.now()).toLocaleDateString()
                })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
            }

            // Avatar Gallery
            const { data: galleryData } = await supabase.from('avatar_gallery').select('*');
            if (galleryData) {
                setAvatarGallery(galleryData.map(g => ({ id: g.id, url: g.url, name: g.name })));
            }

        } catch (error) {
            console.error("Failed to fetch admin data", error);
            showToast("Failed to load some data. Check console.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const filteredUsers = useMemo(() => {
        return users
            .filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase()))
            .filter(u => roleFilter === 'all' || u.role === roleFilter);
    }, [users, searchTerm, roleFilter]);

    // Handlers
    const handleAddUserClick = () => {
        setEditingUser({
            id: '',
            name: '',
            email: '',
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Date.now()}`,
            role: 'user',
            planId: 'starter',
            joinDate: new Date().toISOString(),
        } as User);
        setModalMode('create');
        setIsEditUserModalOpen(true);
    };

    const handleEditUser = (userToEdit: User) => {
        setEditingUser(userToEdit);
        setModalMode('edit');
        setIsEditUserModalOpen(true);
    };

    const handleSaveUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingUser) {
            try {
                if (modalMode === 'edit') {
                    // Update existing
                    const { error } = await supabase.from('profiles').update({
                        full_name: editingUser.name,
                        role: editingUser.role,
                        plan_id: editingUser.planId
                    }).eq('id', editingUser.id);

                    if (error) throw error;
                    setUsers(prev => prev.map(u => u.id === editingUser.id ? editingUser : u));
                    showToast(`User "${editingUser.name}" updated!`);
                } else {
                    // Create new user simulation (since real auth creation requires admin api)
                    const newId = `user-${Date.now()}`;
                    const newUser = { ...editingUser, id: newId };
                    
                    const { error } = await supabase.from('profiles').insert({
                        id: newId,
                        full_name: newUser.name,
                        email: newUser.email,
                        role: newUser.role,
                        plan_id: newUser.planId,
                        avatar_url: newUser.avatar,
                        updated_at: new Date().toISOString()
                    });
                    
                    if (error) throw error;
                    setUsers(prev => [newUser, ...prev]);
                    showToast(`User "${newUser.name}" added (Profile only).`);
                }

                setIsEditUserModalOpen(false);
            } catch (err: any) {
                console.error(err);
                showToast(`Failed: ${err.message}`);
            }
        }
    };
    
    const handleSuspendUser = async (userToDelete: User) => {
        if (userToDelete.id === user.id) {
            showToast("You cannot delete your own admin account.");
            return;
        }
        if(window.confirm(`Are you sure you want to delete/suspend ${userToDelete.name}?`)) {
             const { error } = await supabase.from('profiles').delete().eq('id', userToDelete.id);
             if(!error) {
                 setUsers(prev => prev.filter(u => u.id !== userToDelete.id));
                 showToast("User deleted.");
             } else {
                 showToast("Failed to delete user.");
             }
        }
    };
    
    const handleExportUsers = () => {
        const headers = ['ID', 'Name', 'Email', 'Role', 'Plan', 'Join Date'];
        const csvContent = [
            headers.join(','),
            ...users.map(u => [u.id, `"${u.name}"`, u.email, u.role, u.planId, u.joinDate].join(','))
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `users_export_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        showToast('User list exported!');
    };

    const handleAddPlanClick = () => {
        setEditingPlan({
            id: `plan-${Date.now()}`,
            name: '',
            price: '',
            features: [],
            isCurrent: false,
            cta: 'Choose Plan'
        });
        setModalMode('create');
        setIsEditPlanModalOpen(true);
    }
    
    const handleEditPlan = (plan: BillingPlan) => {
        setEditingPlan(plan);
        setModalMode('edit');
        setIsEditPlanModalOpen(true);
    }
    
    const handleSavePlan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingPlan) {
            try {
                const { error } = await supabase.from('billing_plans').upsert({
                    id: editingPlan.id,
                    name: editingPlan.name,
                    price: editingPlan.price,
                    features: editingPlan.features,
                    cta: editingPlan.cta
                });
                if (error) throw error;
                fetchData();
                showToast(`Plan saved!`);
                setIsEditPlanModalOpen(false);
            } catch (err) {
                console.error(err);
                showToast("Failed to save plan.");
            }
        }
    }

    const handleSaveTemplate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingTemplate) {
            try {
                const { error } = await supabase.from('agent_templates').upsert({
                    id: editingTemplate.id.length < 10 ? undefined : editingTemplate.id,
                    name: editingTemplate.name,
                    description: editingTemplate.description,
                    category: editingTemplate.category,
                    icon: editingTemplate.icon
                });
                if (error) throw error;
                fetchData();
                showToast(`Template saved!`);
                setIsTemplateModalOpen(false);
            } catch (err) {
                console.error(err);
                showToast("Failed to save template.");
            }
        }
    };

    const handleDeleteTemplate = async (id: string) => {
        if(window.confirm("Delete template?")) {
            await supabase.from('agent_templates').delete().eq('id', id);
            setTemplates(prev => prev.filter(t => t.id !== id));
            showToast('Template deleted');
        }
    };

    const handleSaveAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingAnnouncement) {
            try {
                const { error } = await supabase.from('announcements').upsert({
                    id: editingAnnouncement.id.includes('ann-') ? undefined : editingAnnouncement.id,
                    title: editingAnnouncement.title,
                    message: editingAnnouncement.message,
                    type: editingAnnouncement.type,
                    active: editingAnnouncement.active
                });
                if (error) throw error;
                fetchData();
                showToast('Announcement posted!');
                setIsAnnouncementModalOpen(false);
            } catch (err) {
                console.error(err);
                showToast("Failed to save announcement");
            }
        }
    };

    const handleToggleAnnouncement = async (id: string) => {
        const ann = announcements.find(a => a.id === id);
        if (ann) {
            await supabase.from('announcements').update({ active: !ann.active }).eq('id', id);
            setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, active: !a.active } : a));
            showToast('Announcement status updated');
        }
    };

    const handleResolveTicket = async (id: string) => {
        await supabase.from('support_tickets').update({ status: 'resolved' }).eq('id', id);
        setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'resolved' } : t));
        showToast('Ticket marked as resolved');
    };

    const renderContent = () => {
        if (isLoading) {
            return <div className="flex justify-center p-20"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div></div>;
        }

        switch (activeView) {
            case 'users':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        {users.length === 1 && (
                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-4 rounded-xl flex items-center gap-3">
                                <AlertTriangleIcon className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                                <div>
                                    <h4 className="font-bold text-yellow-800 dark:text-yellow-200 text-sm">Missing Users?</h4>
                                    <p className="text-xs text-yellow-700 dark:text-yellow-300">You are likely blocked by Row Level Security (RLS) policies. Run the <code>fix_missing_users_rls.sql</code> script in your Supabase SQL Editor.</p>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col md:flex-row gap-4 justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                            <div className="relative w-full md:w-auto flex-grow max-w-md">
                                <SearchIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-primary-400 transition-colors" />
                                <input
                                    type="text"
                                    placeholder="Search users by name or email..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg pl-9 pr-4 py-2 text-sm focus:ring-primary-500 focus:border-primary-500"
                                />
                            </div>
                            <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-900 rounded-lg shrink-0">
                                {(['all', 'user', 'agency', 'influencer', 'admin'] as const).map(role => (
                                     <button key={role} onClick={() => setRoleFilter(role)} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all capitalize ${roleFilter === role ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>
                                        {role}
                                    </button>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={handleExportUsers} className="bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors flex items-center gap-2">
                                    <DownloadIcon className="w-4 h-4" /> Export
                                </button>
                                <button onClick={handleAddUserClick} className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors flex items-center gap-2">
                                    <PlusIcon className="w-4 h-4" /> Add User
                                </button>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-400">
                                        <tr>
                                            <th scope="col" className="px-6 py-3">User</th>
                                            <th scope="col" className="px-6 py-3">Role</th>
                                            <th scope="col" className="px-6 py-3">Plan</th>
                                            <th scope="col" className="px-6 py-3">Join Date</th>
                                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {filteredUsers.map(u => (
                                            <tr key={u.id} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors group">
                                                <td className="px-6 py-4 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                                                    <div className="flex items-center gap-3">
                                                        <img src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-600" />
                                                        <div>
                                                            <div className="font-bold">{u.name}</div>
                                                            <div className="text-gray-500 dark:text-gray-400 text-xs">{u.email}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4"><Badge color={getRoleColor(u.role)} text={u.role} /></td>
                                                <td className="px-6 py-4"><Badge color={getPlanColor(u.planId)} text={u.planId || 'None'} /></td>
                                                <td className="px-6 py-4">{new Date(u.joinDate).toLocaleDateString()}</td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button onClick={() => onLoginAs(u)} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors" title="Login as User">
                                                            <LockIcon className="w-4 h-4" />
                                                        </button>
                                                        <button onClick={() => handleEditUser(u)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors" title="Edit User">
                                                            <EditIcon className="w-4 h-4" />
                                                        </button>
                                                        <button onClick={() => handleSuspendUser(u)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors" title="Suspend User">
                                                            <TrashIcon className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        
                        {/* Edit/Create User Modal */}
                         <Modal isOpen={isEditUserModalOpen} onClose={() => setIsEditUserModalOpen(false)} title={modalMode === 'create' ? 'Create User' : 'Edit User'}>
                            <form onSubmit={handleSaveUser} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                                    <input type="text" value={editingUser?.name || ''} onChange={e => setEditingUser(prev => prev ? {...prev, name: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                {modalMode === 'edit' ? (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                        <input type="email" value={editingUser?.email || ''} readOnly className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-sm cursor-not-allowed" />
                                    </div>
                                ) : (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                        <input type="email" value={editingUser?.email || ''} onChange={e => setEditingUser(prev => prev ? {...prev, email: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                    </div>
                                )}
                                <div className="grid grid-cols-2 gap-4">
                                     <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
                                        <select 
                                            value={editingUser?.role || 'user'} 
                                            onChange={e => setEditingUser(prev => prev ? {...prev, role: e.target.value as UserRole} : null)} 
                                            className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                            disabled={editingUser?.id === user.id}
                                        >
                                            <option value="user">User</option>
                                            <option value="agency">Agency</option>
                                            <option value="influencer">Influencer</option>
                                            <option value="admin">Admin</option>
                                        </select>
                                        {editingUser?.id === user.id && <p className="text-[10px] text-red-500 mt-1">You cannot change your own role.</p>}
                                    </div>
                                     <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Plan</label>
                                        <select value={editingUser?.planId || ''} onChange={e => setEditingUser(prev => prev ? {...prev, planId: e.target.value || null} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm">
                                            <option value="">None</option>
                                            <option value="starter">Starter</option>
                                            <option value="pro">Pro</option>
                                            <option value="agency">Agency</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="pt-4 flex justify-end gap-2">
                                    <button type="button" onClick={() => setIsEditUserModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                    <button type="submit" className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">{modalMode === 'create' ? 'Create User' : 'Save Changes'}</button>
                                </div>
                            </form>
                        </Modal>
                    </div>
                );
            case 'plans':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                         <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Subscription Plans</h2>
                                <p className="text-gray-500 dark:text-gray-400 text-sm">Manage pricing tiers and features.</p>
                            </div>
                             <button onClick={handleAddPlanClick} className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors flex items-center gap-2">
                                <PlusIcon className="w-4 h-4" /> Add Plan
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {plans.map(plan => (
                                <div key={plan.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 flex flex-col">
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="font-bold text-lg">{plan.name}</h3>
                                        <button onClick={() => handleEditPlan(plan)} className="text-gray-400 hover:text-primary-600"><EditIcon className="w-4 h-4" /></button>
                                    </div>
                                    <div className="text-3xl font-bold mb-6">{plan.price}<span className="text-sm font-normal text-gray-500">/mo</span></div>
                                    <ul className="space-y-3 flex-grow mb-6">
                                        {plan.features.map((feature, i) => (
                                            <li key={i} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                                                <CheckCircleIcon className="w-4 h-4 text-green-500 shrink-0" />
                                                {feature}
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="text-center text-xs text-gray-400">ID: {plan.id}</div>
                                </div>
                            ))}
                        </div>
                        
                         {/* Edit/Create Plan Modal */}
                        <Modal isOpen={isEditPlanModalOpen} onClose={() => setIsEditPlanModalOpen(false)} title={modalMode === 'create' ? 'Create Plan' : 'Edit Plan'}>
                            <form onSubmit={handleSavePlan} className="space-y-4">
                                 <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Plan Name</label>
                                    <input type="text" value={editingPlan?.name || ''} onChange={e => setEditingPlan(prev => prev ? {...prev, name: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Price (Display)</label>
                                    <input type="text" value={editingPlan?.price || ''} onChange={e => setEditingPlan(prev => prev ? {...prev, price: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                <div>
                                     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Features (comma separated)</label>
                                     <textarea 
                                        rows={4}
                                        value={editingPlan?.features.join(', ') || ''} 
                                        onChange={e => setEditingPlan(prev => prev ? {...prev, features: e.target.value.split(',').map(s => s.trim())} : null)} 
                                        className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" 
                                     />
                                </div>
                                 <div className="pt-4 flex justify-end gap-2">
                                    <button type="button" onClick={() => setIsEditPlanModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                    <button type="submit" className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">{modalMode === 'create' ? 'Create Plan' : 'Save Plan'}</button>
                                </div>
                            </form>
                        </Modal>
                    </div>
                );
            case 'templates':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Agent Templates</h2>
                                <p className="text-gray-500 dark:text-gray-400 text-sm">Manage starter templates for your users.</p>
                            </div>
                             <button onClick={() => { setEditingTemplate({ id: '', name: '', description: '', category: 'Custom', icon: 'internal' }); setModalMode('create'); setIsTemplateModalOpen(true); }} className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors flex items-center gap-2">
                                <PlusIcon className="w-4 h-4" /> New Template
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {templates.map(template => (
                                <div key={template.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 flex flex-col hover:border-primary-500 dark:hover:border-primary-500 transition-colors">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-10 h-10 bg-primary-50 dark:bg-primary-900/30 rounded-lg flex items-center justify-center text-primary-600 dark:text-primary-400">
                                            {template.icon === 'support' ? <MessageSquareIcon className="w-5 h-5" /> : template.icon === 'sales' ? <BotIcon className="w-5 h-5" /> : <FileIcon className="w-5 h-5" />}
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900 dark:text-white">{template.name}</h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">{template.category}</p>
                                        </div>
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 flex-grow">{template.description}</p>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setEditingTemplate(template); setModalMode('edit'); setIsTemplateModalOpen(true); }} className="p-2 text-gray-400 hover:text-primary-600 bg-gray-50 dark:bg-gray-700/50 rounded-lg transition-colors"><EditIcon className="w-4 h-4" /></button>
                                        <button onClick={() => handleDeleteTemplate(template.id)} className="p-2 text-gray-400 hover:text-red-600 bg-gray-50 dark:bg-gray-700/50 rounded-lg transition-colors"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <Modal isOpen={isTemplateModalOpen} onClose={() => setIsTemplateModalOpen(false)} title={modalMode === 'create' ? 'Create Template' : 'Edit Template'}>
                             <form onSubmit={handleSaveTemplate} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                                    <input type="text" value={editingTemplate?.name || ''} onChange={e => setEditingTemplate(prev => prev ? {...prev, name: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                                    <textarea rows={3} value={editingTemplate?.description || ''} onChange={e => setEditingTemplate(prev => prev ? {...prev, description: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category</label>
                                    <select value={editingTemplate?.category || 'Custom'} onChange={e => setEditingTemplate(prev => prev ? {...prev, category: e.target.value as any} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm">
                                        <option value="Customer Support">Customer Support</option>
                                        <option value="Sales & Marketing">Sales & Marketing</option>
                                        <option value="Internal Tools">Internal Tools</option>
                                        <option value="Custom">Custom</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Icon</label>
                                    <div className="flex gap-4">
                                        {(['support', 'sales', 'internal'] as TemplateIcon[]).map(icon => (
                                            <button type="button" key={icon} onClick={() => setEditingTemplate(prev => prev ? {...prev, icon} : null)} className={`p-3 rounded-lg border ${editingTemplate?.icon === icon ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
                                                {icon === 'support' ? <MessageSquareIcon className="w-5 h-5" /> : icon === 'sales' ? <BotIcon className="w-5 h-5" /> : <FileIcon className="w-5 h-5" />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="pt-4 flex justify-end gap-2">
                                    <button type="button" onClick={() => setIsTemplateModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                    <button type="submit" className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">Save Template</button>
                                </div>
                             </form>
                        </Modal>
                    </div>
                );
            case 'announcements':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Global Announcements</h2>
                                <p className="text-gray-500 dark:text-gray-400 text-sm">Broadcast messages to all users on their dashboards.</p>
                            </div>
                             <button onClick={() => { setEditingAnnouncement({ id: '', title: '', message: '', type: 'info', active: true, date: new Date().toISOString().split('T')[0] }); setModalMode('create'); setIsAnnouncementModalOpen(true); }} className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors flex items-center gap-2">
                                <PlusIcon className="w-4 h-4" /> New Announcement
                            </button>
                        </div>
                        
                        <div className="space-y-4">
                            {announcements.map(ann => (
                                <div key={ann.id} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${ann.type === 'warning' ? 'bg-orange-100 text-orange-600' : ann.type === 'success' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                                            <MegaphoneIcon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-bold text-gray-900 dark:text-white">{ann.title}</h4>
                                                {!ann.active && <span className="text-[10px] bg-gray-200 dark:bg-gray-700 text-gray-500 px-2 py-0.5 rounded-full font-bold uppercase">Inactive</span>}
                                            </div>
                                            <p className="text-sm text-gray-600 dark:text-gray-300">{ann.message}</p>
                                            <p className="text-xs text-gray-400 mt-1">Posted on {ann.date}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                         <button onClick={() => handleToggleAnnouncement(ann.id)} className={`text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${ann.active ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}>
                                            {ann.active ? 'Deactivate' : 'Activate'}
                                        </button>
                                        <button onClick={() => { setEditingAnnouncement(ann); setModalMode('edit'); setIsAnnouncementModalOpen(true); }} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg">
                                            <EditIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                         <Modal isOpen={isAnnouncementModalOpen} onClose={() => setIsAnnouncementModalOpen(false)} title={modalMode === 'create' ? 'New Announcement' : 'Edit Announcement'}>
                             <form onSubmit={handleSaveAnnouncement} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
                                    <input type="text" value={editingAnnouncement?.title || ''} onChange={e => setEditingAnnouncement(prev => prev ? {...prev, title: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                 <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Message</label>
                                    <textarea rows={3} value={editingAnnouncement?.message || ''} onChange={e => setEditingAnnouncement(prev => prev ? {...prev, message: e.target.value} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
                                    <select value={editingAnnouncement?.type || 'info'} onChange={e => setEditingAnnouncement(prev => prev ? {...prev, type: e.target.value as any} : null)} className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-sm">
                                        <option value="info">Info (Blue)</option>
                                        <option value="warning">Warning (Orange)</option>
                                        <option value="success">Success (Green)</option>
                                    </select>
                                </div>
                                <div className="pt-4 flex justify-end gap-2">
                                    <button type="button" onClick={() => setIsAnnouncementModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                    <button type="submit" className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">Post Announcement</button>
                                </div>
                             </form>
                        </Modal>
                    </div>
                );
            case 'logs':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Audit Logs</h2>
                            <p className="text-gray-500 dark:text-gray-400 text-sm">Track critical actions performed by users and system events.</p>
                        </div>
                        
                        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-400">
                                        <tr>
                                            <th className="px-6 py-3">Timestamp</th>
                                            <th className="px-6 py-3">User</th>
                                            <th className="px-6 py-3">Action</th>
                                            <th className="px-6 py-3">Details</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {logs.map(log => (
                                            <tr key={log.id} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                                <td className="px-6 py-4 font-mono text-xs">{log.timestamp}</td>
                                                <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{log.userName} <span className="text-gray-400 font-normal text-xs">({log.userId?.slice(0,8)})</span></td>
                                                <td className="px-6 py-4"><Badge color="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300" text={log.action} /></td>
                                                <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{log.details}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            case 'support':
                return (
                     <div className="space-y-6 animate-in fade-in duration-300">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Support Inbox</h2>
                            <p className="text-gray-500 dark:text-gray-400 text-sm">Manage help requests from platform users.</p>
                        </div>
                        
                        <div className="space-y-4">
                            {tickets.map(ticket => (
                                <div key={ticket.id} className={`bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm border ${ticket.status === 'resolved' ? 'border-gray-200 dark:border-gray-700 opacity-75' : 'border-primary-200 dark:border-primary-900 ring-1 ring-primary-100 dark:ring-primary-900/50'}`}>
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${ticket.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{ticket.status}</span>
                                            <span className="text-xs text-gray-400">{ticket.date}</span>
                                        </div>
                                        {ticket.status !== 'resolved' && (
                                            <button onClick={() => handleResolveTicket(ticket.id)} className="text-xs bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 px-3 py-1 rounded hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors flex items-center gap-1">
                                                <CheckCircleIcon className="w-3 h-3 text-green-600" /> Mark Resolved
                                            </button>
                                        )}
                                    </div>
                                    <h4 className="font-bold text-lg text-gray-900 dark:text-white mb-1">{ticket.subject}</h4>
                                    <p className="text-gray-600 dark:text-gray-300 text-sm mb-4">{ticket.message}</p>
                                    <div className="flex items-center gap-2 text-xs text-gray-500 border-t border-gray-100 dark:border-gray-700 pt-3">
                                        <span className="font-semibold">{ticket.userName}</span>
                                        <span>&bull;</span>
                                        <span>{ticket.userEmail}</span>
                                    </div>
                                </div>
                            ))}
                             {tickets.length === 0 && <div className="text-center py-10 text-gray-500">No support tickets found.</div>}
                        </div>
                    </div>
                );
            case 'gallery':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Avatar Gallery</h2>
                                <p className="text-gray-500 dark:text-gray-400 text-sm">Manage avatars available in the builder panel and for users.</p>
                            </div>
                            <button onClick={() => setIsAddingAvatar(true)} className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium shadow-lg">
                                <PlusIcon className="w-4 h-4" /> Add Avatar
                            </button>
                        </div>

                        {isAddingAvatar && (
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
                                <h3 className="font-bold text-gray-900 dark:text-white">Add New Avatar</h3>
                                <input type="text" value={newAvatarName} onChange={e => setNewAvatarName(e.target.value)} placeholder="Avatar name (e.g., 'Business Woman')" className="w-full px-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-primary-500" />

                                {/* ── File upload area ── */}
                                <div
                                    onClick={() => adminAvatarRef.current?.click()}
                                    className="relative flex flex-col items-center justify-center gap-3 border-2 border-dashed border-primary-300 dark:border-primary-700 rounded-xl p-8 cursor-pointer hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all"
                                >
                                    {isUploadingAvatar ? (
                                        <>
                                            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
                                            <p className="text-sm font-semibold text-primary-600">{uploadProgress || 'Uploading...'}</p>
                                        </>
                                    ) : newAvatarUrl ? (
                                        <>
                                            <img src={newAvatarUrl} alt="Preview" className="w-20 h-20 rounded-full object-cover border-4 border-primary-500 shadow-lg" />
                                            <p className="text-xs text-gray-500">Click to change image</p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-14 h-14 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                                                <svg className="w-6 h-6 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">Click to upload photo</p>
                                                <p className="text-xs text-gray-400 mt-1">PNG, JPG, WebP — max 5 MB &nbsp;·&nbsp; select multiple to bulk upload</p>
                                            </div>
                                        </>
                                    )}
                                    <input
                                        ref={adminAvatarRef}
                                        type="file"
                                        hidden
                                        accept="image/*"
                                        multiple
                                        onChange={async (e) => {
                                            const files = Array.from(e.target.files || []);
                                            if (!files.length) return;
                                            setIsUploadingAvatar(true);

                                            // ── Multi-file bulk upload ──────────────────────────
                                            if (files.length > 1) {
                                                const added: { id: string; url: string; name: string }[] = [];
                                                for (let i = 0; i < files.length; i++) {
                                                    const f = files[i];
                                                    setUploadProgress(`Uploading ${i + 1} / ${files.length}…`);
                                                    const autoName = f.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
                                                    let url = '';
                                                    try {
                                                        const ext = f.name.split('.').pop() || 'jpg';
                                                        const path = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
                                                        const { data, error: storageErr } = await supabase.storage
                                                            .from('avatars')
                                                            .upload(path, f, { upsert: true, contentType: f.type });
                                                        if (!storageErr && data) {
                                                            url = supabase.storage.from('avatars').getPublicUrl(data.path).data.publicUrl;
                                                        }
                                                    } catch { /* fall through to base64 */ }
                                                    if (!url) {
                                                        url = await new Promise<string>(res => {
                                                            const r = new FileReader();
                                                            r.onload = ev => res(ev.target?.result as string);
                                                            r.readAsDataURL(f);
                                                        });
                                                    }
                                                    const { error } = await supabase.from('avatar_gallery').insert({ url, name: autoName });
                                                    if (!error) added.push({ id: Date.now().toString() + i, url, name: autoName });
                                                }
                                                if (added.length) {
                                                    setAvatarGallery(prev => [...prev, ...added]);
                                                    setIsAddingAvatar(false);
                                                    showToast(`${added.length} avatar${added.length > 1 ? 's' : ''} uploaded!`);
                                                }
                                                setIsUploadingAvatar(false);
                                                setUploadProgress('');
                                                e.target.value = '';
                                                return;
                                            }

                                            // ── Single-file preview flow (existing) ────────────
                                            const file = files[0];
                                            try {
                                                const ext = file.name.split('.').pop() || 'jpg';
                                                const path = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
                                                const { data, error: storageErr } = await supabase.storage
                                                    .from('avatars')
                                                    .upload(path, file, { upsert: true, contentType: file.type });
                                                if (!storageErr && data) {
                                                    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(data.path);
                                                    setNewAvatarUrl(publicUrl);
                                                } else {
                                                    const reader = new FileReader();
                                                    reader.onload = (ev) => setNewAvatarUrl(ev.target?.result as string);
                                                    reader.readAsDataURL(file);
                                                }
                                            } catch {
                                                const reader = new FileReader();
                                                reader.onload = (ev) => setNewAvatarUrl(ev.target?.result as string);
                                                reader.readAsDataURL(file);
                                            } finally {
                                                setIsUploadingAvatar(false);
                                                setUploadProgress('');
                                                e.target.value = '';
                                            }
                                        }}
                                    />
                                </div>

                                <div className="flex gap-3">
                                    <button onClick={async () => {
                                        if (!newAvatarUrl.trim() || !newAvatarName.trim()) return;
                                        const { error } = await supabase.from('avatar_gallery').insert({ url: newAvatarUrl, name: newAvatarName });
                                        if (!error) {
                                            setAvatarGallery(prev => [...prev, { id: Date.now().toString(), url: newAvatarUrl, name: newAvatarName }]);
                                            setNewAvatarUrl('');
                                            setNewAvatarName('');
                                            setIsAddingAvatar(false);
                                            showToast('Avatar added successfully!');
                                        } else {
                                            showToast('Failed to add avatar. Make sure avatar_gallery table exists.');
                                        }
                                    }} disabled={!newAvatarUrl.trim() || !newAvatarName.trim() || isUploadingAvatar} className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium disabled:opacity-40">Save Avatar</button>
                                    <button onClick={() => { setIsAddingAvatar(false); setNewAvatarUrl(''); setNewAvatarName(''); }} className="text-gray-500 px-4 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-sm">Cancel</button>
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                            {avatarGallery.map(avatar => (
                                <div key={avatar.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 flex flex-col items-center gap-3 group hover:shadow-lg transition-all relative">
                                    <img src={avatar.url} alt={avatar.name} className="w-20 h-20 rounded-full object-cover shadow-md" />
                                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300 text-center truncate w-full">{avatar.name}</span>
                                    <button onClick={async () => {
                                        await supabase.from('avatar_gallery').delete().eq('id', avatar.id);
                                        setAvatarGallery(prev => prev.filter(a => a.id !== avatar.id));
                                        showToast('Avatar removed');
                                    }} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1.5 bg-red-50 dark:bg-red-900/30 text-red-500 rounded-full hover:bg-red-100 dark:hover:bg-red-900/50 transition-all">
                                        <TrashIcon className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                            {avatarGallery.length === 0 && !isAddingAvatar && (
                                <div className="col-span-full text-center py-16 text-gray-400">
                                    <div className="text-4xl mb-3">🖼️</div>
                                    <p className="font-medium">No avatars yet</p>
                                    <p className="text-sm">Add avatars that will appear in the builder panel for users.</p>
                                </div>
                            )}
                        </div>
                    </div>
                );
            case 'usage':
                return <WorkspaceUsageView showToast={showToast} />;
            case 'settings':
                return (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Platform Settings</h2>
                            <p className="text-gray-500 dark:text-gray-400 text-sm">Global configuration for the platform.</p>
                        </div>

                        {/* General */}
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                            <div className="px-6 py-4">
                                <h3 className="font-semibold text-gray-900 dark:text-white">General</h3>
                            </div>
                            <div className="px-6 py-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Platform Name</label>
                                    <input defaultValue="Chatbot Platform" className="w-full px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Support Email</label>
                                    <input defaultValue="support@example.com" type="email" className="w-full px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Platform URL</label>
                                    <input defaultValue="https://app.example.com" className="w-full px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Default Language</label>
                                    <select className="w-full px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500">
                                        <option>English</option>
                                        <option>Spanish</option>
                                        <option>French</option>
                                        <option>German</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Access Control */}
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                            <div className="px-6 py-4">
                                <h3 className="font-semibold text-gray-900 dark:text-white">Access Control</h3>
                            </div>
                            {([
                                { label: 'Allow Public Signups', desc: 'Let new users register without an invitation.', defaultOn: true },
                                { label: 'Require Email Verification', desc: 'New accounts must verify their email before logging in.', defaultOn: true },
                                { label: 'Maintenance Mode', desc: 'Block all user logins and show a maintenance message.', defaultOn: false },
                                { label: 'Two-Factor Auth Required', desc: 'Force all admin accounts to use 2FA.', defaultOn: false },
                            ] as { label: string; desc: string; defaultOn: boolean }[]).map(setting => {
                                const [on, setOn] = React.useState(setting.defaultOn);
                                return (
                                    <div key={setting.label} className="px-6 py-4 flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-medium text-gray-900 dark:text-white">{setting.label}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">{setting.desc}</p>
                                        </div>
                                        <button
                                            onClick={() => setOn(v => !v)}
                                            className={`relative inline-flex w-11 h-6 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'}`}
                                        >
                                            <span className={`inline-block w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-200 m-0.5 ${on ? 'translate-x-5' : 'translate-x-0'}`} />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>

                        {/* API */}
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                            <div className="px-6 py-4 flex items-center justify-between">
                                <h3 className="font-semibold text-gray-900 dark:text-white">API & Integrations</h3>
                                <span className="text-xs bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 px-2 py-0.5 rounded-full font-medium">Read-only</span>
                            </div>
                            <div className="px-6 py-5 space-y-4">
                                {[{ label: 'Supabase Project URL', value: 'https://xxxx.supabase.co' }, { label: 'Supabase Anon Key', value: 'eyJ...' }, { label: 'OpenAI API Key', value: 'sk-proj-...' }].map(k => (
                                    <div key={k.label}>
                                        <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{k.label}</label>
                                        <div className="flex gap-2">
                                            <input readOnly defaultValue={k.value} type="password" className="flex-1 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-sm text-gray-900 dark:text-white outline-none font-mono" />
                                            <button className="px-3 py-2 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors text-gray-600 dark:text-gray-300 font-medium">Reveal</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button onClick={() => showToast('Settings saved!')} className="bg-primary-600 text-white px-6 py-2.5 rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium shadow-lg">Save Changes</button>
                        </div>
                    </div>
                );
            case 'dashboard':
            default:
                return (
                    <div className="space-y-8 animate-in fade-in duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <StatCard 
                                title="Total Revenue" 
                                value={`$${stats.totalRevenue.toLocaleString()}`} 
                                icon={DollarSignIcon} 
                                trend="12%" 
                                trendUp={true} 
                                chartData={[10, 15, 13, 18, 20, 25, 22, 28, 30, 32]} 
                            />
                            <StatCard 
                                title="Total Users" 
                                value={stats.totalUsers.toString()} 
                                icon={UsersIcon} 
                                trend="5%" 
                                trendUp={true} 
                                chartData={[5, 8, 12, 15, 18, 22, 28, 35, 40, 45]} 
                            />
                            <StatCard 
                                title="Active Agents" 
                                value={stats.activeAgents.toString()} 
                                icon={BotIcon} 
                            />
                            <StatCard 
                                title="MRR" 
                                value={`$${stats.mrr.toLocaleString()}`} 
                                icon={CreditCardIcon} 
                                trend="2%" 
                                trendUp={true} 
                                chartData={[20, 22, 21, 20, 19, 21, 20, 19, 18, 17]} 
                            />
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700">
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="font-bold text-lg">User Growth & Revenue</h3>
                                    <select className="text-xs bg-gray-100 dark:bg-gray-700 border-none rounded-md p-1">
                                        <option>Last 30 Days</option>
                                        <option>Last 3 Months</option>
                                        <option>Last Year</option>
                                    </select>
                                </div>
                                <div className="h-64 w-full">
                                    <SimpleBarChart 
                                        data={[120, 150, 180, 220, 260, 310, 350, 320, 380, 410, 450, 490]} 
                                        labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']}
                                    />
                                </div>
                            </div>
                             <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col">
                                <h3 className="font-bold mb-4 text-lg">Recent Activity</h3>
                                <ul className="space-y-4 flex-1 overflow-y-auto pr-2">
                                    {users.slice(0, 5).map((u, i) => (
                                        <li key={u.id} className="flex items-center gap-3 p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-lg transition-colors">
                                            <div className={`w-2 h-2 rounded-full shrink-0 ${i % 2 === 0 ? 'bg-green-500' : 'bg-blue-500'}`} />
                                            <img src={u.avatar} alt={u.name} className="w-8 h-8 rounded-full object-cover" />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                                                    {u.name} <span className="font-normal text-gray-500 dark:text-gray-400">signed up.</span>
                                                </p>
                                                <p className="text-xs text-gray-400">{new Date(u.joinDate).toLocaleDateString()}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                                <button onClick={() => setActiveView('users')} className="mt-4 w-full text-center text-sm text-primary-600 dark:text-primary-400 hover:underline">View All Activity</button>
                            </div>
                        </div>
                    </div>
                );
        }
    };
    
    const adminNavItems: MobileNavigationItem<AdminView>[] = [
        { id: 'dashboard', label: 'Dashboard', icon: BarChartIcon },
        { id: 'users', label: 'User Management', icon: UsersIcon },
        { id: 'plans', label: 'Plans & Billing', icon: CreditCardIcon },
        { id: 'templates', label: 'Templates', icon: LayoutIcon },
        { id: 'usage', label: 'Usage Monitor', icon: BarChartIcon },
        { id: 'gallery', label: 'Avatar Gallery', icon: FileIcon },
        { id: 'announcements', label: 'Announcements', icon: MegaphoneIcon },
        { id: 'logs', label: 'Audit Logs', icon: ClipboardListIcon },
        { id: 'support', label: 'Support Tickets', icon: LifeBuoyIcon },
        { id: 'settings', label: 'Settings', icon: SettingsIcon },
    ];
    const primaryAdminNavItems = adminNavItems.filter(({ id }) =>
        ['dashboard', 'users', 'plans', 'usage'].includes(id)
    );
    const secondaryAdminNavItems = adminNavItems.filter(({ id }) => !primaryAdminNavItems.some((item) => item.id === id));
    const activeViewLabel = adminNavItems.find(({ id }) => id === activeView)?.label || 'Admin Panel';

    return (
        <div className="flex h-full w-full bg-app text-fg-primary">
             <aside
                className={`relative z-20 hidden shrink-0 flex-col border-r border-border-default bg-surface transition-[width] duration-200 lg:flex ${isCollapsed ? 'w-[var(--shell-sidebar-collapsed-width)]' : 'w-[var(--shell-sidebar-width)]'}`}
             >
                <div className={`flex min-h-14 items-center justify-between border-b border-border-default px-4 ${isCollapsed ? 'flex-col justify-center gap-3 py-3' : ''}`}>
                     <div className="flex items-center gap-3">
                         <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-600">
                            <span className="text-lg font-bold text-white">C</span>
                        </div>
                        {!isCollapsed && <h1 className="text-sm font-semibold tracking-tight">Admin Panel</h1>}
                    </div>
                    <button 
                        type="button"
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="rounded-lg p-1.5 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                        aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                        aria-expanded={!isCollapsed}
                    >
                        {isCollapsed ? (
                            <PanelLeftOpenIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        ) : (
                            <PanelLeftCloseIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        )}
                    </button>
                </div>
                
                <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
                    {adminNavItems.slice(0, 3).map(({ id, label, icon }) => (
                        <SidebarNavItem
                            key={id}
                            label={label}
                            icon={icon}
                            isActive={activeView === id}
                            isCollapsed={isCollapsed}
                            onClick={() => setActiveView(id)}
                        />
                    ))}
                    
                    {!isCollapsed && (
                        <div className="pt-4 pb-2">
                            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-fg-muted">Platform</p>
                        </div>
                    )}
                    {isCollapsed && <div className="h-3" />}

                    {adminNavItems.slice(3, -1).map(({ id, label, icon }) => (
                        <SidebarNavItem
                            key={id}
                            label={label}
                            icon={icon}
                            isActive={activeView === id}
                            isCollapsed={isCollapsed}
                            onClick={() => setActiveView(id)}
                        />
                    ))}
                    
                    {!isCollapsed && (
                        <div className="pt-4 pb-2">
                             <p className="px-3 text-xs font-semibold uppercase tracking-wider text-fg-muted">System</p>
                        </div>
                    )}
                    {isCollapsed && <div className="h-3" />}

                    <SidebarNavItem
                        label="Settings"
                        icon={SettingsIcon}
                        isActive={activeView === 'settings'}
                        isCollapsed={isCollapsed}
                        onClick={() => setActiveView('settings')}
                    />
                </nav>
                 <div className="mt-auto border-t border-border-default p-3">
                     <div className={`flex items-center gap-3 mb-4 ${isCollapsed ? 'justify-center' : ''}`}>
                         <img src={user.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full" />
                         {!isCollapsed && (
                             <div className="flex-1 min-w-0">
                                 <p className="truncate text-sm font-semibold">{user.name}</p>
                                 <p className="truncate text-xs text-fg-muted">Super Admin</p>
                             </div>
                         )}
                     </div>
                     <button type="button" onClick={onLogout} className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-state-error transition-colors hover:bg-state-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${isCollapsed ? 'justify-center' : ''}`} title={isCollapsed ? 'Logout' : undefined} aria-label={isCollapsed ? 'Logout' : undefined}>
                        <svg className="w-4 h-4 shrink-0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                        {!isCollapsed && <span>Logout</span>}
                    </button>
                 </div>
            </aside>
            <div className="flex-1 flex flex-col h-full overflow-hidden relative">
                <header className="z-10 flex h-14 shrink-0 items-center justify-between border-b border-border-default bg-surface px-4 md:px-6">
                     <div className="truncate text-sm font-semibold">{activeViewLabel}</div>
                     <button type="button" onClick={onLogout} className="rounded-lg px-3 py-2 text-sm font-medium text-state-error transition-colors hover:bg-state-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:hidden">Logout</button>
                </header>
                <main className="flex-1 overflow-y-auto bg-bg-subtle p-4 pb-24 lg:p-6 lg:pb-6">
                    <div className="max-w-7xl mx-auto">
                       {renderContent()}
                    </div>
                </main>
                <div className="lg:hidden">
                    <MobileNavigation
                        label="Admin navigation"
                        activeId={activeView}
                        primaryItems={primaryAdminNavItems}
                        secondaryItems={secondaryAdminNavItems}
                        onSelect={(view) => { if (view) setActiveView(view); }}
                    />
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
