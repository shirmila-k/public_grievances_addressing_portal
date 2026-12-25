import { Link } from 'react-router-dom';
import { ArrowRight, FilePlus2, FolderKanban, SearchCheck } from 'lucide-react';
import { Card } from '@/components/common';
import { ROUTES } from '@/utils';

const actions = [
  {
    title: 'Report a New Issue',
    description: 'Share location, description, and optional private photos or video.',
    to: ROUTES.reportIssue,
    icon: FilePlus2,
  },
  {
    title: 'View My Complaints',
    description: 'Review all complaints submitted privately under your account.',
    to: ROUTES.complaints,
    icon: FolderKanban,
  },
  {
    title: 'Track a Complaint',
    description: 'Look up status history using a protected CivicSignal reference.',
    to: ROUTES.trackComplaint,
    icon: SearchCheck,
  },
];

export function QuickActions() {
  return (
    <section aria-labelledby="quick-actions-heading">
      <h2 id="quick-actions-heading" className="mb-3.5 text-lg font-semibold text-ink-primary">
        Quick Actions
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link key={action.to} to={action.to} className="group block rounded-2xl">
              <Card interactive padding="sm" className="flex h-full items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-civic-50 text-civic-700 transition-colors group-hover:bg-civic-700 group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink-primary group-hover:text-civic-800">
                      {action.title}
                    </h3>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-civic-700"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {action.description}
                  </p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
