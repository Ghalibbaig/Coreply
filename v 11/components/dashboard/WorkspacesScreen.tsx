
import React, { useState, useEffect, useRef } from 'react';
import { User, Workspace } from '../../types';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { MenuVerticalIcon } from '../icons/MenuVerticalIcon';
import { InboxIcon } from '../icons/InboxIcon';
import { EditIcon } from '../icons/EditIcon';
import { TrashIcon } from '../icons/TrashIcon';
import EmptyState from '../EmptyState';

interface WorkspacesScreenProps {
    workspaces: Workspace[];
    onOpenWorkspace: (workspaceId: string) => void;
    onNewWorkspace: () => void;
    onEditWorkspace: (workspace: Workspace) => void;
    onDeleteWorkspace: (workspace: Workspace) => void;
    showToast: (message: string) => void;
    user: User;
}

const WorkspaceCard: React.FC<{
    workspace: Workspace,
    onOpen: () => void,
    onEdit: () => void,
    onDelete: () => void,
    openKebabMenuId: string | null,
    setOpenKebabMenuId: (id: string | null) => void,
}> = ({ workspace, onOpen, onEdit, onDelete, openKebabMenuId, setOpenKebabMenuId }) => {
    
    const isMenuOpen = openKebabMenuId === workspace.id;
    const brandColor = workspace.color || '#6366f1';
    const menuRef = useRef<HTMLDivElement>(null);

    const handleMenuToggle = (e: React.MouseEvent) => {
        e.stopPropagation();
        setOpenKebabMenuId(isMenuOpen ? null : workspace.id);
    };

    // Close menu when clicking outside this specific card's menu
    useEffect(() => {
        if (!isMenuOpen) return;
        const handleClick = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenKebabMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [isMenuOpen]);
    
    return (
        <div 
            onClick={onOpen}
            className={`group relative cursor-pointer transition-all duration-300 ${isMenuOpen ? 'z-50' : 'z-0'}`}
        >
            {/* Pulse glow BEHIND the card border */}
            <div className="absolute -inset-[3px] rounded-[30px] opacity-0 group-hover:opacity-60 transition-opacity duration-500 blur-[12px] animate-pulse pointer-events-none" style={{ backgroundColor: brandColor }}></div>
            <div className="bg-white dark:bg-gradient-to-br dark:from-[#0F1115] dark:via-[#13151A] dark:to-[#0F1115] border border-gray-100 dark:border-white/[0.08] rounded-[28px] p-5 sm:p-6 flex flex-col h-[210px] sm:h-[220px] relative transition-all duration-500 group-hover:-translate-y-2 group-hover:border-indigo-500/40 group-hover:shadow-[0_20px_60px_rgba(99,102,241,0.15)] dark:group-hover:shadow-[0_20px_60px_rgba(99,102,241,0.25)]">
                <div className="absolute top-0 right-0 w-32 h-32 blur-[60px] opacity-[0.12] pointer-events-none rounded-full" style={{ backgroundColor: brandColor }}></div>
                
                <div className="flex-grow relative z-10">
                    <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center relative overflow-hidden shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-500" style={{ border: `1.5px solid ${brandColor}40` }}>
                                <div className="absolute inset-0 opacity-30 group-hover:opacity-50 transition-opacity" style={{ backgroundColor: brandColor }}></div>
                                <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent"></div>
                                {workspace.logo ? (
                                    <img src={workspace.logo} alt="logo" className="w-full h-full object-cover rounded-xl relative z-10" />
                                ) : (
                                    <BriefcaseIcon className="w-5 h-5 relative z-10" style={{ color: brandColor }} />
                                )}
                            </div>
                            <div className="min-w-0 flex-1 overflow-hidden">
                                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white truncate uppercase tracking-tight leading-none group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors max-w-[120px] sm:max-w-[140px]">{workspace.name}</h3>
                                <span className="text-[9px] sm:text-[10px] font-black tracking-widest uppercase text-indigo-500 dark:text-indigo-400/90 mt-1 block">{workspace.role}</span>
                            </div>
                        </div>
                        <div className="relative" ref={menuRef}>
                             <button onClick={handleMenuToggle} className={`p-1.5 rounded-lg transition-colors ${isMenuOpen ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'}`}>
                                <MenuVerticalIcon className="w-4 h-4" />
                             </button>
                             {isMenuOpen && (
                                <div className="absolute top-full right-0 mt-2 w-44 bg-white dark:bg-[#1A1D23] border border-gray-200 dark:border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] z-[200] py-2 animate-in fade-in zoom-in-95 origin-top-right">
                                    <button 
                                        onMouseDown={(e) => { e.stopPropagation(); onOpen(); }} 
                                        className="w-full text-left px-4 py-2.5 text-[10px] font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2.5 transition-colors uppercase tracking-widest whitespace-nowrap"
                                    >
                                        <InboxIcon className="w-4 h-4 text-indigo-500 shrink-0" /> Open Studio
                                    </button>
                                    <button 
                                        onMouseDown={(e) => { e.stopPropagation(); onEdit(); setOpenKebabMenuId(null); }} 
                                        className="w-full text-left px-4 py-2.5 text-[10px] font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2.5 transition-colors uppercase tracking-widest whitespace-nowrap"
                                    >
                                        <EditIcon className="w-4 h-4 text-indigo-500 shrink-0" /> Settings
                                    </button>
                                    <div className="h-px bg-gray-100 dark:bg-white/5 my-1.5 mx-2"></div>
                                    <button 
                                        onMouseDown={(e) => { e.stopPropagation(); onDelete(); }} 
                                        className="w-full text-left px-4 py-2.5 text-[10px] font-black text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2.5 transition-colors uppercase tracking-widest whitespace-nowrap"
                                    >
                                        <TrashIcon className="w-4 h-4 shrink-0" /> Delete
                                    </button>
                                </div>
                             )}
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3">
                        <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-white/[0.04] dark:to-white/[0.01] rounded-2xl p-3 sm:p-4 flex flex-col border border-gray-200/50 dark:border-white/[0.08] backdrop-blur-xl group-hover:border-indigo-500/20 transition-all">
                            <p className="text-[8px] sm:text-[9px] text-gray-500 dark:text-gray-400 uppercase font-black tracking-widest mb-1">Agents</p>
                            <p className="text-xl sm:text-2xl font-black bg-gradient-to-br from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">{workspace.agents?.length || 0}</p>
                        </div>
                        <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-white/[0.04] dark:to-white/[0.01] rounded-2xl p-3 sm:p-4 flex flex-col border border-gray-200/50 dark:border-white/[0.08] backdrop-blur-xl group-hover:border-indigo-500/20 transition-all">
                            <p className="text-[8px] sm:text-[9px] text-gray-500 dark:text-gray-400 uppercase font-black tracking-widest mb-1">Plan</p>
                            <p className="text-[10px] sm:text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mt-0.5">{workspace.currentPlanId}</p>
                        </div>
                    </div>
                </div>
                
                <div className="mt-auto pt-3 sm:pt-4 border-t border-gray-100 dark:border-white/[0.08] flex items-center justify-between relative z-10">
                     <span className="text-[7px] sm:text-[8px] text-gray-400 dark:text-gray-500 font-bold tracking-widest uppercase opacity-40">ID: {workspace.id.slice(0,8)}</span>
                     <div className="text-[9px] sm:text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2 group-hover:gap-3 transition-all group-hover:text-indigo-500 dark:group-hover:text-indigo-300">
                        Launch <span className="text-base leading-none">&rarr;</span>
                     </div>
                </div>
            </div>
        </div>
    )
}

const WorkspacesScreen: React.FC<WorkspacesScreenProps> = ({ workspaces, onOpenWorkspace, onNewWorkspace, onEditWorkspace, onDeleteWorkspace }) => {
    const [search, setSearch] = useState('');
    const [openKebabMenuId, setOpenKebabMenuId] = useState<string | null>(null);

    const filteredWorkspaces = workspaces.filter(w => w.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="w-full h-full flex flex-col animate-in fade-in duration-500 bg-white dark:bg-[#020617] overflow-hidden">
            {/* Sticky Header for Mobile Context */}
            <header className="pt-6 sm:pt-8 pb-4 px-4 sm:px-10 flex flex-col md:flex-row justify-between items-center shrink-0 gap-4 sm:gap-6 sticky top-0 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl z-10 border-b md:border-b-0 border-gray-200 dark:border-white/5">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter uppercase mb-0.5">Workspaces</h1>
                    <p className="text-gray-500 font-black uppercase tracking-[0.2em] text-[9px] opacity-60 hidden sm:block">Architect Command Center</p>
                </div>
                 <div className="relative group w-full md:w-72">
                    <SearchIcon className="w-3.5 h-3.5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search environment..."
                        className="bg-gray-50 dark:bg-[#0F1115] border-none rounded-xl pl-11 pr-4 py-2.5 text-xs font-semibold text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/10 w-full outline-none ring-0 tracking-wide"
                    />
                </div>
            </header>
            <main className="flex-1 overflow-y-auto p-4 sm:p-10 pb-24 sm:pb-32 custom-scrollbar">
                <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                    {filteredWorkspaces.length === 0 && (
                        <div className="col-span-full">
                            <EmptyState
                                icon={<BriefcaseIcon className="w-8 h-8 text-white" />}
                                title="No Workspaces Yet"
                                description="Create your first workspace to start building AI agents and managing conversations."
                                actionLabel="Create Workspace"
                                onAction={onNewWorkspace}
                            />
                        </div>
                    )}
                    {filteredWorkspaces.map(ws => (
                        <WorkspaceCard 
                            key={ws.id} 
                            workspace={ws} 
                            onOpen={() => onOpenWorkspace(ws.id)}
                            onEdit={() => onEditWorkspace(ws)}
                            onDelete={() => onDeleteWorkspace(ws)}
                            openKebabMenuId={openKebabMenuId}
                            setOpenKebabMenuId={setOpenKebabMenuId}
                        />
                    ))}
                    <button 
                        onClick={onNewWorkspace}
                        className="group relative rounded-[28px] border border-dashed border-gray-200 dark:border-white/10 bg-gray-50/30 dark:bg-white/[0.01] flex flex-col items-center justify-center p-5 h-[210px] hover:border-indigo-500/20 hover:bg-white dark:hover:bg-white/[0.02] transition-all duration-300"
                    >
                        <div className="w-10 h-10 rounded-full bg-white dark:bg-white/5 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all text-gray-400 shadow-inner">
                            <PlusIcon className="w-5 h-5" />
                        </div>
                        <h3 className="text-[10px] font-black text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white uppercase tracking-widest transition-colors">Add Environment</h3>
                    </button>
                </div>
            </main>
        </div>
    );
};

export default WorkspacesScreen;
