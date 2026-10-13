import React from 'react';
import { cn } from '../../../lib/cn';
import { SHELL_DIMENSIONS, SHELL_SPACING, Z_INDEX_SCALE } from './layoutTokens';

export interface PageShellProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  breadcrumbs?: React.ReactNode;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  stickyHeader?: boolean;
  stickyToolbar?: boolean;
  compactOnMobile?: boolean;
  maxWidthClassName?: string;
  className?: string;
  viewportClassName?: string;
  bodyClassName?: string;
}

const PageShell: React.FC<PageShellProps> = ({
  title,
  subtitle,
  breadcrumbs,
  actions,
  toolbar,
  children,
  stickyHeader = false,
  stickyToolbar = true,
  compactOnMobile = true,
  maxWidthClassName = SHELL_DIMENSIONS.contentMaxWidth,
  className,
  viewportClassName,
  bodyClassName,
}) => {
  const hasHeader = !!(title || subtitle || breadcrumbs || actions);

  return (
    <section className={cn('flex h-full min-h-0 flex-col', className)}>
      {hasHeader && (
        <div
          className={cn(
            'shrink-0 border-b border-border-default bg-white/95 dark:bg-[#0b1220]/95 backdrop-blur',
            stickyHeader && `sticky top-0 ${Z_INDEX_SCALE.pageHeader}`
          )}
        >
          <div
            className={cn(
              'mx-auto w-full',
              maxWidthClassName,
              compactOnMobile ? 'px-4 py-3 md:px-6 md:py-4' : `${SHELL_SPACING.mobile} ${SHELL_SPACING.desktop}`
            )}
          >
            {breadcrumbs && <div className="mb-2 text-xs text-fg-muted">{breadcrumbs}</div>}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                {title && <h1 className="truncate text-xl font-black tracking-tight text-fg-primary md:text-2xl">{title}</h1>}
                {subtitle && <p className="mt-1 text-sm leading-5 text-fg-secondary">{subtitle}</p>}
              </div>
              {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
            </div>
          </div>
        </div>
      )}

      {toolbar && (
        <div
          className={cn(
            'shrink-0 border-b border-border-default bg-surface',
            stickyToolbar && `sticky top-0 ${Z_INDEX_SCALE.pageHeader}`
          )}
        >
          <div className={cn('mx-auto w-full px-4 py-3 md:px-6', maxWidthClassName)}>{toolbar}</div>
        </div>
      )}

      <div className={cn('min-h-0 flex-1 overflow-y-auto bg-[#f8fafc] dark:bg-[#020617]', viewportClassName)}>
        <div
          className={cn(
            'mx-auto h-full w-full',
            maxWidthClassName,
            compactOnMobile ? 'px-4 py-5 md:px-6 md:py-7' : `${SHELL_SPACING.mobile} ${SHELL_SPACING.desktop}`,
            bodyClassName
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
};

export default PageShell;
