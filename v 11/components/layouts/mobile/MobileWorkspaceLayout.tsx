import React from 'react';
import type { LucideIcon } from 'lucide-react';
import MobileNavigation from '../shared/MobileNavigation';

export type MobileTabItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

interface MobileWorkspaceLayoutProps {
  workspaceName: string;
  workspaceColor?: string;
  activeTab: string | null;
  bottomTabs: MobileTabItem[];
  secondaryTabs?: MobileTabItem[];
  onSelectTab: (tabId: string | null) => void;
  onBack: () => void;
  children: React.ReactNode;
}

const MobileWorkspaceLayout: React.FC<MobileWorkspaceLayoutProps> = ({
  workspaceName,
  workspaceColor,
  activeTab,
  bottomTabs,
  secondaryTabs = [],
  onSelectTab,
  onBack,
  children,
}) => (
  <div className="flex h-full w-full flex-col bg-app text-fg-primary">
    <header className="z-10 flex h-12 shrink-0 items-center justify-between border-b border-border-default bg-surface px-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border-default px-2.5 text-sm font-medium transition-colors hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Back to workspaces"
      >
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold"
          style={{
            color: workspaceColor || '#2563eb',
            backgroundColor: `${workspaceColor || '#2563eb'}22`,
          }}
          aria-hidden="true"
        >
          {workspaceName.slice(0, 1).toUpperCase()}
        </span>
        Back
      </button>

      <div className="min-w-0 text-right">
        <p className="text-[10px] font-medium text-fg-muted">Workspace</p>
        <p className="truncate text-sm font-semibold">{workspaceName}</p>
      </div>
    </header>

    <main className="min-h-0 flex-1 overflow-y-auto bg-bg-subtle p-4 pb-24">{children}</main>

    <MobileNavigation
      label="Workspace navigation"
      moreLabel="More modules"
      activeId={activeTab}
      primaryItems={bottomTabs.slice(0, 3)}
      secondaryItems={secondaryTabs}
      onSelect={onSelectTab}
      homeLabel="Home"
    />
  </div>
);

export default MobileWorkspaceLayout;
