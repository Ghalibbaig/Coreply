import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { SearchIcon } from '../icons/SearchIcon';
import EmptyState from '../EmptyState';
import { PageShell, AsyncStateFrame } from '../layouts';
import WorkspaceCard from './WorkspaceCard';

interface WorkspacesScreenProps {
    workspaces: any[];
    onOpenWorkspace: (id: string) => void;
    onNewWorkspace: () => void;
    onEditWorkspace: (ws: any) => void;
    onDeleteWorkspace: (ws: any) => void;
}
const WorkspacesScreen: React.FC<WorkspacesScreenProps> = ({ workspaces, onOpenWorkspace, onNewWorkspace, onEditWorkspace, onDeleteWorkspace }) => {
    const [search, setSearch] = useState('');
    const [openKebabMenuId, setOpenKebabMenuId] = useState<string | null>(null);

    const filteredWorkspaces = workspaces.filter((w: any) => w.name.toLowerCase().includes(search.toLowerCase()));

    const containerVariants = {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
    };
    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
    };

    return (
        <PageShell maxWidthClassName="max-w-none" bodyClassName="!p-0 !px-0 !py-0">
            <AsyncStateFrame isLoading={false}>
                <motion.header
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="pt-4 sm:pt-6 pb-4 px-4 sm:px-8 flex flex-col md:flex-row justify-between md:items-center items-stretch shrink-0 gap-3 sm:gap-6 sticky top-0 bg-white/95 dark:bg-[#020617]/95 backdrop-blur-xl z-10 border-b border-gray-200 dark:border-white/5"
                >
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter uppercase mb-0.5">Workspaces</h1>
                        <p className="text-neutral-500 font-semibold text-xs hidden sm:block">Your AI agent environments</p>
                    </div>
                    <div className="relative group w-full md:w-72">
                        <SearchIcon className="w-3.5 h-3.5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-primary-500 transition-colors" />
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search environment..."
                            className="bg-gray-50 dark:bg-[#0F1115] border-none rounded-xl pl-11 pr-4 py-2.5 text-xs font-semibold text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-primary-500/10 w-full outline-none ring-0 tracking-wide"
                        />
                    </div>
                </motion.header>
                <div className="p-4 sm:p-8 pb-24 sm:pb-16">
                    <motion.div
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                        className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
                    >
                        {filteredWorkspaces.length === 0 ? (
                            <motion.div variants={itemVariants} className="col-span-full">
                                <EmptyState
                                    icon={<BriefcaseIcon className="w-8 h-8 text-white" />}
                                    title="No workspaces found"
                                    description="Create your first workspace to get started."
                                />
                            </motion.div>
                        ) : (
                            filteredWorkspaces.map((ws: any, index: number) => (
                                <WorkspaceCard
                                    key={
                                        typeof ws.id === 'string' || typeof ws.id === 'number'
                                            ? ws.id
                                            : typeof ws.name === 'string' || typeof ws.name === 'number'
                                                ? ws.name
                                                : index
                                    }
                                    workspace={ws}
                                    onOpen={() => onOpenWorkspace(ws.id)}
                                    onEdit={() => onEditWorkspace(ws)}
                                    onDelete={() => onDeleteWorkspace(ws)}
                                    openKebabMenuId={openKebabMenuId}
                                    setOpenKebabMenuId={setOpenKebabMenuId}
                                />
                            ))
                        )}
                    </motion.div>
                </div>
            </AsyncStateFrame>
        </PageShell>
    );
};

export default WorkspacesScreen;

// Duplicate removed
