import React from 'react';
import { Tooltip } from './Tooltip';

type IconButtonSize = 'sm' | 'md' | 'lg';
type IconButtonTone = 'default' | 'danger';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: IconButtonSize;
  tone?: IconButtonTone;
  tooltip?: string;
  children: React.ReactNode;
}

const sizeClasses: Record<IconButtonSize, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(({
  label,
  size = 'md',
  tone = 'default',
  tooltip,
  className = '',
  type = 'button',
  children,
  ...props
}, ref) => {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={tooltip ? undefined : label}
      className={[
        'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',
        tone === 'danger'
          ? 'text-state-error hover:bg-state-error/10'
          : 'text-fg-secondary hover:bg-bg-muted hover:text-fg-primary',
        sizeClasses[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );

  return tooltip ? <Tooltip content={tooltip}>{button}</Tooltip> : button;
});

IconButton.displayName = 'IconButton';

export default IconButton;
