import React from 'react';
import clsx from 'clsx';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  wrapperClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      icon,
      className,
      wrapperClassName,
      id,
      disabled,
      readOnly,
      ...rest
    },
    ref
  ) => {
    const inputProps = 'value' in rest ? { ...rest, value: rest.value ?? '' } : rest;

    return (
      <div className={clsx('w-full', wrapperClassName)}>
        {label && (
          <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-900">
            {label}
          </label>
        )}
        <div className="relative rounded-md">
          {icon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 z-10 flex items-center justify-center">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            id={id}
            disabled={disabled ? true : false}
            readOnly={readOnly ? true : false}
            className={clsx(
              'peer block w-full rounded-md border border-slate-300 text-sm placeholder:text-slate-500 transition-colors h-10',
              icon ? 'pl-10 pr-4' : 'px-4',
              'py-2',
              readOnly ? 'bg-slate-100 text-slate-700 cursor-default' : 'bg-white text-slate-900',
              disabled && 'bg-slate-100 text-slate-400 cursor-not-allowed',
              error
                ? 'border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                : 'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500',
              className
            )}
            {...inputProps}
          />
        </div>
        {error && <p className="mt-1 text-xs text-red-600 font-medium">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;

