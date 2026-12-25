import { ArrowLeft, CheckCircle2, FileText, Lock, MapPin, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import type { ReportIssueFormValues } from '@/schemas';
import type { SelectedEvidenceFile } from '@/types';
import {
  NON_GOV_DISCLAIMER,
  formatFileSize,
  getCategoryLabel,
} from '@/utils';

export interface ReportReviewStepProps {
  values: ReportIssueFormValues;
  evidenceFiles: SelectedEvidenceFile[];
  isSubmitting: boolean;
  onBack: () => void;
  onConfirmSubmit: () => void;
}

export function ReportReviewStep({
  values,
  evidenceFiles,
  isSubmitting,
  onBack,
  onConfirmSubmit,
}: ReportReviewStepProps) {
  return (
    <Card padding="lg" className="space-y-6">
      <div className="space-y-1 border-b border-border-subtle pb-4">
        <Badge variant="green">Step 2 of 2 · Review</Badge>
        <h2 className="pt-1 text-xl font-bold text-ink-primary">
          Review your report before submitting
        </h2>
        <p className="text-sm text-ink-secondary">
          Check all details carefully. No personal contact details are included in general
          case summaries.
        </p>
      </div>

      <dl className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Issue Title
          </dt>
          <dd className="mt-1 text-base font-semibold text-ink-primary">{values.title}</dd>
        </div>

        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Category
          </dt>
          <dd className="mt-1">
            <Badge variant="neutral">{getCategoryLabel(values.categoryCode)}</Badge>
          </dd>
        </div>

        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Confidentiality Preference
          </dt>
          <dd className="mt-1">
            <Badge
              variant={values.confidentialityMode === 'CONFIDENTIAL' ? 'amber' : 'green'}
              dot
            >
              {values.confidentialityMode === 'CONFIDENTIAL'
                ? 'Confidential handling requested'
                : 'Normal reporting'}
            </Badge>
          </dd>
        </div>

        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Description
          </dt>
          <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
            {values.description}
          </dd>
        </div>

        <div className="sm:col-span-2">
          <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            <MapPin className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
            Location
          </dt>
          <dd className="mt-1 text-sm text-ink-primary">{values.locationText}</dd>
          <dd className="mt-0.5 font-mono text-xs text-ink-muted">
            Lat {values.latitude.toFixed(6)}, Lng {values.longitude.toFixed(6)}
          </dd>
        </div>

        {values.socialMediaUrl && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Reference URL (stored only, not fetched)
            </dt>
            <dd className="mt-1 break-all text-sm text-civic-700">
              {values.socialMediaUrl}
            </dd>
          </div>
        )}

        {values.additionalNotes && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Additional Notes
            </dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-ink-secondary">
              {values.additionalNotes}
            </dd>
          </div>
        )}

        <div className="sm:col-span-2">
          <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            <FileText className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
            Supporting Evidence ({evidenceFiles.length})
          </dt>
          {evidenceFiles.length === 0 ? (
            <dd className="mt-1 text-sm text-ink-muted">No files attached.</dd>
          ) : (
            <dd className="mt-2 flex flex-wrap gap-2">
              {evidenceFiles.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-canvas px-3 py-1.5 text-xs text-ink-primary"
                >
                  <Lock className="h-3 w-3 text-civic-700" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">{item.file.name}</span>
                  <span className="text-ink-muted">({formatFileSize(item.file.size)})</span>
                </span>
              ))}
            </dd>
          )}
        </div>
      </dl>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          {NON_GOV_DISCLAIMER} Requesting confidential handling restricts visibility of
          your identity but does <strong>not</strong> guarantee complete anonymity.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <Button
          variant="outline"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          disabled={isSubmitting}
          onClick={onBack}
        >
          Back to Edit
        </Button>

        <Button
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          leftIcon={<CheckCircle2 className="h-4 w-4" />}
          onClick={onConfirmSubmit}
        >
          {isSubmitting ? 'Submitting report...' : 'Confirm & Submit Report'}
        </Button>
      </div>
    </Card>
  );
}
