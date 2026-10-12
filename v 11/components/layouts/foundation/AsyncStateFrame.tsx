import React from 'react';
import { cn } from '../../../lib/cn';

const getErrorMessage = (error: unknown): string => {
  if (!error) return 'Something went wrong while loading data.';
  if (typeof error === 'string') return error;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong while loading data.';
};

export interface AsyncStateFrameProps<T> {
  data?: T | null;
  isLoading: boolean;
  isRefetching?: boolean;
  error?: unknown;
  isEmpty?: boolean;
  onRetry?: () => void;
  loadingFallback?: React.ReactNode;
  staleLoadingFallback?: React.ReactNode;
  emptyFallback?: React.ReactNode;
  errorFallback?: React.ReactNode | ((error: unknown, retry?: () => void) => React.ReactNode);
  showInlineRefreshError?: boolean;
  className?: string;
  children: React.ReactNode | ((data: T) => React.ReactNode);
}

function DefaultLoadingState() {
  return (
    <div className="space-y-3 rounded-xl border border-border-default bg-surface p-4">
      <div className="h-6 w-2/5 animate-pulse rounded bg-bg-muted" />
      <div className="h-4 w-full animate-pulse rounded bg-bg-muted" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-bg-muted" />
    </div>
  );
}

function DefaultEmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-border-strong bg-surface p-8 text-center">
      <h3 className="text-base font-semibold text-fg-primary">No data yet</h3>
      <p className="mt-1 text-sm text-fg-secondary">Create your first item to get started.</p>
    </div>
  );
}

function DefaultErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-state-error/30 bg-state-error/5 p-4">
      <h3 className="text-sm font-semibold text-state-error">Unable to load this view</h3>
      <p className="mt-1 text-sm text-fg-secondary">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-state-error/40 px-3 text-sm font-medium text-state-error transition-colors hover:bg-state-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-error/30"
        >
          Retry
        </button>
      )}
    </div>
  );
}

function AsyncStateFrame<T>({
  data,
  isLoading,
  isRefetching = false,
  error,
  isEmpty = false,
  onRetry,
  loadingFallback,
  staleLoadingFallback,
  emptyFallback,
  errorFallback,
  showInlineRefreshError = true,
  className,
  children,
}: AsyncStateFrameProps<T>) {
  const hasData = data !== null && data !== undefined;
  const hasFatalError = !!error && !hasData;
  const hasInlineRefreshError = !!error && hasData && showInlineRefreshError;

  if (isLoading && !hasData) {
    return <div className={cn('w-full', className)}>{loadingFallback ?? <DefaultLoadingState />}</div>;
  }

  if (hasFatalError) {
    if (typeof errorFallback === 'function') {
      const fallbackNode = errorFallback(error, onRetry);
      return <div className={cn('w-full', className)}>{typeof fallbackNode === 'object' && !React.isValidElement(fallbackNode) ? String(fallbackNode) : fallbackNode}</div>;
    }
    if (errorFallback) {
      return <div className={cn('w-full', className)}>{typeof errorFallback === 'object' && !React.isValidElement(errorFallback) ? String(errorFallback) : errorFallback}</div>;
    }
    return (
      <div className={cn('w-full', className)}>
        <DefaultErrorState message={getErrorMessage(error)} onRetry={onRetry} />
      </div>
    );
  }

  if (!isLoading && !hasFatalError && isEmpty) {
    return <div className={cn('w-full', className)}>{emptyFallback ?? <DefaultEmptyState />}</div>;
  }

  return (
    <div className={cn('relative w-full', className)}>
      {isRefetching && (
        staleLoadingFallback ?? (
          <div
            className="absolute left-0 top-0 h-0.5 w-full animate-pulse bg-primary-500"
            role="status"
            aria-label="Refreshing content"
          />
        )
      )}

      {hasInlineRefreshError && (
        <div className="mb-3 rounded-lg border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-sm text-fg-secondary">
          <p className="font-medium text-state-warning">Could not refresh latest data.</p>
          <p className="mt-0.5">{getErrorMessage(error)}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 inline-flex min-h-10 items-center rounded-md border border-state-warning/40 px-2.5 text-xs font-semibold text-state-warning transition-colors hover:bg-state-warning/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-warning/30"
            >
              Retry refresh
            </button>
          )}
        </div>
      )}

      {typeof children === 'function' ? children(data as T) : children}
    </div>
  );
}

export default AsyncStateFrame;
