import React, { useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: ModalSize;
  showClose?: boolean;
  /** Prevent close on Escape or backdrop interaction. */
  persistent?: boolean;
  className?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const sizeClasses: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[95vw]',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  size = 'md',
  showClose = true,
  persistent = false,
  className = '',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal-backdrop)] bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in" />
        <Dialog.Content
          aria-label={title ? undefined : 'Dialog'}
          onEscapeKeyDown={(event) => { if (persistent) event.preventDefault(); }}
          onPointerDownOutside={(event) => { if (persistent) event.preventDefault(); }}
          className={[
            'fixed left-1/2 top-1/2 z-[var(--z-modal)] flex max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border-default bg-surface text-fg-primary shadow-elev-4 outline-none',
            'data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95',
            sizeClasses[size],
            size === 'full' ? 'max-h-[95dvh]' : '',
            className,
          ].join(' ')}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-default px-5 py-4 sm:px-6">
            <div className="min-w-0">
              {title ? (
                <Dialog.Title className="text-base font-semibold text-fg-primary">{title}</Dialog.Title>
              ) : (
                <Dialog.Title className="sr-only">Dialog</Dialog.Title>
              )}
              {subtitle && <Dialog.Description className="mt-1 text-sm text-fg-secondary">{subtitle}</Dialog.Description>}
            </div>
            {showClose && (
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close dialog"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-bg-muted hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m3 3 10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </Dialog.Close>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>

          {footer && (
            <div className="shrink-0 border-t border-border-default px-5 py-4 sm:px-6">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default Modal;
