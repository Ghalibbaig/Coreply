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
  default:  'bg-white/10 text-gray-300 border border-white/10',
  primary:  'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30',
  success:  'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
  warning:  'bg-amber-500/20 text-amber-300 border border-amber-500/30',
  error:    'bg-red-500/20 text-red-300 border border-red-500/30',
  info:     'bg-blue-500/20 text-blue-300 border border-blue-500/30',
  outline:  'bg-transparent text-gray-300 border border-white/20',
};

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-gray-400',
  primary: 'bg-indigo-400',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  error:   'bg-red-400',
  info:    'bg-blue-400',
  outline: 'bg-gray-400',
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
