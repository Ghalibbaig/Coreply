/**
 * AgentsContainer — data layer for AllAgentsScreen
 *
 * Fetches workspaces (which embed agents) via React Query.
 * Passes clean data-props to the AllAgentsScreen presenter.
 */

import React, { Suspense, lazy } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useWorkspaces, QK } from '../../hooks/useQueries';
import { AgentsSkeleton } from '../dashboard/skeletons/DashboardSkeletons';
import type { User, Workspace, AgentTemplate } from '../../types';

const AllAgentsScreen = lazy(() => import('../dashboard/AllAgentsScreen'));

interface AgentsContainerProps {
  user: User;
  onOpenAgent: (agentId: string, workspaceId: string) => void;
  onNewAgent: (template?: AgentTemplate) => void;
  showToast: (message: string) => void;
}

export const AgentsContainer: React.FC<AgentsContainerProps> = ({
  user,
  onOpenAgent,
  onNewAgent,
  showToast,
}) => {
  const qc = useQueryClient();
  const { data: workspaces, isLoading, isError, error } = useWorkspaces(user.id);

  const invalidate = () => qc.invalidateQueries({ queryKey: QK.workspaces });

  if (isLoading) return <AgentsSkeleton />;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold text-gray-900 dark:text-white mb-1">Failed to load agents</p>
          <p className="text-xs text-gray-500">{(error as Error)?.message ?? 'Unknown error'}</p>
        </div>
        <button
          onClick={invalidate}
          className="px-4 py-2 bg-primary-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-primary-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <Suspense fallback={<AgentsSkeleton />}>
      <AllAgentsScreen
        workspaces={(workspaces ?? []) as Workspace[]}
        onOpenAgent={onOpenAgent}
        onNewAgent={onNewAgent}
        showToast={showToast}
      />
    </Suspense>
  );
};

export default AgentsContainer;
