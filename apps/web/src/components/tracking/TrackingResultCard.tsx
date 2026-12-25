import { Calendar, EyeOff, MapPin, Tag } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/common';
import type { TrackingViewData } from '@/types';
import {
  NON_GOV_DISCLAIMER,
  formatDateTime,
  getCategoryLabel,
  getStatusMeta,
} from '@/utils';
import { LifecycleStepper } from './LifecycleStepper';
import { TrackingTimeline } from './TrackingTimeline';

export function TrackingResultCard({ data }: { data: TrackingViewData }) {
  const statusMeta = getStatusMeta(data.status);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusMeta.variant} dot>
                {statusMeta.label}
              </Badge>
              <Badge variant="neutral">
                <Tag className="h-3 w-3" aria-hidden="true" />
                {getCategoryLabel(data.categoryCode)}
              </Badge>
              <Badge variant="green">
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                Reporter identity hidden
              </Badge>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
              {data.title}
            </h2>
            <p className="font-mono text-xs font-semibold text-ink-muted">
              Reference: {data.publicReference}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 text-xs text-ink-secondary sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Approximate location</p>
              <p className="mt-0.5">{data.locationLabel}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Submitted</p>
              <p className="mt-0.5">{formatDateTime(data.submittedAt)}</p>
              <p className="text-[11px] text-ink-muted">
                Last updated {formatDateTime(data.updatedAt)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-border-subtle pt-6">
          <LifecycleStepper status={data.status} />
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status Timeline</CardTitle>
          <p className="text-xs text-ink-secondary">
            Read-only updates from CivicSignal. Private internal notes and personal
            information are never shown.
          </p>
        </CardHeader>
        <CardContent>
          <TrackingTimeline items={data.timeline} />
        </CardContent>
      </Card>

      <p className="px-1 text-xs leading-relaxed text-ink-muted">
        {NON_GOV_DISCLAIMER} This is a CivicSignal reference, not an official government
        grievance number.
      </p>
    </div>
  );
}
