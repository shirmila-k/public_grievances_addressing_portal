import type { HTMLAttributes } from 'react';
import { cn } from '@/utils';

export type BadgeVariant = 'neutral' | 'green' | 'amber' | 'red' | 'blue';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  green: 'bg-civic-50 text-civic-800 border-civic-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  blue: 'bg-sky-50 text-sky-800 border-sky-200',
};

const dotClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-500',
  green: 'bg-civic-600',
  amber: 'bg-amber-500',
  red: 'bg-red-600',
  blue: 'bg-sky-600',
};

export function Badge({
  variant = 'neutral',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', dotClasses[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
