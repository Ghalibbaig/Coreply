import React from 'react';
import LoadingSpinner from '../LoadingSpinner';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type ButtonSize    = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:  ButtonVariant;
  size?:     ButtonSize;
  loading?:  boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:   'bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-lg shadow-indigo-500/25 disabled:bg-indigo-800/50',
  secondary: 'bg-white/10 hover:bg-white/15 active:bg-white/5 text-white border border-white/10 disabled:opacity-40',
  outline:   'bg-transparent border border-indigo-500/50 hover:border-indigo-400 hover:bg-indigo-500/10 text-indigo-400 disabled:opacity-40',
  ghost:     'bg-transparent hover:bg-white/5 active:bg-white/10 text-gray-300 hover:text-white disabled:opacity-40',
  danger:    'bg-red-600 hover:bg-red-500 active:bg-red-700 text-white shadow-lg shadow-red-500/25 disabled:opacity-50',
  success:   'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white shadow-lg shadow-emerald-500/25 disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  xs:  'h-6  px-2   text-[10px] font-bold  rounded-lg  gap-1',
  sm:  'h-8  px-3   text-xs     font-bold  rounded-xl  gap-1.5',
  md:  'h-9  px-4   text-sm     font-bold  rounded-xl  gap-2',
  lg:  'h-11 px-5   text-sm     font-black rounded-2xl gap-2',
  xl:  'h-14 px-8   text-base   font-black rounded-2xl gap-2.5',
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
        'inline-flex items-center justify-center transition-all duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-1',
        'select-none active:scale-[0.97] cursor-pointer',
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
