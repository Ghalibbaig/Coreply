import React, { useEffect, useMemo, useState } from 'react';
import { cn } from '../../../lib/cn';
import { SHELL_DIMENSIONS, Z_INDEX_SCALE } from './layoutTokens';

type MaybeControlledBoolean = {
  value?: boolean;
  defaultValue?: boolean;
  onChange?: (next: boolean) => void;
};

const useControllableBoolean = ({ value, defaultValue = false, onChange }: MaybeControlledBoolean) => {
  const [internal, setInternal] = useState(defaultValue);
  const isControlled = typeof value === 'boolean';
  const current = isControlled ? value : internal;

  const setCurrent = (next: boolean) => {
    if (!isControlled) {
      setInternal(next);
    }
    onChange?.(next);
  };

  return [current, setCurrent] as const;
};

export interface AppShellProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  sidebar?: React.ReactNode;
  mobileNav?: React.ReactNode;
  commandPalette?: React.ReactNode;
  toastHost?: React.ReactNode;
  isSidebarCollapsed?: boolean;
  sidebarOpen?: boolean;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  onCommandPaletteToggle?: () => void;
  sidebarAriaLabel?: string;
  className?: string;
  contentClassName?: string;
}

const AppShell: React.FC<AppShellProps> = ({
  children,
  header,
  sidebar,
  mobileNav,
  commandPalette,
  toastHost,
  isSidebarCollapsed = false,
  sidebarOpen,
  defaultSidebarOpen = false,
  onSidebarOpenChange,
  onCommandPaletteToggle,
  sidebarAriaLabel = 'Primary navigation',
  className,
  contentClassName,
}) => {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useControllableBoolean({
    value: sidebarOpen,
    defaultValue: defaultSidebarOpen,
    onChange: onSidebarOpenChange,
  });

  const sidebarWidthClass = isSidebarCollapsed
    ? SHELL_DIMENSIONS.sidebarCollapsed
    : SHELL_DIMENSIONS.sidebarExpanded;

  const hasMobileNav = !!mobileNav;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onCommandPaletteToggle?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCommandPaletteToggle]);

  const mainPaddingClass = useMemo(() => {
    if (!hasMobileNav) return '';
    return 'pb-[calc(theme(spacing.16)+env(safe-area-inset-bottom))] md:pb-0';
  }, [hasMobileNav]);

  return (
    <div className={cn('h-dvh min-h-[100dvh] w-full overflow-hidden bg-app text-fg-primary', className)}>
      <div className="flex h-full min-h-0 flex-col">
        {header && (
          <header
            className={cn(
              'sticky top-0 shrink-0 border-b border-border-default bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/75',
              Z_INDEX_SCALE.appHeader,
              SHELL_DIMENSIONS.mobileHeaderHeight,
              'md:h-14',
              'pt-[env(safe-area-inset-top)]'
            )}
          >
            {header}
          </header>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {sidebar && (
            <aside
              className={cn(
                'hidden shrink-0 border-r border-border-default bg-surface md:flex md:min-h-0 md:flex-col',
                sidebarWidthClass
              )}
              aria-label={sidebarAriaLabel}
            >
              {sidebar}
            </aside>
          )}

          <main
            id="app-shell-main"
            role="main"
            className={cn('min-h-0 flex-1 overflow-hidden', mainPaddingClass, contentClassName)}
          >
            {children}
          </main>
        </div>
      </div>

      {sidebar && (
        <>
          <div
            className={cn(
              'fixed inset-0 bg-black/45 transition-opacity duration-200 md:hidden',
              Z_INDEX_SCALE.drawer,
              isMobileDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            )}
            onClick={() => setIsMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className={cn(
              'fixed inset-y-0 left-0 w-[280px] max-w-[86vw] border-r border-border-default bg-surface shadow-elev-3 transition-transform duration-200 md:hidden',
              Z_INDEX_SCALE.drawer,
              isMobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
            )}
            aria-label={sidebarAriaLabel}
            aria-hidden={!isMobileDrawerOpen}
          >
            <div className="h-full min-h-0 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
              {sidebar}
            </div>
          </aside>
        </>
      )}

      {mobileNav && (
        <nav
          className={cn(
            'fixed inset-x-0 bottom-0 border-t border-border-default bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/75 md:hidden',
            Z_INDEX_SCALE.nav,
            SHELL_DIMENSIONS.mobileBottomNavHeight,
            'pb-[env(safe-area-inset-bottom)]'
          )}
          aria-label="Mobile navigation"
        >
          {mobileNav}
        </nav>
      )}

      {commandPalette}
      {toastHost}
    </div>
  );
};

export default AppShell;
