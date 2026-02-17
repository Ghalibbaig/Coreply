import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => (
  <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 animate-in fade-in duration-500">
    {icon && (
      <div className="w-20 h-20 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 dark:from-indigo-500/20 dark:to-purple-500/20 rounded-3xl flex items-center justify-center mb-6 text-indigo-500 dark:text-indigo-400">
        {icon}
      </div>
    )}
    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2 text-center">{title}</h3>
    <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md text-center mb-8 leading-relaxed">{description}</p>
    <div className="flex flex-col sm:flex-row items-center gap-3">
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-2xl transition-all shadow-lg shadow-indigo-500/25 active:scale-95"
        >
          {actionLabel}
        </button>
      )}
      {secondaryLabel && onSecondary && (
        <button
          onClick={onSecondary}
          className="px-6 py-3 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 font-semibold text-sm rounded-2xl transition-all border border-gray-200 dark:border-white/10"
        >
          {secondaryLabel}
        </button>
      )}
    </div>
  </div>
);

export default EmptyState;
