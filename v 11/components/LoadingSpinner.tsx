import React from 'react';

const LoadingSpinner: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <div className="flex-1 flex flex-col items-center justify-center gap-6 bg-white dark:bg-[#020617] min-h-[300px]">
    <div className="relative">
      <div className="w-12 h-12 border-4 border-primary-500/20 rounded-full"></div>
      <div className="absolute top-0 left-0 w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
    <p className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-widest animate-pulse">{message}</p>
  </div>
);

export default LoadingSpinner;
