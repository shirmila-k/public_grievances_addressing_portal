import { CheckCircle2, Clock3, FileText, Wrench } from 'lucide-react';
import { Card } from '@/components/common';
import type { DashboardStats } from '@/types';

export interface StatsGridProps {
  stats: DashboardStats | null;
  isLoading: boolean;
}

export function StatsGrid({ stats, isLoading }: StatsGridProps) {
  const items = [
    {
      label: 'Total Complaints',
      value: stats?.total ?? 0,
      helper: 'All reports submitted by you',
      icon: FileText,
      iconBg: 'bg-civic-50 text-civic-700',
    },
    {
      label: 'Under Review',
      value: stats?.underReview ?? 0,
      helper: 'Submitted, triage, or needs info',
      icon: Clock3,
      iconBg: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'In Progress',
      value: stats?.inProgress ?? 0,
      helper: 'Assigned or active follow-up',
      icon: Wrench,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Resolved',
      value: stats?.resolved ?? 0,
      helper: 'Completed with summary',
      icon: CheckCircle2,
      iconBg: 'bg-civic-100 text-civic-800',
    },
  ];

  return (
    <section aria-labelledby="dashboard-stats-heading">
      <h2 id="dashboard-stats-heading" className="sr-only">
        Complaint statistics
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">{item.label}</p>
                  {isLoading ? (
                    <div
                      className="mt-2 h-8 w-14 animate-pulse rounded-lg bg-slate-200"
                      aria-hidden="true"
                    />
                  ) : (
                    <p className="mt-1.5 text-3xl font-bold tracking-tight text-ink-primary">
                      {item.value}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-ink-muted">{item.helper}</p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
