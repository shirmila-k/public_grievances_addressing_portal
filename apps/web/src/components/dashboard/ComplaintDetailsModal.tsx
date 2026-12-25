import { Calendar, MapPin, MessageSquareText, Tag } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/common';
import type { DashboardComplaintSummary } from '@/types';
import { formatDateTime, getCategoryLabel, getStatusMeta } from '@/utils';

export interface ComplaintDetailsModalProps {
  complaint: DashboardComplaintSummary | null;
  onClose: () => void;
}

export function ComplaintDetailsModal({
  complaint,
  onClose,
}: ComplaintDetailsModalProps) {
  if (!complaint) return null;

  const statusMeta = getStatusMeta(complaint.status);

  return (
    <Modal
      isOpen={Boolean(complaint)}
      onClose={onClose}
      title={complaint.title}
      description={`CivicSignal reference: ${complaint.publicReference}`}
      size="md"
      footer={<Button onClick={onClose}>Close</Button>}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusMeta.variant} dot>
            {statusMeta.label}
          </Badge>
          <Badge variant="neutral">
            <Tag className="h-3 w-3" aria-hidden="true" />
            {getCategoryLabel(complaint.category)}
          </Badge>
        </div>

        <div className="grid gap-3 rounded-xl border border-border-subtle bg-canvas p-3.5 text-xs text-ink-secondary sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Approximate location</p>
              <p className="mt-0.5">{complaint.locationLabel}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Submitted</p>
              <p className="mt-0.5">{formatDateTime(complaint.submittedAt)}</p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Description
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            {complaint.description}
          </p>
        </div>

        {complaint.latestNote && (
          <div className="rounded-xl border border-civic-200 bg-civic-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-civic-900">
              <MessageSquareText className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
              Latest status note
            </div>
            <p className="mt-1 text-sm leading-relaxed text-civic-900/90">
              {complaint.latestNote}
            </p>
            <p className="mt-1.5 text-[11px] text-civic-800/80">
              Updated {formatDateTime(complaint.updatedAt)}
            </p>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-ink-muted">
          Note: A CivicSignal reference is not an official government grievance number.
        </p>
      </div>
    </Modal>
  );
}
