import React from 'react';
import { CheckCircleIcon } from './icons/CheckCircleIcon';

interface ToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, isVisible, onClose }) => {
  if (!isVisible) return null;

  return (
    <div className="fixed top-3 sm:top-6 left-1/2 transform -translate-x-1/2 z-[100] slide-in-from-top-2 fade-in duration-300 w-[95vw] max-w-xs sm:max-w-md">
      <div className="bg-gray-800 text-white dark:bg-gray-100 dark:text-gray-900 px-3 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-full shadow-xl sm:shadow-2xl flex items-center gap-2 sm:gap-3 border border-gray-700 dark:border-gray-200">
        <CheckCircleIcon className="w-4 h-4 sm:w-5 sm:h-5 text-green-400 dark:text-green-500" />
        <span className="font-medium text-xs sm:text-sm tracking-wide">{message}</span>
      </div>
    </div>
  );
};