/**
 * InboxContainer — data layer for UnifiedInboxScreen
 *
 * Resolves workspace data via React Query so the Inbox screen
 * receives a pre-fetched, cached workspaces array rather than
 * pulling it from parent prop-drilling or fetching it twice.
 */

import React, { Suspense, lazy } from 'react';
import { useWorkspaces } from '../../hooks/useQueries';
import { InboxListSkeleton } from '../dashboard/skeletons/DashboardSkeletons';
import type { User } from '../../types';

const UnifiedInboxScreen = lazy(() => import('../dashboard/UnifiedInboxScreen'));

interface InboxContainerProps {
  user: User;
  initialConversationId?: string | null;
  onConversationIdReset?: () => void;
  onBookingClick?: (date: Date) => void;
  onBack?: () => void;
  brandLabel?: string;
}

export const InboxContainer: React.FC<InboxContainerProps> = ({
  user,
  initialConversationId,
  onConversationIdReset,
  onBookingClick,
  onBack,
  brandLabel,
}) => {
  const { data: workspaces, isLoading, isError } = useWorkspaces(user.id);

  if (isLoading) return <InboxListSkeleton count={8} />;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />
          </svg>
        </div>
        <p className="text-sm font-bold text-gray-900 dark:text-white">Failed to load inbox</p>
      </div>
    );
  }

  return (
    <Suspense fallback={<InboxListSkeleton count={8} />}>
      <div className="h-full w-full">
        <UnifiedInboxScreen
          workspaces={workspaces ?? []}
          initialConversationId={initialConversationId}
          onConversationIdReset={onConversationIdReset}
          onBookingClick={onBookingClick}
          brandLabel={brandLabel}
          onBrandClick={onBack}
          showWorkspaceSelector={true}
        />
      </div>
    </Suspense>
  );
};

export default InboxContainer;
