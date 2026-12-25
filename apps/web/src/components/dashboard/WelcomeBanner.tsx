import { Link } from 'react-router-dom';
import { FilePlus2, Info, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import type { DashboardDataSource } from '@/types';
import { ROUTES } from '@/utils';

export interface WelcomeBannerProps {
  citizenName: string;
  dataSource?: DashboardDataSource;
  dataNotice?: string | null;
}

export function WelcomeBanner({
  citizenName,
  dataSource,
  dataNotice,
}: WelcomeBannerProps) {
  return (
    <Card className="border-civic-200/80 bg-gradient-to-br from-white via-white to-civic-50/70">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="green" dot>
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Citizen Workspace
            </Badge>
            {dataSource === 'SYNTHETIC_DEMO' && (
              <Badge variant="amber" dot>
                Synthetic Demo Preview
              </Badge>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Welcome back, {citizenName}
          </h1>

          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
            Monitor the civic issues you have reported, review status updates, and manage
            your private contact details—all in one secure place.
          </p>
        </div>

        <div className="shrink-0">
          <Link to={ROUTES.reportIssue}>
            <Button size="lg" leftIcon={<FilePlus2 className="h-4 w-4" />}>
              Report New Issue
            </Button>
          </Link>
        </div>
      </div>

      {dataNotice && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{dataNotice}</span>
        </div>
      )}
    </Card>
  );
}
