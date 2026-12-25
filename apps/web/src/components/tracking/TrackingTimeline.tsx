import {
  Building2,
  CheckCircle2,
  FileText,
  MessageSquareText,
} from 'lucide-react';
import { Badge } from '@/components/common';
import type { TrackingTimelineItem } from '@/types';
import { formatDateTime, getStatusMeta } from '@/utils';

export function TrackingTimeline({ items }: { items: TrackingTimelineItem[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        No status updates have been recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-6 border-l-2 border-civic-200 pl-6">
      {items.map((item, idx) => {
        const meta = getStatusMeta(item.status);
        const isLast = idx === items.length - 1;
        return (
          <li key={`${item.timestamp}-${item.eventType}-${idx}`} className="relative">
            <span
              className={`absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                isLast ? 'bg-civic-700 ring-4 ring-civic-100' : 'bg-civic-500'
              }`}
              aria-hidden="true"
            />

            <div className="rounded-xl border border-border-subtle bg-canvas/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={meta.variant} dot>
                  {meta.label}
                </Badge>
                <time className="text-xs font-medium text-ink-muted">
                  {formatDateTime(item.timestamp)}
                </time>
              </div>

              {item.departmentUpdate && (
                <div className="flex items-start gap-2 text-sm text-ink-primary">
                  <Building2
                    className="mt-0.5 h-4 w-4 shrink-0 text-sky-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-sky-800">
                      Department Update
                    </p>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      {item.departmentUpdate}
                    </p>
                  </div>
                </div>
              )}

              {item.responseMessage && (
                <div className="flex items-start gap-2 text-sm text-ink-primary">
                  <MessageSquareText
                    className="mt-0.5 h-4 w-4 shrink-0 text-civic-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-civic-800">
                      Response Message
                    </p>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      {item.responseMessage}
                    </p>
                  </div>
                </div>
              )}

              {item.resolutionDescription && (
                <div className="rounded-lg border border-civic-200 bg-civic-50/80 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-civic-900">
                    <CheckCircle2 className="h-4 w-4 text-civic-700" aria-hidden="true" />
                    Resolution Description
                  </div>
                  <p className="mt-1 text-sm text-civic-950/90">
                    {item.resolutionDescription}
                  </p>
                </div>
              )}

              {item.resolutionEvidence.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-semibold text-ink-muted">
                    Resolution Evidence ({item.resolutionEvidence.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {item.resolutionEvidence.map((ev, evIdx) => (
                      <span
                        key={`${ev.label}-${evIdx}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-2.5 py-1 text-xs text-ink-secondary"
                      >
                        <FileText className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
                        <span>{ev.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
