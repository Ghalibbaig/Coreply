import React from 'react';

export type MobileTabItem = {
  id: string;
  label: string;
  icon: React.FC<any>;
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
}) => {
  const [isMoreOpen, setIsMoreOpen] = React.useState(false);

  const primaryTabs = bottomTabs.slice(0, 3);

  return (
    <div className="w-full h-full bg-white dark:bg-[#020617] text-gray-900 dark:text-gray-100 flex flex-col">
      <header className="shrink-0 border-b border-gray-200 dark:border-white/10 px-4 h-14 flex items-center justify-between bg-white/95 dark:bg-[#020617]/95 backdrop-blur">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide"
          title="Back"
        >
          <span
            className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[10px] font-black"
            style={{ color: workspaceColor || '#2563eb', backgroundColor: `${workspaceColor || '#2563eb'}22` }}
          >
            {workspaceName.slice(0, 1).toUpperCase()}
          </span>
          Back
        </button>

        <div className="text-right">
          <p className="text-[9px] uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400 font-bold">Workspace</p>
          <p className="text-xs font-black truncate max-w-[180px]">{workspaceName}</p>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 pb-24">{children}</main>

      <nav className="shrink-0 fixed bottom-0 left-0 right-0 border-t border-gray-200 dark:border-white/10 bg-white/95 dark:bg-[#0a0b0f]/95 backdrop-blur px-1 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] z-40">
        <div className="grid grid-cols-5 gap-0.5">
          <button
            onClick={() => onSelectTab(null)}
            className={`rounded-lg px-1 py-2 flex flex-col items-center gap-1 text-[10px] font-bold uppercase ${
              activeTab === null ? 'text-primary-600 dark:text-primary-300' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            Home
          </button>

          {primaryTabs.map((item) => {
            const Icon = item.icon;
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`rounded-lg px-1 py-2 flex flex-col items-center gap-1 text-[10px] font-bold uppercase ${
                  selected ? 'text-primary-600 dark:text-primary-300' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setIsMoreOpen(true)}
            className={`rounded-lg px-1 py-2 flex flex-col items-center gap-1 text-[10px] font-bold uppercase ${
              !activeTab || primaryTabs.some((item) => item.id === activeTab)
                ? 'text-gray-500 dark:text-gray-400'
                : 'text-primary-600 dark:text-primary-300'
            }`}
          >
            <span className="w-4 h-4 inline-flex items-center justify-center text-xs leading-none">⋯</span>
            <span className="truncate max-w-full">More</span>
          </button>
        </div>
      </nav>

      {isMoreOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={() => setIsMoreOpen(false)}>
          <div
            className="absolute left-0 right-0 bottom-0 rounded-t-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b1220] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-gray-300 dark:bg-white/20 mx-auto mb-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400 mb-3 px-1">More Modules</p>
            <div className="grid grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto custom-scrollbar">
              {secondaryTabs.map((item) => {
                const Icon = item.icon;
                const selected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      setIsMoreOpen(false);
                    }}
                    className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                      selected
                        ? 'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-500/15'
                        : 'border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${selected ? 'text-primary-600 dark:text-primary-300' : 'text-gray-500 dark:text-gray-400'}`} />
                    <div className={`text-xs font-semibold ${selected ? 'text-primary-700 dark:text-primary-200' : 'text-gray-700 dark:text-gray-200'}`}>{item.label}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileWorkspaceLayout;
