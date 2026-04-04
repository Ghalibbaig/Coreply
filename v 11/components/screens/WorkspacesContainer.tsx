/**
 * WorkspacesContainer — data layer for WorkspacesScreen
 *
 * Pattern: Container (owns queries + mutations) → Presenter (pure rendering)
 * The presenter is the existing WorkspacesScreen component.
 */

import React, { Suspense, lazy } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useWorkspaces, QK } from '../../hooks/useQueries';
import { supabase } from '../../lib/supabase';
import { WorkspacesSkeleton } from '../dashboard/skeletons/DashboardSkeletons';
import type { User, Workspace, Agent } from '../../types';

const WorkspacesScreen = lazy(() => import('../dashboard/WorkspacesScreen'));

interface WorkspacesContainerProps {
  user: User;
  onOpenWorkspace: (workspaceId: string) => void;
  onNewWorkspace: () => void;
  onEditWorkspace: (workspace: Workspace) => void;
  onDeleteWorkspace: (workspace: Workspace) => void;
  showToast: (message: string) => void;
}

export const WorkspacesContainer: React.FC<WorkspacesContainerProps> = ({
  user,
  onOpenWorkspace,
  onNewWorkspace,
  onEditWorkspace,
  onDeleteWorkspace,
  showToast,
}) => {
  const qc = useQueryClient();
  const { data: workspaces, isLoading, isError, error } = useWorkspaces(user.id);

  // Separate agent count query — more reliable than Supabase join
  const wsIds = (workspaces ?? []).map(w => w.id);
  const { data: agentRows } = useQuery({
    queryKey: ['agent-counts', wsIds.join('_')],
    enabled: wsIds.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from('agents').select('id, workspace_id').in('workspace_id', wsIds);
      return data || [];
    },
  });

  const workspacesWithCounts: Workspace[] = (workspaces ?? []).map(ws => ({
    ...ws,
    agents: (agentRows || []).filter((a: any) => a.workspace_id === ws.id) as Agent[],
  }));

  // Optimistically refresh after a create / delete event from parent
  const invalidate = () => qc.invalidateQueries({ queryKey: QK.workspaces });

  if (isLoading) return <WorkspacesSkeleton />;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold text-gray-900 dark:text-white mb-1">Failed to load workspaces</p>
          <p className="text-xs text-gray-500">{(error as Error)?.message ?? 'Unknown error'}</p>
        </div>
        <button
          onClick={invalidate}
          className="px-4 py-2 bg-indigo-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-indigo-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <Suspense fallback={<WorkspacesSkeleton />}>
      <WorkspacesScreen
        workspaces={workspacesWithCounts}
        user={user}
        onOpenWorkspace={onOpenWorkspace}
        onNewWorkspace={onNewWorkspace}
        onEditWorkspace={onEditWorkspace}
        onDeleteWorkspace={onDeleteWorkspace}
        showToast={showToast}
      />
    </Suspense>
  );
};

export default WorkspacesContainer;
