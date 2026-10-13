import React from 'react';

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
    <header className="h-16 shrink-0 border-b border-gray-200/80 dark:border-white/10 bg-white/90 dark:bg-[#020617]/90 backdrop-blur-xl px-5 md:px-7 flex items-center justify-between gap-4">
      <div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-primary-600 dark:text-primary-300 font-black">Workspace</p>
        <h1 className="text-base md:text-lg font-black tracking-tight">{currentSection}</h1>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 shadow-sm hover:-translate-y-0.5 hover:border-primary-300 hover:bg-primary-50 dark:hover:bg-white/10 transition-all"
          title="Open command palette"
        >
          <span>Search</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500">Ctrl+K</span>
        </button>

        <div className="text-[10px] uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 font-bold truncate max-w-[180px]">
          {workspaceName}
        </div>
      </div>
    </header>
  );
};

export default DesktopTopbar;
