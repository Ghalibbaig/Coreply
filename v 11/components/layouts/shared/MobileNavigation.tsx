import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Home, Menu, X, type LucideIcon } from 'lucide-react';

export type MobileNavigationItem<T extends string = string> = {
  id: T;
  label: string;
  icon: LucideIcon;
};

interface MobileNavigationProps<T extends string> {
  label: string;
  activeId: T | null;
  primaryItems: MobileNavigationItem<T>[];
  secondaryItems: MobileNavigationItem<T>[];
  onSelect: (id: T | null) => void;
  homeLabel?: string;
  backLabel?: string;
  onBack?: () => void;
}

const MobileNavigation = <T extends string,>({
  label,
  activeId,
  primaryItems,
  secondaryItems,
  onSelect,
  homeLabel,
  backLabel,
  onBack,
}: MobileNavigationProps<T>) => {
  const [isOpen, setIsOpen] = React.useState(false);

  const selectItem = (id: T | null) => {
    onSelect(id);
    setIsOpen(false);
  };

  const items = [...primaryItems, ...secondaryItems];

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Open navigation menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Menu className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(86vw,320px)] flex-col border-r border-border-default bg-surface p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-elev-3 focus:outline-none">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-border-default pb-4">
            <Dialog.Title className="min-w-0 truncate text-sm font-semibold text-fg-primary">{label}</Dialog.Title>
            <Dialog.Close
              aria-label="Close navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Choose a section to open.</Dialog.Description>

          <nav aria-label={label} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain">
            {homeLabel && (
              <button
                type="button"
                onClick={() => selectItem(null)}
                aria-current={activeId === null ? 'page' : undefined}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  activeId === null
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                    : 'text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary'
                }`}
              >
                <Home className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span>{homeLabel}</span>
              </button>
            )}

            {items.map(({ id, label: itemLabel, icon: Icon }) => {
              const selected = activeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectItem(id)}
                  aria-current={selected ? 'page' : undefined}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                    selected
                      ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                      : 'text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>{itemLabel}</span>
                </button>
              );
            })}
          </nav>

          {onBack && backLabel && (
            <div className="mt-3 border-t border-border-default pt-3">
              <button
                type="button"
                onClick={() => {
                  onBack();
                  setIsOpen(false);
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-fg-secondary transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span>{backLabel}</span>
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default MobileNavigation;
