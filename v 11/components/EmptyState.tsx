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
  <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 md:p-12 animate-in fade-in duration-500">
    {icon && (
      <div className="w-14 h-14 sm:w-20 sm:h-20 bg-gradient-to-br from-primary-500/10 to-purple-500/10 dark:from-primary-500/20 dark:to-purple-500/20 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-4 sm:mb-6 text-primary-500 dark:text-primary-400">
        {icon}
      </div>
    )}
    <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-1 sm:mb-2 text-center">{title}</h3>
    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-xs sm:max-w-md text-center mb-6 sm:mb-8 leading-relaxed">{description}</p>
    <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 w-full justify-center">
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs sm:text-sm rounded-xl sm:rounded-2xl transition-all shadow-md sm:shadow-lg shadow-primary-500/25 active:scale-95"
        >
          {actionLabel}
        </button>
      )}
      {secondaryLabel && onSecondary && (
        <button
          onClick={onSecondary}
          className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 font-semibold text-xs sm:text-sm rounded-xl sm:rounded-2xl transition-all border border-gray-200 dark:border-white/10"
        >
          {secondaryLabel}
        </button>
      )}
    </div>
  </div>
);

export default EmptyState;
