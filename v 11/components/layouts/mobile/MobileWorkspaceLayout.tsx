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
  primaryTabs: MobileTabItem[];
  secondaryTabs?: MobileTabItem[];
  onSelectTab: (tabId: string | null) => void;
  onBack: () => void;
  children: React.ReactNode;
}

const MobileWorkspaceLayout: React.FC<MobileWorkspaceLayoutProps> = ({
  workspaceName,
  workspaceColor,
  activeTab,
  primaryTabs,
  secondaryTabs = [],
  onSelectTab,
  onBack,
  children,
}) => (
  <div className="flex h-full w-full flex-col bg-app text-fg-primary">
    <header className="z-10 flex min-h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center gap-3 border-b border-border-default bg-surface px-3 pb-0 pt-[env(safe-area-inset-top)]">
      <MobileNavigation
        label="Workspace navigation"
        activeId={activeTab}
        primaryItems={primaryTabs.slice(0, 3)}
        secondaryItems={[...primaryTabs.slice(3), ...secondaryTabs]}
        onSelect={onSelectTab}
        homeLabel="Overview"
        backLabel="All workspaces"
        onBack={onBack}
      />
      <div className="flex min-w-0 items-center gap-2">
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold"
          style={{
            color: workspaceColor || '#2563eb',
            backgroundColor: `${workspaceColor || '#2563eb'}22`,
          }}
          aria-hidden="true"
        >
          {workspaceName.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-fg-muted">Workspace</p>
          <p className="truncate text-sm font-semibold">{workspaceName}</p>
        </div>
      </div>
    </header>

    <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-subtle p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {children}
    </main>
  </div>
);

export default MobileWorkspaceLayout;
