import React from 'react';

type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?:      string;
  error?:      string;
  hint?:       string;
  leftIcon?:   React.ReactNode;
  rightElement?: React.ReactNode;
  inputSize?:  InputSize;
  fullWidth?:  boolean;
}

const sizeClasses: Record<InputSize, string> = {
  sm:  'h-8  px-3  text-xs  rounded-xl',
  md:  'h-10 px-4  text-sm  rounded-xl',
  lg:  'h-12 px-5  text-base rounded-2xl',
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
  className = '',
  id,
  ...rest
}, ref) => {
  const inputId = id || `input-${Math.random().toString(36).slice(2, 7)}`;

  return (
    <div className={`flex flex-col gap-1 ${fullWidth ? 'w-full' : ''}`}>
      {label && (
        <label htmlFor={inputId} className="text-xs font-bold uppercase tracking-widest text-gray-400">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none
            ${inputSize === 'sm' ? 'w-3.5 h-3.5' : inputSize === 'lg' ? 'w-5 h-5' : 'w-4 h-4'}`}>
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          className={[
            'bg-white/5 border transition-all duration-200 outline-none font-medium',
            'placeholder:text-gray-500 text-gray-100',
            'focus:ring-2 focus:ring-primary-500/40 focus:border-primary-500/60',
            error
              ? 'border-red-500/60 focus:ring-red-500/40'
              : 'border-white/10 hover:border-white/20',
            'disabled:opacity-40 disabled:cursor-not-allowed',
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
      {error && <p className="text-xs text-red-400 font-medium">{error}</p>}
      {!error && hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;
