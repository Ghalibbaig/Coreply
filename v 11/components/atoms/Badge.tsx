import React from 'react';

type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'outline';
type BadgeSize    = 'xs' | 'sm' | 'md';

export interface BadgeProps {
  variant?:  BadgeVariant;
  size?:     BadgeSize;
  dot?:      boolean;
  pulse?:    boolean;
  className?: string;
  children:  React.ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  default:  'bg-bg-muted text-fg-secondary border border-border-default',
  primary:  'bg-primary-500/10 text-primary-700 border border-primary-500/20 dark:text-primary-300',
  success:  'bg-state-success/10 text-state-success border border-state-success/20',
  warning:  'bg-state-warning/10 text-state-warning border border-state-warning/20',
  error:    'bg-state-error/10 text-state-error border border-state-error/20',
  info:     'bg-state-info/10 text-state-info border border-state-info/20',
  outline:  'bg-transparent text-fg-secondary border border-border-strong',
};

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-neutral-400',
  primary: 'bg-primary-500',
  success: 'bg-state-success',
  warning: 'bg-state-warning',
  error:   'bg-state-error',
  info:    'bg-state-info',
  outline: 'bg-neutral-400',
};

const sizeClasses: Record<BadgeSize, string> = {
  xs: 'text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-widest',
  sm: 'text-[10px] px-2 py-0.5 rounded-lg font-bold uppercase tracking-wider',
  md: 'text-xs px-2.5 py-1 rounded-xl font-bold',
};

export const Badge: React.FC<BadgeProps> = ({
  variant  = 'default',
  size     = 'sm',
  dot      = false,
  pulse    = false,
  className = '',
  children,
}) => (
  <span className={`inline-flex items-center gap-1.5 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}>
    {dot && (
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[variant]} ${pulse ? 'animate-pulse' : ''}`} />
    )}
    {children}
  </span>
);

export default Badge;
