
import React from 'react';

export const CardSkeleton: React.FC = () => (
    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 flex flex-col animate-pulse">
        <div className="flex-grow">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
                    <div>
                        <div className="h-5 w-32 bg-gray-200 dark:bg-gray-700 rounded-md mb-2"></div>
                        <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
            </div>
        </div>
        <div className="mt-6 border-t border-gray-100 dark:border-gray-700/50 pt-4 flex items-center justify-end">
             <div className="h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
        </div>
    </div>
);

export const AgentCardSkeleton: React.FC = () => (
    <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 flex flex-col animate-pulse">
        <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700"></div>
                 <div>
                    <div className="h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded mb-1.5"></div>
                    <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
                 </div>
            </div>
            <div className="h-6 w-16 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
        </div>
        <div className="flex-grow"></div>
        <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100 dark:border-gray-700/50">
            <div className="flex items-center gap-2">
                 <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded"></div>
                <div className="flex -space-x-2">
                    <div className="w-6 h-6 bg-gray-200 dark:bg-gray-700 rounded-full ring-2 ring-white dark:ring-gray-800/50"></div>
                    <div className="w-6 h-6 bg-gray-200 dark:bg-gray-700 rounded-full ring-2 ring-white dark:ring-gray-800/50"></div>
                </div>
            </div>
            <div className="h-5 w-12 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
    </div>
);

/** Skeleton for inbox conversation list items */
export const InboxSkeleton: React.FC = () => (
    <div className="animate-pulse space-y-3 p-4">
        {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
                <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full shrink-0"></div>
                <div className="flex-1 min-w-0">
                    <div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                    <div className="h-3 w-48 bg-gray-200 dark:bg-gray-700 rounded"></div>
                </div>
                <div className="h-3 w-10 bg-gray-200 dark:bg-gray-700 rounded"></div>
            </div>
        ))}
    </div>
);

/** Skeleton for analytics KPI cards */
export const AnalyticsSkeleton: React.FC = () => (
    <div className="animate-pulse p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-5">
                    <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded mb-3"></div>
                    <div className="h-8 w-16 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                    <div className="h-3 w-12 bg-gray-200 dark:bg-gray-700 rounded"></div>
                </div>
            ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[...Array(2)].map((_, i) => (
                <div key={i} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6 h-64"></div>
            ))}
        </div>
    </div>
);

/** Skeleton for table/list layouts */
export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
    <div className="animate-pulse p-4 space-y-3">
        <div className="flex items-center gap-4 border-b border-gray-100 dark:border-white/5 pb-3 mb-3">
            {[...Array(4)].map((_, i) => (
                <div key={i} className="h-3 w-24 bg-gray-200 dark:bg-gray-700 rounded flex-1"></div>
            ))}
        </div>
        {[...Array(rows)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-3">
                <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full shrink-0"></div>
                {[...Array(3)].map((_, j) => (
                    <div key={j} className="h-4 bg-gray-200 dark:bg-gray-700 rounded flex-1"></div>
                ))}
            </div>
        ))}
    </div>
);
