import { Loader2 } from 'lucide-react';
import { cn } from '@/utils';

export interface LoadingProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

export function Loading({
  size = 'md',
  label = 'Loading...',
  fullScreen = false,
  className,
}: LoadingProps) {
  const content = (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex flex-col items-center justify-center gap-2.5', className)}
    >
      <Loader2
        className={cn('animate-spin text-civic-700', sizeClasses[size])}
        aria-hidden="true"
      />
      {label && <span className="text-sm font-medium text-ink-secondary">{label}</span>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-[50vh] w-full items-center justify-center p-8">
        {content}
      </div>
    );
  }

  return content;
}
