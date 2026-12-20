import React from 'react';
import { MenuVerticalIcon } from '../icons/MenuVerticalIcon';
import { EditIcon } from '../icons/EditIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { BotIcon } from '../icons/BotIcon';
import Button from '../atoms/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../atoms/DropdownMenu';

interface WorkspaceCardProps {
  workspace: any;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  openKebabMenuId?: string | null;
  setOpenKebabMenuId?: (id: string | null) => void;
}

const WorkspaceCard: React.FC<WorkspaceCardProps> = ({ workspace, onOpen, onEdit, onDelete }) => {
  const agents = Array.isArray(workspace.agents) ? workspace.agents : [];
  const liveCount = agents.filter((agent: { status?: string }) => agent.status === 'Live').length;
  const accent = workspace.accent_color || workspace.color || '#2563eb';
  const initial = String(workspace.name || 'W').trim().charAt(0).toUpperCase();
  const plan = String(workspace.currentPlanId || workspace.plan_id || 'starter');

  return (
    <article className="group flex flex-col rounded-xl border border-border-default bg-surface p-4 transition-colors hover:border-primary-300 dark:hover:border-primary-500/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: accent }}>
            {initial}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-fg-primary">{workspace.name}</h3>
            <p className="mt-0.5 truncate text-xs capitalize text-fg-muted">{workspace.role || 'Admin'} · {plan}</p>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary"
              aria-label={`Actions for ${workspace.name}`}
            >
              <MenuVerticalIcon className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={onOpen}>
              <BotIcon className="h-4 w-4 text-primary-600" /> Open workspace
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onEdit}>
              <EditIcon className="h-4 w-4 text-primary-600" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onDelete} className="text-state-error focus:bg-state-error/10 focus:text-state-error">
              <TrashIcon className="h-4 w-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-bg-subtle px-3 py-2">
          <p className="text-[11px] text-fg-muted">Agents</p>
          <p className="text-sm font-semibold text-fg-primary">{agents.length}</p>
        </div>
        <div className="rounded-lg bg-bg-subtle px-3 py-2">
          <p className="text-[11px] text-fg-muted">Channels</p>
          <p className="text-sm font-semibold text-fg-primary">{workspace.channelsConnected || 0}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-default pt-3">
        <p className="text-xs text-fg-muted">{liveCount} live</p>
        <Button type="button" size="sm" onClick={onOpen}>Open</Button>
      </div>
    </article>
  );
};

export default WorkspaceCard;
