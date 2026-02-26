/**
 * WorkspacesSkeleton — loading placeholder for the workspaces list screen.
 * Matches the visual shape of a WorkspacesScreen card grid.
 */
import React from 'react';
import { Skeleton, SkeletonRow } from '../../atoms/Skeleton';

const shimmerBar = (w: string, h = '12px', className = '') => (
  <Skeleton variant="rect" width={w} height={h} className={`rounded-full ${className}`} />
);

const WorkspaceCard = () => (
  <div className="bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-white/5 rounded-2xl p-5 flex flex-col gap-4 shadow-sm">
    <div className="flex items-center gap-3">
      <Skeleton variant="rect" width={48} height={48} className="rounded-2xl" />
      <div className="flex-1 flex flex-col gap-2">
        {shimmerBar('60%', '14px')}
        {shimmerBar('40%', '10px')}
      </div>
    </div>
    <div className="flex gap-2">
      <Skeleton variant="badge" width={56} />
      <Skeleton variant="badge" width={40} />
    </div>
    <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-white/5">
      {shimmerBar('45%', '10px')}
      <Skeleton variant="rect" width={80} height={32} className="rounded-xl" />
    </div>
  </div>
);

export const WorkspacesSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="flex flex-col gap-6 p-6 sm:p-8 w-full max-w-5xl mx-auto">
    {/* Header */}
    <div className="flex items-center justify-between">
      <div className="flex flex-col gap-2">
        {shimmerBar('180px', '24px')}
        {shimmerBar('120px', '14px')}
      </div>
      <Skeleton variant="rect" width={140} height={40} className="rounded-2xl" />
    </div>
    {/* Search bar */}
    <Skeleton variant="rect" height={44} className="rounded-2xl w-full max-w-xs" />
    {/* Cards grid */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => <WorkspaceCard key={i} />)}
    </div>
  </div>
);

// ── Agents skeleton ─────────────────────────────────────────────────────────

const AgentCard = () => (
  <div className="bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-white/5 rounded-2xl p-5 flex flex-col gap-4 shadow-sm">
    <div className="flex items-start gap-3">
      <Skeleton variant="rect" width={52} height={52} className="rounded-2xl shrink-0" />
      <div className="flex-1 flex flex-col gap-2">
        {shimmerBar('70%', '14px')}
        {shimmerBar('50%', '10px')}
        {shimmerBar('90%', '10px')}
      </div>
    </div>
    <div className="flex gap-2">
      {[40, 48, 44].map((w, i) => <Skeleton key={i} variant="badge" width={w} />)}
    </div>
    <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
      <Skeleton variant="rect" height={36} className="rounded-xl flex-1" />
      <Skeleton variant="rect" width={36} height={36} className="rounded-xl" />
    </div>
  </div>
);

export const AgentsSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="flex flex-col gap-6 p-6 sm:p-8 w-full max-w-5xl mx-auto">
    <div className="flex items-center justify-between">
      <div className="flex flex-col gap-2">
        {shimmerBar('150px', '24px')}
        {shimmerBar('200px', '12px')}
      </div>
      <Skeleton variant="rect" width={130} height={40} className="rounded-2xl" />
    </div>
    <div className="flex gap-3">
      {[100, 80, 90, 70].map((w, i) => (
        <Skeleton key={i} variant="rect" width={w} height={36} className="rounded-xl" />
      ))}
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => <AgentCard key={i} />)}
    </div>
  </div>
);

// ── Conversation list skeleton ───────────────────────────────────────────────

const ConvRow = () => (
  <div className="flex items-center gap-3 p-3 rounded-2xl">
    <Skeleton variant="avatar" width={44} height={44} className="shrink-0" />
    <div className="flex-1 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        {shimmerBar('55%', '11px')}
        {shimmerBar('50px', '10px')}
      </div>
      {shimmerBar('75%', '10px')}
    </div>
  </div>
);

export const InboxListSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="flex flex-col gap-1 p-2">
    {Array.from({ length: count }).map((_, i) => <ConvRow key={i} />)}
  </div>
);

// ── Dashboard overview skeleton ──────────────────────────────────────────────

export const DashboardSkeleton: React.FC = () => (
  <div className="flex flex-col gap-6 p-6 sm:p-8 w-full">
    {/* stat cards */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-white/5 rounded-2xl p-4 flex flex-col gap-3">
          <Skeleton variant="rect" width={32} height={32} className="rounded-xl" />
          {shimmerBar('80%', '22px')}
          {shimmerBar('60%', '12px')}
        </div>
      ))}
    </div>
    {/* table/list area */}
    <div className="bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-white/5 rounded-2xl p-5 flex flex-col gap-4">
      {shimmerBar('30%', '18px')}
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </div>
  </div>
);

export default WorkspacesSkeleton;
