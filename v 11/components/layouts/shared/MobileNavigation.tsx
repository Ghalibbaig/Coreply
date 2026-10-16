import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';

export type MobileNavigationItem<T extends string = string> = {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

interface MobileNavigationProps<T extends string> {
  label: string;
  activeId: T | null;
  primaryItems: MobileNavigationItem<T>[];
  secondaryItems: MobileNavigationItem<T>[];
  onSelect: (id: T | null) => void;
  homeLabel?: string;
  moreLabel?: string;
}

const MobileNavigation = <T extends string,>({
  label,
  activeId,
  primaryItems,
  secondaryItems,
  onSelect,
  homeLabel,
  moreLabel = 'More',
}: MobileNavigationProps<T>) => {
  const [isMoreOpen, setIsMoreOpen] = React.useState(false);

  const selectSecondary = (id: T) => {
    onSelect(id);
    setIsMoreOpen(false);
  };

  const homeSelected = homeLabel !== undefined && activeId === null;

  return (
    <>
      <nav
        aria-label={label}
        className="fixed inset-x-0 bottom-0 z-40 shrink-0 border-t border-border-default bg-surface px-1 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(15_23_42_/_0.06)]"
      >
        <div className="grid grid-cols-5 gap-0.5">
          {homeLabel !== undefined && (
            <button
              type="button"
              onClick={() => onSelect(null)}
              aria-current={homeSelected ? 'page' : undefined}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                homeSelected ? 'text-primary-700 dark:text-primary-300' : 'text-fg-muted hover:text-fg-primary'
              }`}
            >
              <span className="h-4 w-4 rounded-md border-2 border-current" aria-hidden="true" />
              <span className="max-w-full truncate">{homeLabel}</span>
            </button>
          )}

          {primaryItems.map(({ id, label: itemLabel, icon: Icon }) => {
            const selected = activeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={selected ? 'page' : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  selected ? 'text-primary-700 dark:text-primary-300' : 'text-fg-muted hover:text-fg-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-full truncate">{itemLabel}</span>
              </button>
            );
          })}

          {secondaryItems.length > 0 && (
            <Dialog.Root open={isMoreOpen} onOpenChange={setIsMoreOpen}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  aria-label="More navigation"
                  className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                    secondaryItems.some(({ id }) => id === activeId)
                      ? 'text-primary-700 dark:text-primary-300'
                      : 'text-fg-muted hover:text-fg-primary'
                  }`}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.8" />
                    <circle cx="12" cy="12" r="1.8" />
                    <circle cx="19" cy="12" r="1.8" />
                  </svg>
                  <span>{moreLabel}</span>
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm" />
                <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[75dvh] overflow-y-auto rounded-t-2xl border border-border-default bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl focus:outline-none">
                  <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border-strong" aria-hidden="true" />
                  <div className="mb-3 flex items-center justify-between px-1">
                    <Dialog.Title className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                      {moreLabel}
                    </Dialog.Title>
                    <Dialog.Close
                      aria-label="Close navigation"
                      className="rounded-md p-1 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="m18 6-12 12M6 6l12 12" />
                      </svg>
                    </Dialog.Close>
                  </div>
                  <Dialog.Description className="sr-only">
                    Choose a workspace module to open.
                  </Dialog.Description>
                  <div className="grid grid-cols-2 gap-2">
                    {secondaryItems.map(({ id, label: itemLabel, icon: Icon }) => {
                      const selected = activeId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => selectSecondary(id)}
                          aria-current={selected ? 'page' : undefined}
                          className={`flex min-h-16 items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                            selected
                              ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-200'
                              : 'border-border-default bg-bg-subtle text-fg-secondary hover:bg-bg-muted'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="text-sm font-medium">{itemLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          )}
        </div>
      </nav>
    </>
  );
};

export default MobileNavigation;
