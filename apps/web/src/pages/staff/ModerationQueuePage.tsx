import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import { StaffStatusBadge } from '@/components/staff/StaffStatusBadge';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { ModerationStatus } from '@/types/common';
import type {
  ModerationQueueEvidence,
  ModerationQueueReport,
  ModerationReasonCategory,
} from '@/types/staff';

const REASON_CATEGORIES: Array<{ value: ModerationReasonCategory; label: string }> = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'THREAT', label: 'Threats' },
  { value: 'HARASSMENT', label: 'Harassment / Abusive Content' },
  { value: 'PII_EXPOSURE', label: 'Personal Data Exposure' },
  { value: 'UNSAFE_EVIDENCE', label: 'Unsafe Evidence' },
  { value: 'MALICIOUS_UPLOAD', label: 'Malicious Upload' },
  { value: 'UNSUPPORTED_ACCUSATION', label: 'Unsupported Public Accusation' },
  { value: 'OTHER', label: 'Other' },
];

type SelectedItem =
  | { kind: 'report'; data: ModerationQueueReport }
  | { kind: 'evidence'; data: ModerationQueueEvidence };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ModerationQueuePage() {
  const [reports, setReports] = useState<ModerationQueueReport[]>([]);
  const [evidence, setEvidence] = useState<ModerationQueueEvidence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [decision, setDecision] = useState<ModerationStatus>('APPROVED');
  const [reasonCategory, setReasonCategory] = useState<ModerationReasonCategory>('OTHER');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await staffService.getModerationQueue();
      setReports(data.reports);
      setEvidence(data.evidence);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleSubmitModeration = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSuccess(null);
    setActionError(null);

    if (reason.trim().length < 5) {
      setActionError('Provide a moderation reason (minimum 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      if (selected.kind === 'report') {
        await staffService.moderateReport(selected.data.id, {
          moderationStatus: decision,
          isFlagged: decision === 'PENDING',
          reasonCategory,
          reason: reason.trim(),
        });
        setSuccess(
          `Report ${selected.data.publicReference} marked ${decision}. Record preserved and audited.`,
        );
      } else {
        const evidenceDecision = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
        await staffService.moderateEvidence(selected.data.id, {
          moderationStatus: evidenceDecision,
          reasonCategory,
          reason: reason.trim(),
        });
        setSuccess(
          `Evidence "${selected.data.originalFilename}" marked ${evidenceDecision}. Action audited.`,
        );
      }
      setSelected(null);
      setReason('');
      await loadQueue();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
          Moderation Queue
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Review flagged reports and pending evidence metadata. Original records are
          never deleted when flagged, and all decisions are audited.
        </p>
      </header>

      {success && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#333333] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#111111]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#555555] bg-[#F5F5F5] px-4 py-3 text-sm text-[#111111]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading && <StaffLoadingBlock label="Loading moderation queue…" />}
      {!isLoading && error && <StaffErrorState message={error} onRetry={loadQueue} />}

      {!isLoading && !error && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Flagged / Pending Reports */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#111111]">
                  Reports Requiring Review ({reports.length})
                </h2>
              </div>

              {reports.length === 0 ? (
                <StaffEmptyState
                  title="No reports pending moderation"
                  description="Flagged or unreviewed reports will appear here automatically."
                />
              ) : (
                <div className="space-y-3">
                  {reports.map((rep) => {
                    const isSelected =
                      selected?.kind === 'report' && selected.data.id === rep.id;
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          setSelected({ kind: 'report', data: rep });
                          setDecision('APPROVED');
                          setReason('');
                          setActionError(null);
                        }}
                        className={[
                          'w-full cursor-pointer rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#111111]',
                          isSelected
                            ? 'border-[#111111] bg-[#FFFFFF]'
                            : 'border-[#E0E0E0] bg-[#FFFFFF] hover:bg-[#F5F5F5]',
                        ].join(' ')}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#111111]">
                            {rep.publicReference}
                          </span>
                          <div className="flex items-center gap-2">
                            {rep.isFlagged && (
                              <span className="rounded-lg border border-[#333333] bg-[#333333] px-2 py-0.5 text-[11px] font-medium text-[#FFFFFF]">
                                Flagged
                              </span>
                            )}
                            <StaffStatusBadge status={rep.status} />
                          </div>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-[#111111]">
                          {rep.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#555555]">
                          {rep.description}
                        </p>
                        <p className="mt-2 text-[11px] text-[#777777]">
                          {rep.categoryName} · Moderation: {rep.moderationStatus}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Pending Evidence Metadata */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#111111]">
                  Evidence Metadata Pending Review ({evidence.length})
                </h2>
              </div>

              {evidence.length === 0 ? (
                <StaffEmptyState
                  title="No evidence pending moderation"
                  description="Uploaded files awaiting safety and privacy checks will appear here."
                />
              ) : (
                <div className="space-y-2">
                  {evidence.map((ev) => {
                    const isSelected =
                      selected?.kind === 'evidence' && selected.data.id === ev.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setSelected({ kind: 'evidence', data: ev });
                          setDecision('REJECTED');
                          setReason('');
                          setActionError(null);
                        }}
                        className={[
                          'flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#111111]',
                          isSelected
                            ? 'border-[#111111] bg-[#FFFFFF]'
                            : 'border-[#E0E0E0] bg-[#FFFFFF] hover:bg-[#F5F5F5]',
                        ].join(' ')}
                      >
                        <div>
                          <p className="text-sm font-medium text-[#111111]">
                            {ev.originalFilename}
                          </p>
                          <p className="mt-0.5 text-xs text-[#777777]">
                            {ev.mimeType} · {formatBytes(ev.sizeBytes)} · Uploaded{' '}
                            {new Date(ev.uploadedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-2.5 py-0.5 text-xs font-medium text-[#333333]">
                          {ev.moderationStatus}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Moderation details panel */}
          <aside className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5 h-fit">
            <h2 className="text-base font-semibold text-[#111111]">
              Moderation Details Panel
            </h2>
            {!selected ? (
              <p className="mt-3 text-sm text-[#777777]">
                Select a report or evidence item from the queue to review its details and
                record a moderation decision.
              </p>
            ) : (
              <form onSubmit={handleSubmitModeration} className="mt-4 space-y-4">
                <div className="rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] p-3 text-xs text-[#333333]">
                  {selected.kind === 'report' ? (
                    <>
                      <p className="font-mono font-semibold text-[#111111]">
                        {selected.data.publicReference}
                      </p>
                      <p className="mt-1 font-medium text-[#111111]">
                        {selected.data.title}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
                        {selected.data.description}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[#111111]">
                        {selected.data.originalFilename}
                      </p>
                      <p className="mt-1">
                        {selected.data.mimeType} · {formatBytes(selected.data.sizeBytes)}
                      </p>
                      <p className="mt-1 text-[#777777]">
                        Private storage keys are intentionally hidden.
                      </p>
                    </>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="mod-decision"
                    className="mb-1 block text-xs font-medium text-[#111111]"
                  >
                    Decision
                  </label>
                  <select
                    id="mod-decision"
                    value={decision}
                    onChange={(e) => setDecision(e.target.value as ModerationStatus)}
                    className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    <option value="APPROVED">Approve content</option>
                    <option value="REJECTED">
                      {selected.kind === 'evidence'
                        ? 'Reject / restrict evidence'
                        : 'Restrict unsafe report content'}
                    </option>
                    {selected.kind === 'report' && (
                      <option value="PENDING">Keep flagged for review</option>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mod-category"
                    className="mb-1 block text-xs font-medium text-[#111111]"
                  >
                    Reason category
                  </label>
                  <select
                    id="mod-category"
                    value={reasonCategory}
                    onChange={(e) =>
                      setReasonCategory(e.target.value as ModerationReasonCategory)
                    }
                    className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    {REASON_CATEGORIES.map((rc) => (
                      <option key={rc.value} value={rc.value}>
                        {rc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mod-reason"
                    className="mb-1 block text-xs font-medium text-[#111111]"
                  >
                    Moderation reason (required)
                  </label>
                  <textarea
                    id="mod-reason"
                    rows={3}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Document the specific safety, privacy, or policy rationale…"
                    className="w-full rounded-lg border border-[#777777] bg-[#FFFFFF] p-2.5 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 flex-1 cursor-pointer rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    {submitting ? 'Saving…' : 'Record Decision'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="h-10 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
