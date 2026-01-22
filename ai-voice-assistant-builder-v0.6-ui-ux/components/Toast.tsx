import React, { useEffect } from 'react';
import { CheckCircleIcon } from './icons/CheckCircleIcon';

interface ToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, isVisible, onClose }) => {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  if (!isVisible) return null;

  return (
    <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] animate-in slide-in-from-top-2 fade-in duration-300">
      <div className="bg-gray-800 text-white dark:bg-gray-100 dark:text-gray-900 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 border border-gray-700 dark:border-gray-200">
        <CheckCircleIcon className="w-5 h-5 text-green-400 dark:text-green-500" />
        <span className="font-medium text-sm tracking-wide">{message}</span>
      </div>
    </div>
  );
};