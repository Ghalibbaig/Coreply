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
    <header className="h-14 shrink-0 border-b border-[#d9dfe3] dark:border-white/10 bg-white dark:bg-[#020617] px-6 flex items-center justify-between gap-4">
      <div>
        <p className="text-[10px] uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400 font-semibold">Workspace</p>
        <h1 className="text-base md:text-lg font-semibold">{currentSection}</h1>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 rounded-md border border-[#aeb8c2] dark:border-white/10 bg-white dark:bg-white/[0.03] px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300 hover:bg-primary-50 dark:hover:bg-white/10 transition-colors"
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
