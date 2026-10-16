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
    <div className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[var(--z-toast)] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 slide-in-from-top-2 fade-in duration-300">
      <div role="status" aria-live="polite" aria-atomic="true" className="flex items-center gap-3 rounded-lg border border-border-default bg-surface px-4 py-3 text-sm text-fg-primary shadow-elev-3">
        <CheckCircleIcon className="h-5 w-5 shrink-0 text-state-success" />
        <span className="min-w-0 flex-1 font-medium">{message}</span>
        <button type="button" onClick={onClose} aria-label="Dismiss notification" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-bg-muted hover:text-fg-primary">
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
};