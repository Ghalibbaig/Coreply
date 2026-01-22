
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
)
