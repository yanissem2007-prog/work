'use client';
import { forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

/** Native select: the phone's own picker, keyboard search and RTL for free. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(({ label, className, id, ...props }, ref) => {
  const uid = useId();
  const selectId = id ?? uid;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-fg-soft">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        className={cn(
          'h-11 w-full rounded-xl border border-border-strong bg-bg-elev px-3 text-base outline-none sm:text-sm',
          'focus:border-accent focus:ring-2 focus:ring-accent/20',
          className
        )}
        {...props}
      />
    </div>
  );
});
Select.displayName = 'Select';
