import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { BotIcon } from '../icons/BotIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { SettingsIcon } from '../icons/SettingsIcon';
import { UserIcon } from '../icons/UserIcon';
import { MainView } from './Dashboard';
import { User } from '../../types';

const NavItem: React.FC<{
    icon: React.FC<any>;
    label: string;
    isActive: boolean;
    onClick: () => void;
    collapsed?: boolean;
    badge?: number;
}> = ({ icon: Icon, label, isActive, onClick, collapsed, badge = 0 }) => (
    <motion.button 
        onClick={onClick}
        whileTap={{ scale: 0.95 }}
        className={`
            relative group flex items-center transition-all duration-200
            w-full p-3 md:p-3.5 rounded-xl md:rounded-xl mb-1 gap-3 hover:bg-neutral-100 dark:hover:bg-white/5 justify-center ${!collapsed ? 'md:justify-start' : ''}
            ${isActive ? 'bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400' : 'text-neutral-500 dark:text-gray-400 hover:text-neutral-900 dark:hover:text-gray-200'}
        `}
        title={label}
    >
        <div className={`relative transition-transform duration-200 ${isActive ? 'scale-105' : ''}`}>
            <Icon className="w-5 h-5" />
            {badge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center px-0.5 shadow shadow-red-500/40">
                    {badge > 9 ? '9+' : badge}
                </span>
            )}
        </div>
        {!collapsed && (
            <span className={`hidden md:inline text-xs font-semibold whitespace-nowrap ${isActive ? 'text-primary-600 dark:text-primary-400 font-bold' : ''}`}>
                {label}
            </span>
        )}
        {isActive && (
            <motion.div
                layoutId="sidebarActive"
                className="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-primary-500 rounded-r-full"
            />
        )}
    </motion.button>
);

const Sidebar: React.FC<{
    activeView: MainView;
    setActiveView: (view: MainView) => void;
    user: User;
    onLogout: () => void;
    mode?: 'sidebar' | 'header';
    unreadCount?: number;
    inboxUnreadCount?: number;
    onNotificationsClick?: () => void;
}> = ({ activeView, setActiveView, user, onLogout, mode = 'sidebar', unreadCount = 0, inboxUnreadCount = 0, onNotificationsClick }) => {
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const profileMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                setIsProfileMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const navItems = [
        { view: 'workspaces', label: user.role === 'agency' ? 'Environments' : 'Workspaces', icon: BriefcaseIcon },
        { view: 'inbox', label: 'Inbox', icon: InboxIcon },
        { view: 'agents', label: 'Builders', icon: BotIcon },
    ];

    return (
        <aside className={`flex ${isCollapsed ? 'w-12 md:w-16' : 'w-14 md:w-56'} bg-white dark:bg-neutral-950 border-r border-neutral-200 dark:border-white/5 flex-col py-2 md:py-4 px-1.5 md:px-2 z-50 h-full relative transition-all duration-300 ease-in-out`}>
            <div className="absolute top-0 left-0 w-full h-32 bg-primary-500/3 blur-[60px] rounded-full pointer-events-none"></div>
            <div className="w-full flex flex-col gap-4 md:gap-6 relative z-10">
                <div className={`flex items-center justify-between px-0.5 md:px-1 ${isCollapsed ? 'flex-col gap-3' : ''}`}>
                    <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setActiveView('workspaces')}>
                        <div className="w-7 h-7 md:w-8 md:h-8 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg flex items-center justify-center shadow-md shrink-0">
                            <span className="font-black text-sm md:text-base text-white">C</span>
                        </div>
                        {!isCollapsed && (
                            <h1 className="hidden md:block text-base font-bold text-neutral-900 dark:text-white tracking-tight">Coreply</h1>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="hidden min-h-10 min-w-10 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-bg-muted hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:flex"
                        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-expanded={!isCollapsed}
                    >
                        <Menu className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    </button>
                </div>
                <nav className="w-full space-y-0.5">
                    {!isCollapsed && <p className="hidden md:block text-[9px] font-semibold text-neutral-400 uppercase tracking-widest px-2 mb-2 whitespace-nowrap">Navigation</p>}
                    {navItems.map(item => (
                        <NavItem
                            key={item.view}
                            label={item.label}
                            icon={item.icon}
                            isActive={activeView === item.view}
                            onClick={() => setActiveView(item.view as MainView)}
                            collapsed={isCollapsed}
                            badge={item.view === 'inbox' ? inboxUnreadCount : 0}
                        />
                    ))}
                </nav>
            </div>
            <div className="mt-auto w-full flex flex-col gap-2 relative z-10">
                <button
                    onClick={onNotificationsClick}
                    className="relative flex items-center justify-center md:justify-start gap-2 p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-500 dark:text-gray-400 hover:text-neutral-900 dark:hover:text-white transition-colors w-full"
                    title="Notifications"
                >
                    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                    {!isCollapsed && <span className="hidden md:inline text-xs font-semibold">Notifications</span>}
                    {(unreadCount > 0 || inboxUnreadCount > 0) && (
                        <span className="absolute top-1 right-1 md:static md:ml-auto min-w-[14px] h-[14px] bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center px-0.5 shadow shadow-red-500/40">{Math.max(unreadCount, inboxUnreadCount) > 9 ? '9+' : Math.max(unreadCount, inboxUnreadCount)}</span>
                    )}
                </button>
                <div className="relative w-full" ref={profileMenuRef}>
                    {isProfileMenuOpen && (
                        <div className="absolute bottom-full left-0 w-56 mb-3 bg-luxury-900 border border-white/10 rounded-2xl shadow-2xl z-50 py-2 overflow-hidden animate-slide-up">
                            <button onClick={() => { setActiveView('profile' as MainView); setIsProfileMenuOpen(false); }} className="w-full text-left px-3 py-2 text-[9px] font-black uppercase tracking-widest text-gray-200 hover:bg-white/5 flex items-center gap-2 transition-colors">
                                <UserIcon className="w-4 h-4 text-primary-400" /> Profile
                            </button>
                            <button onClick={() => { setActiveView('settings' as MainView); setIsProfileMenuOpen(false); }} className="w-full text-left px-3 py-2 text-[9px] font-black uppercase tracking-widest text-gray-200 hover:bg-white/5 flex items-center gap-2 transition-colors">
                                <SettingsIcon className="w-4 h-4 text-primary-400" /> Settings
                            </button>
                            <div className="h-px bg-white/10 my-1 mx-3"></div>
                            <button onClick={onLogout} className="w-full text-left px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors">
                                Logout System
                            </button>
                        </div>
                    )}
                    <button
                        onClick={() => setIsProfileMenuOpen(prev => !prev)}
                        className="w-full flex items-center justify-center md:justify-start gap-2 p-1.5 md:p-2 rounded-xl md:rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all"
                    >
                        {user.avatar && !/dicebear|ui-avatars/i.test(user.avatar) ? (
                            <img src={user.avatar} className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/10 md:h-9 md:w-9" alt="" />
                        ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white md:h-9 md:w-9" aria-hidden="true">
                                <UserIcon className="h-4 w-4" />
                            </span>
                        )}
                        {!isCollapsed && (
                            <div className="hidden md:flex flex-1 flex-col text-left min-w-0">
                                <p className="text-xs font-black text-white truncate uppercase tracking-tight">{user.name}</p>
                                <p className="text-[8px] text-gray-500 truncate uppercase font-bold tracking-widest">{user.role}</p>
                            </div>
                        )}
                    </button>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
