import type { ReactNode } from 'react';
import { cn } from '@/utils';
import { Card } from './Card';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  badge,
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center sm:py-16',
        className,
      )}
    >
      <div
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-civic-50 text-civic-700"
        aria-hidden="true"
      >
        {icon}
      </div>
      {badge && <div className="mb-2.5">{badge}</div>}
      <h2 className="text-lg font-semibold text-ink-primary">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
        {description}
      </p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </Card>
  );
}
