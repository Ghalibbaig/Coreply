import React, { useState } from 'react';
import { PlusIcon } from '../icons/PlusIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import Button from '../atoms/Button';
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
    const filteredWorkspaces = workspaces.filter((w: any) => w.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <PageShell
            title="Workspaces"
            subtitle="Open an environment, then manage its agents, inbox, and channels."
            actions={<Button onClick={onNewWorkspace} leftIcon={<PlusIcon className="h-4 w-4" />}>New workspace</Button>}
            toolbar={
                <div className="relative w-full max-w-sm">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search workspaces"
                        aria-label="Search workspaces"
                        className="h-9 w-full rounded-lg border border-border-default bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary-400"
                    />
                </div>
            }
        >
            <AsyncStateFrame isLoading={false} isEmpty={filteredWorkspaces.length === 0}>
                {filteredWorkspaces.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
                        <BriefcaseIcon className="mx-auto mb-3 h-8 w-8 text-fg-muted" />
                        <h2 className="text-base font-semibold text-fg-primary">No workspaces found</h2>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-fg-secondary">Create a workspace to start building agents.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {filteredWorkspaces.map((ws: any, index: number) => (
                            <WorkspaceCard
                                key={typeof ws.id === 'string' || typeof ws.id === 'number' ? ws.id : index}
                                workspace={ws}
                                onOpen={() => onOpenWorkspace(ws.id)}
                                onEdit={() => onEditWorkspace(ws)}
                                onDelete={() => onDeleteWorkspace(ws)}
                            />
                        ))}
                    </div>
                )}
            </AsyncStateFrame>
        </PageShell>
    );
};

export default WorkspacesScreen;

// Duplicate removed
