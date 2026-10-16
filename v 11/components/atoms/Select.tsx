import React, { useId } from 'react';

type SelectSize = 'sm' | 'md' | 'lg';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  selectSize?: SelectSize;
  fullWidth?: boolean;
  children: React.ReactNode;
}

const sizeClasses: Record<SelectSize, string> = {
  sm: 'h-8 rounded-md pl-3 pr-9 text-sm',
  md: 'h-10 rounded-lg pl-3.5 pr-10 text-sm',
  lg: 'h-12 rounded-lg pl-4 pr-11 text-base',
};

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({
  label,
  error,
  hint,
  selectSize = 'md',
  fullWidth = true,
  className = '',
  id,
  children,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...props
}, ref) => {
  const generatedId = useId();
  const selectId = id || `select-${generatedId}`;
  const helpId = `${selectId}-help`;

  return (
    <div className={['flex flex-col gap-1', fullWidth ? 'w-full' : ''].join(' ')}>
      {label && (
        <label htmlFor={selectId} className="text-sm font-medium text-fg-secondary">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={[ariaDescribedBy, error || hint ? helpId : undefined].filter(Boolean).join(' ') || undefined}
          className={[
            'appearance-none border bg-surface font-medium text-fg-primary transition-colors duration-150',
            'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30',
            error ? 'border-state-error focus:ring-state-error/20' : 'border-border-default hover:border-border-strong',
            'disabled:cursor-not-allowed disabled:opacity-50',
            sizeClasses[selectSize],
            fullWidth ? 'w-full' : '',
            className,
          ].join(' ')}
          {...props}
        >
          {children}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
        >
          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {error && <p id={helpId} className="text-xs font-medium text-state-error">{error}</p>}
      {!error && hint && <p id={helpId} className="text-xs text-fg-muted">{hint}</p>}
    </div>
  );
});

Select.displayName = 'Select';

export default Select;
