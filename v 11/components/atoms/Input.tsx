import React, { useId } from 'react';

type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?:      string;
  error?:      string;
  hint?:       string;
  leftIcon?:   React.ReactNode;
  rightElement?: React.ReactNode;
  inputSize?:  InputSize;
  fullWidth?:  boolean;
  soft?: boolean;
}

const sizeClasses: Record<InputSize, string> = {
  sm:  'h-8  px-3  text-sm  rounded-md',
  md:  'h-10 px-3.5 text-sm rounded-lg',
  lg:  'h-12 px-4  text-base rounded-lg',
};

const iconPad: Record<InputSize, string> = {
  sm: 'pl-8',
  md: 'pl-10',
  lg: 'pl-12',
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  hint,
  leftIcon,
  rightElement,
  inputSize = 'md',
  fullWidth = true,
  soft = false,
  className = '',
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...rest
}, ref) => {
  const generatedId = useId();
  const inputId = id || `input-${generatedId}`;
  const helpId = `${inputId}-help`;

  return (
    <div className={`flex flex-col gap-1 ${fullWidth ? 'w-full' : ''}`}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-fg-secondary">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none
            ${inputSize === 'sm' ? 'w-3.5 h-3.5' : inputSize === 'lg' ? 'w-5 h-5' : 'w-4 h-4'}`}>
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={[ariaDescribedBy, error || hint ? helpId : undefined].filter(Boolean).join(' ') || undefined}
          className={[
            soft
              ? 'border-transparent bg-bg-subtle outline-none font-medium text-fg-primary'
              : 'bg-surface border transition-colors duration-150 outline-none font-medium text-fg-primary',
            'placeholder:text-fg-muted',
            'focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500',
            error
              ? 'border-state-error focus:ring-state-error/20'
              : 'border-border-default hover:border-border-strong',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            sizeClasses[inputSize],
            leftIcon ? iconPad[inputSize] : '',
            rightElement ? 'pr-10' : '',
            fullWidth ? 'w-full' : '',
            className,
          ].join(' ')}
          {...rest}
        />
        {rightElement && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2">
            {rightElement}
          </span>
        )}
      </div>
      {error && <p id={helpId} className="text-xs text-state-error font-medium">{error}</p>}
      {!error && hint && <p id={helpId} className="text-xs text-fg-muted">{hint}</p>}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;
