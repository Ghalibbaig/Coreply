
import React, { useState, useRef, useEffect } from 'react';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { BotIcon } from '../icons/BotIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { SunIcon } from '../icons/SunIcon';
import { UserIcon } from '../icons/UserIcon';
import { MainView } from './Dashboard';
import { User } from '../../types';
import { CreditCardIcon } from '../icons/CreditCardIcon';
import { PanelLeftCloseIcon } from '../icons/PanelLeftCloseIcon';
import { PanelLeftOpenIcon } from '../icons/PanelLeftOpenIcon';

const NavItem: React.FC<{
    icon: React.FC<any>;
    label: string;
    isActive: boolean;
    onClick: () => void;
    mobile?: boolean;
    collapsed?: boolean;
    badge?: number;
}> = ({ icon: Icon, label, isActive, onClick, mobile, collapsed, badge = 0 }) => (
    <button 
        onClick={onClick}
        className={`
            relative group flex items-center transition-all duration-300 ease-out
            ${mobile 
                ? 'flex-col w-full h-full gap-1 justify-center' 
                : `w-full p-3.5 rounded-2xl mb-2 gap-4 hover:bg-white/5 ${collapsed ? 'justify-center' : 'justify-start'}`
            }
            ${isActive 
                ? mobile ? 'text-indigo-400' : 'bg-indigo-500/10 text-indigo-400 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.2)]' 
                : 'text-gray-400 hover:text-gray-200'
            }
        `}
        title={collapsed ? label : ''}
    >
        <div className={`relative transition-transform duration-300 ${isActive && !mobile ? 'scale-110' : ''}`}>
            <Icon className={`${mobile ? 'w-6 h-6' : 'w-5 h-5'}`} />
            {badge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center px-0.5 shadow shadow-red-500/40 animate-pulse">
                    {badge > 9 ? '9+' : badge}
                </span>
            )}
            {isActive && mobile && (
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
            )}
        </div>
        {!mobile && !collapsed && (
            <span className={`text-[11px] font-black uppercase tracking-widest whitespace-nowrap ${isActive ? 'text-white' : ''}`}>
                {label}
            </span>
        )}
        {mobile && (
             <span className={`text-[9px] font-black uppercase ${isActive ? 'text-white' : 'text-gray-500'}`}>
                {label}
            </span>
        )}
        
        {!mobile && isActive && (
            <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-indigo-500 rounded-r-full shadow-glow ${collapsed ? 'left-0' : 'left-0'}`}></div>
        )}
    </button>
);

const Sidebar: React.FC<{
    activeView: MainView;
    setActiveView: (view: MainView) => void;
    themeMode: 'light' | 'dark';
    setThemeMode: (mode: 'light' | 'dark') => void;
    showToast: (message: string) => void;
    user: User;
    onLogout: () => void;
    mode?: 'sidebar' | 'header';
    unreadCount?: number;
    inboxUnreadCount?: number;
    onNotificationsClick?: () => void;
    currentWorkspaceName?: string;
    workspaceOptions?: Array<{ id: string; name: string; color?: string }>;
    onSelectWorkspace?: (workspaceId: string) => void;
}> = ({ activeView, setActiveView, themeMode, setThemeMode, showToast, user, onLogout, mode = 'sidebar', unreadCount = 0, inboxUnreadCount = 0, onNotificationsClick, currentWorkspaceName, workspaceOptions = [], onSelectWorkspace }) => {
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
    const [isHeaderDockOpen, setIsHeaderDockOpen] = useState(true);
    const profileMenuRef = useRef<HTMLDivElement>(null);
    const workspaceMenuRef = useRef<HTMLDivElement>(null);

     useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                setIsProfileMenuOpen(false);
            }
            if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target as Node)) {
                setIsWorkspaceMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const navItems: { view: MainView, label: string, icon: React.FC<any>, roles: User['role'][] }[] = [
        { view: 'workspaces', label: user.role === 'agency' ? 'Environments' : 'Workspaces', icon: BriefcaseIcon, roles: ['user', 'influencer', 'agency'] },
        { view: 'inbox', label: 'Omnichannel', icon: InboxIcon, roles: ['user', 'influencer', 'agency'] },
        { view: 'agents', label: 'A.I. Builders', icon: BotIcon, roles: ['user', 'influencer', 'agency'] },
        { view: 'affiliate', label: 'Affiliates', icon: CreditCardIcon, roles: ['influencer'] },
    ];

    const availableNavItems = navItems.filter(item => item.roles.includes(user.role));

    // HEADER MODE (When inside a workspace)
    if (mode === 'header') {
        return (
            <>
                <div className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none flex justify-center">
                    <div className={`pointer-events-auto w-full bg-white dark:bg-[#020617] border-t border-gray-200 dark:border-white/5 shadow-[0_-10px_30px_rgba(15,23,42,0.12)] transition-transform duration-300 ${isHeaderDockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-14px)]'}`}>
                        <button
                            onClick={() => setIsHeaderDockOpen(prev => !prev)}
                            className="absolute -top-4 left-1/2 -translate-x-1/2 w-10 h-8 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115] text-gray-600 dark:text-gray-300 shadow-md flex items-center justify-center"
                            title={isHeaderDockOpen ? 'Collapse Bottom Bar' : 'Open Bottom Bar'}
                        >
                            {isHeaderDockOpen ? <PanelLeftCloseIcon className="w-4 h-4 rotate-90" /> : <PanelLeftOpenIcon className="w-4 h-4 rotate-90" />}
                        </button>

                        <div className="h-14 flex items-center justify-between px-4 sm:px-6">
                            <button
                                onClick={() => setIsMobileMenuOpen(true)}
                                className="md:hidden min-w-[44px] min-h-[44px] p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-700 dark:text-white transition-all active:scale-90"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>

                            <div className="flex items-center gap-2 sm:gap-4">
                                <div className="flex items-center gap-2 sm:gap-4 cursor-pointer" onClick={() => setActiveView('workspaces')}>
                                    <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shrink-0">
                                        <span className="font-black text-lg text-white">C</span>
                                    </div>
                                    <div className="flex flex-col">
                                        <h1 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">Coreply</h1>
                                        <span className="text-[8px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest leading-none">Studio</span>
                                    </div>
                                </div>

                                {currentWorkspaceName && (
                                    <div className="relative hidden sm:block" ref={workspaceMenuRef}>
                                        <button
                                            onClick={() => setIsWorkspaceMenuOpen(prev => !prev)}
                                            className="ml-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-200"
                                        >
                                            <span>{currentWorkspaceName}</span>
                                            <svg className={`w-3 h-3 transition-transform ${isWorkspaceMenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>

                                        {isWorkspaceMenuOpen && workspaceOptions.length > 0 && (
                                            <div className="absolute bottom-full left-0 mb-2 w-56 bg-white dark:bg-luxury-900 border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl py-1 overflow-hidden z-50 animate-in fade-in zoom-in-95 origin-bottom-left">
                                                {workspaceOptions.map(ws => (
                                                    <button
                                                        key={ws.id}
                                                        onClick={() => {
                                                            onSelectWorkspace?.(ws.id);
                                                            setIsWorkspaceMenuOpen(false);
                                                        }}
                                                        className="w-full text-left px-3 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2.5"
                                                    >
                                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ws.color || '#6366f1' }}></span>
                                                        <span className="truncate">{ws.name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-4">
                                <button
                                    onClick={onNotificationsClick}
                                    className="relative p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                                    title="Notifications"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                                    {(unreadCount > 0 || inboxUnreadCount > 0) && (
                                        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 shadow-lg shadow-red-500/30 animate-pulse">{Math.max(unreadCount, inboxUnreadCount) > 9 ? '9+' : Math.max(unreadCount, inboxUnreadCount)}</span>
                                    )}
                                </button>

                                <div className="relative" ref={profileMenuRef}>
                                    <button
                                        onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                                        className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                    >
                                        <img src={user.avatar} className="w-7 h-7 rounded-full object-cover border border-white/10" alt="profile" />
                                        <span className="text-[10px] font-black text-gray-600 dark:text-gray-400 uppercase hidden sm:block">{user.name}</span>
                                    </button>

                                    {isProfileMenuOpen && (
                                        <div className="absolute bottom-full right-0 mb-2 w-56 bg-white dark:bg-luxury-900 border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl py-1 overflow-hidden z-50 animate-in fade-in zoom-in-95 origin-bottom-right">
                                            <button onClick={() => { setActiveView('profile'); setIsProfileMenuOpen(false); }} className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-3">
                                                <UserIcon className="w-3.5 h-3.5 text-indigo-400" /> Profile
                                            </button>
                                            <button onClick={() => { setActiveView('settings'); setIsProfileMenuOpen(false); }} className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-3">
                                                <SettingsIcon className="w-3.5 h-3.5 text-indigo-400" /> Settings
                                            </button>
                                            <div className="h-px bg-gray-100 dark:bg-white/5 my-1"></div>
                                            <button onClick={onLogout} className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-500/10 flex items-center gap-3">
                                                Logout
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {isMobileMenuOpen && (
                    <>
                        <div
                            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden"
                            onClick={() => setIsMobileMenuOpen(false)}
                        />

                        <div className="fixed top-0 left-0 h-full w-72 bg-luxury-950 border-r border-white/5 z-50 md:hidden flex flex-col py-8 px-4 animate-in slide-in-from-left duration-300">
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-lg font-black text-white uppercase tracking-tighter">Menu</h2>
                                <button
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>

                            <nav className="flex-1 space-y-2">
                                {availableNavItems.map(item => (
                                    <button
                                        key={item.view}
                                        onClick={() => {
                                            setActiveView(item.view);
                                            setIsMobileMenuOpen(false);
                                        }}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                                            activeView === item.view
                                                ? 'bg-indigo-500/10 text-indigo-400'
                                                : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                                        }`}
                                    >
                                        <item.icon className="w-5 h-5" />
                                        <span className="text-sm font-bold uppercase tracking-wider">{item.label}</span>
                                    </button>
                                ))}
                            </nav>

                            <div className="border-t border-white/5 pt-4 flex flex-col gap-3">
                                <button
                                    onClick={() => { setActiveView('profile'); setIsMobileMenuOpen(false); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-white/5 transition-all"
                                >
                                    <UserIcon className="w-5 h-5 text-indigo-400" />
                                    <span className="text-sm font-bold uppercase tracking-wider">Profile</span>
                                </button>
                                <button
                                    onClick={() => { setActiveView('settings'); setIsMobileMenuOpen(false); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-white/5 transition-all"
                                >
                                    <SettingsIcon className="w-5 h-5 text-indigo-400" />
                                    <span className="text-sm font-bold uppercase tracking-wider">Settings</span>
                                </button>
                                <button
                                    onClick={() => { onLogout(); setIsMobileMenuOpen(false); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-400 hover:bg-red-500/10 transition-all"
                                >
                                    <span className="text-sm font-bold uppercase tracking-wider">Logout</span>
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </>
        );
    }

    // SIDEBAR MODE (Default)
    return (
        <>
            {/* Desktop Sidebar */}
            <aside className={`hidden md:flex ${isCollapsed ? 'w-24' : 'w-72'} bg-luxury-950 border-r border-white/5 flex-col py-8 px-4 z-50 h-full relative transition-all duration-300 ease-in-out`}>
                <div className="absolute top-0 left-0 w-full h-64 bg-indigo-500/5 blur-[100px] rounded-full pointer-events-none"></div>

                <div className="w-full flex flex-col gap-10 relative z-10">
                     <div className={`flex items-center justify-between px-2 ${isCollapsed ? 'flex-col gap-4' : ''}`}>
                         <div className="flex items-center gap-4 cursor-pointer group" onClick={() => setActiveView('workspaces')}>
                             <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shrink-0">
                                <span className="font-black text-xl text-white">C</span>
                            </div>
                            {!isCollapsed && (
                                <h1 className="text-xl font-black text-white uppercase tracking-tighter animate-fade-in">Coreply</h1>
                            )}
                        </div>
                        <button 
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                        >
                            {isCollapsed ? <PanelLeftOpenIcon className="w-5 h-5" /> : <PanelLeftCloseIcon className="w-5 h-5" />}
                        </button>
                    </div>
                    
                    <nav className="w-full space-y-1">
                        {!isCollapsed && <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-4 mb-4 whitespace-nowrap opacity-60">Control Center</p>}
                        {availableNavItems.map(item => (
                            <NavItem 
                                key={item.view}
                                label={item.label}
                                icon={item.icon}
                                isActive={activeView === item.view}
                                onClick={() => setActiveView(item.view)}
                                collapsed={isCollapsed}
                                badge={item.view === 'inbox' ? inboxUnreadCount : 0}
                            />
                        ))}
                    </nav>
                </div>
                
                <div className="mt-auto w-full flex flex-col gap-4 relative z-10">
                     {/* Notification Bell in Sidebar */}
                     <button
                        onClick={onNotificationsClick}
                        className={`relative flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-gray-400 hover:text-white transition-colors ${isCollapsed ? 'justify-center' : ''}`}
                        title="Notifications"
                     >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                        {!isCollapsed && <span className="text-[11px] font-black uppercase tracking-widest">Notifications</span>}
                        {(unreadCount > 0 || inboxUnreadCount > 0) && (
                            <span className={`${isCollapsed ? 'absolute -top-0.5 -right-0.5' : 'ml-auto'} min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 shadow-lg shadow-red-500/30`}>{Math.max(unreadCount, inboxUnreadCount) > 9 ? '9+' : Math.max(unreadCount, inboxUnreadCount)}</span>
                        )}
                     </button>

                     <div className="relative w-full" ref={profileMenuRef}>
                        {isProfileMenuOpen && (
                            <div className="absolute bottom-full left-0 w-64 mb-4 bg-luxury-900 border border-white/10 rounded-2xl shadow-2xl z-50 py-2 overflow-hidden animate-slide-up">
                                 <button onClick={() => { setActiveView('profile'); setIsProfileMenuOpen(false); }} className="w-full text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-200 hover:bg-white/5 flex items-center gap-3 transition-colors">
                                    <UserIcon className="w-4 h-4 text-indigo-400" /> Profile
                                </button>
                                <button onClick={() => { setActiveView('settings'); setIsProfileMenuOpen(false); }} className="w-full text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-200 hover:bg-white/5 flex items-center gap-3 transition-colors">
                                    <SettingsIcon className="w-4 h-4 text-indigo-400" /> Settings
                                </button>
                                <div className="h-px bg-white/10 my-1 mx-4"></div>
                                <button onClick={onLogout} className="w-full text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 flex items-center gap-3 transition-colors">
                                    Logout System
                                </button>
                            </div>
                        )}
                        <button 
                            onClick={() => setIsProfileMenuOpen(prev => !prev)} 
                            className={`w-full flex items-center gap-3 p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all ${isCollapsed ? 'justify-center' : ''}`}
                        >
                            <img src={user.avatar} className="w-10 h-10 rounded-full object-cover border border-white/10 shrink-0" alt="profile" />
                            {!isCollapsed && (
                                <div className="flex-1 text-left min-w-0">
                                    <p className="text-xs font-black text-white truncate uppercase tracking-tight">{user.name}</p>
                                    <p className="text-[9px] text-gray-500 truncate uppercase font-bold tracking-widest">{user.role}</p>
                                </div>
                            )}
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Bottom Nav - Premium */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 h-20 z-50 safe-area-inset-bottom">
                <div className="absolute inset-x-4 bottom-4 h-16 bg-gradient-to-t from-[#0A0B0F] via-[#0F1115] to-[#13151A] backdrop-blur-2xl rounded-[24px] border border-white/[0.08] flex justify-between items-center px-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.6),0_0_0_1px_rgba(99,102,241,0.1)] animate-in slide-in-from-bottom-8 duration-500 before:absolute before:inset-0 before:rounded-[24px] before:bg-gradient-to-t before:from-indigo-500/5 before:to-transparent before:pointer-events-none">
                    {availableNavItems.map(item => (
                        <div key={item.view} className="flex-1 h-full">
                            <NavItem label={item.label} icon={item.icon} isActive={activeView === item.view} onClick={() => setActiveView(item.view)} mobile={true} />
                        </div>
                    ))}
                </div>
            </nav>
        </>
    );
};

export default Sidebar;
