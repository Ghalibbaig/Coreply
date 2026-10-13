import React from 'react';
import DesktopCommandPalette, { type CommandPaletteItem } from './DesktopCommandPalette';
import DesktopTopbar from './DesktopTopbar';
import { PanelLeftCloseIcon } from '../../icons/PanelLeftCloseIcon';
import { PanelLeftOpenIcon } from '../../icons/PanelLeftOpenIcon';

export type DesktopNavItem = {
  id: string;
  label: string;
  icon: React.FC<any>;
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
    <div className="w-full h-full bg-white dark:bg-[#020617] text-gray-900 dark:text-gray-100">
      <div className={`grid h-full bg-[#f6f8fc] dark:bg-[#020617] ${isSidebarCollapsed ? 'grid-cols-[76px_minmax(0,1fr)]' : 'grid-cols-[248px_minmax(0,1fr)]'}`}>
        <aside className="border-r border-gray-200/80 dark:border-white/10 bg-white/75 dark:bg-[#0a0b0f]/90 px-0 py-4 overflow-y-auto backdrop-blur-xl">
          <button
            onClick={onBack}
            className={`${isSidebarCollapsed ? 'mx-2 w-[calc(100%-1rem)] justify-center px-1' : 'mx-3 w-[calc(100%-1.5rem)] px-3'} flex items-center gap-3 border-b border-[#d9dfe3] dark:border-white/10 bg-transparent pb-3 text-left transition-colors`}
            title="Back to workspaces"
          >
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center font-black"
              style={{ color: workspaceColor || '#2563eb', backgroundColor: `${workspaceColor || '#2563eb'}20` }}
            >
              {workspaceName.slice(0, 1).toUpperCase()}
            </span>
            {!isSidebarCollapsed && <span className="min-w-0">
              <span className="block text-[10px] uppercase tracking-widest text-gray-500 dark:text-gray-400">Workspace</span>
              <span className="block text-sm font-black truncate">{workspaceName}</span>
            </span>}
          </button>

          <nav className="mt-5 space-y-1 px-2">
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              className="mb-2 flex w-full items-center justify-center rounded-xl px-3 py-2 text-gray-500 transition-all hover:bg-primary-50 hover:text-primary-600 dark:hover:bg-white/[0.06] dark:hover:text-primary-300"
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? <PanelLeftOpenIcon className="h-4 w-4" /> : <PanelLeftCloseIcon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => onSelectTab(null)}
              className={`w-full flex items-center gap-3 rounded-xl border-l-2 px-3 py-2.5 text-sm font-semibold transition-all ${
                activeTab === null
                  ? 'border-primary-600 bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                  : 'border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-primary-500" />
              {!isSidebarCollapsed && 'Home'}
            </button>

            {navItems.map((item) => {
              const Icon = item.icon;
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl border-l-2 px-3 py-2.5 text-sm transition-all ${
                    selected
                      ? 'border-primary-600 bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                      : 'border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isSidebarCollapsed && <span className="font-semibold truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0 h-full flex flex-col">
          <DesktopTopbar
            workspaceName={workspaceName}
            currentSection={currentSection}
            onOpenCommandPalette={() => setIsPaletteOpen(true)}
          />

          <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 md:p-6">{children}</main>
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
