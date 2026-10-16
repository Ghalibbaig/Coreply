import React from 'react';

interface SidebarNavItemProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  isCollapsed: boolean;
  onClick: () => void;
}

const SidebarNavItem: React.FC<SidebarNavItemProps> = ({
  label,
  icon: Icon,
  isActive,
  isCollapsed,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={isActive ? 'page' : undefined}
    aria-label={isCollapsed ? label : undefined}
    title={isCollapsed ? label : undefined}
    className={`flex w-full items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
      isCollapsed ? 'justify-center px-2' : ''
    } ${
      isActive
        ? 'border-primary-600 bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
        : 'border-transparent text-fg-secondary hover:bg-bg-subtle dark:hover:bg-white/[0.06]'
    }`}
  >
    <Icon className="h-4 w-4 shrink-0" />
    {!isCollapsed && <span className="truncate">{label}</span>}
  </button>
);

export default SidebarNavItem;
