import React from 'react';
import { Search } from 'lucide-react';

interface DesktopTopbarProps {
  workspaceName: string;
  currentSection: string;
  onOpenCommandPalette: () => void;
}

const DesktopTopbar: React.FC<DesktopTopbarProps> = ({
  workspaceName,
  currentSection,
  onOpenCommandPalette,
}) => {
  return (
    <header className="z-10 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border-default bg-surface px-4 text-fg-primary md:px-6">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-fg-muted">{workspaceName}</p>
        <h1 className="truncate text-sm font-semibold text-fg-primary md:text-base">{currentSection}</h1>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border-default bg-bg-subtle px-3 text-sm font-medium text-fg-secondary transition-colors hover:border-lavender-strong hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          title="Open command palette"
          aria-label="Open command palette"
        >
          <Search className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          <span>Search</span>
          <kbd className="rounded border border-border-default bg-surface px-1.5 py-0.5 text-[10px] font-medium text-fg-muted">Ctrl+K</kbd>
        </button>
      </div>
    </header>
  );
};

export default DesktopTopbar;
