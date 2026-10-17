import React from 'react';
import DesktopCommandPalette, { type CommandPaletteItem } from './DesktopCommandPalette';
import DesktopTopbar from './DesktopTopbar';
import { Home, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import SidebarNavItem from '../shared/SidebarNavItem';

export type DesktopNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

interface DesktopWorkspaceLayoutProps {
  workspaceName: string;
  workspaceColor?: string;
  activeTab: string | null;
  navItems: DesktopNavItem[];
  onSelectTab: (tabId: string | null) => void;
  onBack: () => void;
  children: React.ReactNode;
}

const DesktopWorkspaceLayout: React.FC<DesktopWorkspaceLayoutProps> = ({
  workspaceName,
  workspaceColor,
  activeTab,
  navItems,
  onSelectTab,
  onBack,
  children,
}) => {
  const [isPaletteOpen, setIsPaletteOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  const currentSection = activeTab ? navItems.find((item) => item.id === activeTab)?.label || 'Workspace' : 'Overview';

  const commandItems = React.useMemo<CommandPaletteItem[]>(() => {
    return [
      {
        id: 'go-home',
        label: 'Go to Overview',
        hint: 'Workspace dashboard',
        onSelect: () => onSelectTab(null),
      },
      {
        id: 'go-back',
        label: 'Back to Workspaces',
        hint: 'Return to workspace list',
        onSelect: onBack,
      },
      ...navItems.map((item) => ({
        id: `tab-${item.id}`,
        label: `Open ${item.label}`,
        hint: 'Module navigation',
        onSelect: () => onSelectTab(item.id),
      })),
    ];
  }, [navItems, onBack, onSelectTab]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsPaletteOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="h-full w-full bg-app text-fg-primary">
      <div
        className="grid h-full bg-app"
        style={{
          gridTemplateColumns: `var(${isSidebarCollapsed ? '--shell-sidebar-collapsed-width' : '--shell-sidebar-width'}) minmax(0, 1fr)`,
        }}
      >
        <aside className="flex flex-col overflow-y-auto border-r border-border-default bg-bg-subtle py-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to workspaces"
            className={`${isSidebarCollapsed ? 'mx-2 w-[calc(100%-1rem)] justify-center px-1' : 'mx-3 w-[calc(100%-1.5rem)] px-3'} mb-3 flex min-h-12 items-center gap-3 border-b border-border-default bg-transparent pb-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
            title="Back to workspaces"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold"
              style={{ color: workspaceColor || '#2563eb', backgroundColor: `${workspaceColor || '#2563eb'}20` }}
            >
              {workspaceName.slice(0, 1).toUpperCase()}
            </span>
            {!isSidebarCollapsed && <span className="min-w-0">
              <span className="block text-xs font-medium text-fg-muted">Workspace</span>
              <span className="block truncate text-sm font-semibold">{workspaceName}</span>
            </span>}
          </button>

          <nav aria-label="Workspace navigation" className="mt-2 flex-1 space-y-1 px-2">
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              className="mb-2 flex min-h-10 w-full items-center justify-center rounded-lg px-3 py-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isSidebarCollapsed}
            >
              {isSidebarCollapsed ? <PanelLeftOpen className="h-5 w-5" strokeWidth={1.8} /> : <PanelLeftClose className="h-5 w-5" strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab(null)}
              aria-current={activeTab === null ? 'page' : undefined}
              aria-label={isSidebarCollapsed ? 'Home' : undefined}
              title={isSidebarCollapsed ? 'Home' : undefined}
              className={`group flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                isSidebarCollapsed ? 'justify-center px-1.5' : ''
              } ${
                activeTab === null
                  ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                  : 'text-fg-secondary hover:bg-bg-muted dark:hover:bg-white/[0.06]'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  activeTab === null
                    ? 'bg-primary-600 text-white shadow-sm dark:bg-primary-500'
                    : 'text-fg-muted group-hover:bg-surface group-hover:text-fg-primary'
                }`}
              >
                <Home className="h-5 w-5 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.8} aria-hidden="true" />
              </span>
              {!isSidebarCollapsed && <span>Home</span>}
            </button>

            {navItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                label={item.label}
                icon={item.icon}
                isActive={activeTab === item.id}
                isCollapsed={isSidebarCollapsed}
                onClick={() => onSelectTab(item.id)}
              />
            ))}
          </nav>
        </aside>

        <section className="min-w-0 min-h-0 h-full flex flex-col">
          <DesktopTopbar
            workspaceName={workspaceName}
            currentSection={currentSection}
            onOpenCommandPalette={() => setIsPaletteOpen(true)}
          />

          <main className="min-h-0 flex-1 overflow-y-auto bg-app p-4 md:p-6">{children}</main>
        </section>
      </div>

      <DesktopCommandPalette
        isOpen={isPaletteOpen}
        items={commandItems}
        onClose={() => setIsPaletteOpen(false)}
      />
    </div>
  );
};

export default DesktopWorkspaceLayout;
