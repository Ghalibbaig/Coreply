import React from 'react';
import LoadingSpinner from '../LoadingSpinner';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'ink';
type ButtonSize    = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'pill';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:  ButtonVariant;
  size?:     ButtonSize;
  loading?:  boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:   'bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white shadow-sm disabled:opacity-50',
  secondary: 'bg-bg-muted hover:bg-neutral-200 active:bg-neutral-300 text-fg-primary dark:hover:bg-neutral-700 dark:active:bg-neutral-600 disabled:opacity-50',
  outline:   'border border-border-strong bg-surface text-fg-primary hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-500/10 disabled:opacity-50',
  ghost:     'bg-transparent text-fg-secondary hover:bg-bg-muted hover:text-fg-primary active:bg-neutral-200 dark:hover:bg-white/5 dark:active:bg-white/10 disabled:opacity-50',
  danger:    'bg-state-error text-white hover:bg-state-error/90 active:bg-state-error/80 shadow-sm disabled:opacity-50',
  success:   'bg-state-success text-white hover:bg-state-success/90 active:bg-state-success/80 shadow-sm disabled:opacity-50',
  ink:       'bg-ink text-ink-foreground hover:bg-ink/90 active:bg-ink/80 shadow-sm rounded-full disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  xs:  'h-7  px-2.5 text-xs   font-semibold rounded-md gap-1',
  sm:  'h-8  px-3   text-xs   font-semibold rounded-lg gap-1.5',
  md:  'h-10 px-4   text-sm   font-semibold rounded-lg gap-2',
  lg:  'h-11 px-5   text-sm   font-semibold rounded-xl gap-2',
  xl:  'h-12 px-6   text-base font-semibold rounded-xl gap-2.5',
  pill:'h-8  px-4   text-xs   font-medium rounded-full gap-1.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({
  variant  = 'primary',
  size     = 'md',
  loading  = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = '',
  disabled,
  children,
  ...rest
}, ref) => {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center transition-[transform,background-color,border-color,color,box-shadow] duration-150 motion-safe:active:scale-[0.98]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-2',
        'select-none cursor-pointer',
        'disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {loading
        ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-label="Loading" />
        : leftIcon && <span className="shrink-0">{leftIcon}</span>
      }
      {children && <span className="truncate">{children}</span>}
      {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
});

Button.displayName = 'Button';
export default Button;
