import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface SidebarNavItemProps {
  label: string;
  icon: LucideIcon;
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
    className={`group flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
      isCollapsed ? 'justify-center px-1.5' : ''
    } ${
      isActive
        ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
        : 'text-fg-secondary hover:bg-bg-muted dark:hover:bg-white/[0.06]'
    }`}
  >
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
        isActive
          ? 'bg-primary-600 text-white shadow-sm dark:bg-primary-500'
          : 'text-fg-muted group-hover:bg-surface group-hover:text-fg-primary'
      }`}
    >
      <Icon className="h-5 w-5 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.8} aria-hidden="true" />
    </span>
    {!isCollapsed && <span className="truncate">{label}</span>}
  </button>
);

export default SidebarNavItem;
