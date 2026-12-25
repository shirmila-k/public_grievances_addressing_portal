import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  EyeOff,
  FileText,
  MapPin,
  MessageSquarePlus,
  UserCheck,
} from 'lucide-react';
import {
  StaffPriorityBadge,
  StaffStatusBadge,
} from '@/components/staff/StaffStatusBadge';
import {
  StaffErrorState,
  StaffLoadingBlock,
  StaffPermissionDenied,
} from '@/components/staff/StaffUiStates';
import { useStaffAuth } from '@/contexts/StaffAuthContext';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { ReportStatus } from '@/types/common';
import {
  STAFF_ROUTES,
  type StaffDepartment,
  type StaffEligibleReviewer,
  type StaffReportDetail,
} from '@/types/staff';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: 'Submitted',
  TRIAGE: 'Triage',
  UNDER_REVIEW: 'Under Review',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  NEEDS_INFORMATION: 'More Information Required',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  REOPENED: 'Reopened',
};

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isGlobalAdmin } = useStaffAuth();

  const [report, setReport] = useState<StaffReportDetail | null>(null);
  const [departments, setDepartments] = useState<StaffDepartment[]>([]);
  const [eligibleReviewers, setEligibleReviewers] = useState<StaffEligibleReviewer[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isForbidden, setIsForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Action feedback banners
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Status transition form state
  const [nextStatus, setNextStatus] = useState<ReportStatus | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [statusIsPublic, setStatusIsPublic] = useState(true);
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Assignment / reassignment form state
  const [targetDeptId, setTargetDeptId] = useState('');
  const [targetReviewerId, setTargetReviewerId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [confirmingAssign, setConfirmingAssign] = useState(false);
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Internal note form state
  const [noteText, setNoteText] = useState('');
  const [noteIsPublic, setNoteIsPublic] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    setIsForbidden(false);
    try {
      const data = await staffService.getReportDetail(id);
      setReport(data);
      setNextStatus(data.allowedTransitions[0]?.toStatus ?? '');
      setTargetDeptId(data.assignedDepartmentId ?? '');
      setTargetReviewerId(data.assignedReviewerId ?? '');
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setIsForbidden(true);
      } else {
        setError(getApiErrorMessage(err));
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    void staffService
      .getDepartments()
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!targetDeptId) {
      setEligibleReviewers([]);
      return;
    }
    void staffService
      .getEligibleReviewers(targetDeptId)
      .then(setEligibleReviewers)
      .catch(() => setEligibleReviewers([]));
  }, [targetDeptId]);

  const selectedTransition = report?.allowedTransitions.find(
    (t) => t.toStatus === nextStatus,
  );

  const isDepartmentReassignment = Boolean(
    report?.assignedDepartmentId && targetDeptId && report.assignedDepartmentId !== targetDeptId,
  );
  const isReviewerReassignment = Boolean(
    report?.assignedReviewerId &&
      targetReviewerId !== (report.assignedReviewerId ?? ''),
  );
  const isReassignment = isDepartmentReassignment || isReviewerReassignment;

  const submitStatusUpdate = async () => {
    if (!report || !nextStatus) return;
    setActionError(null);
    setActionSuccess(null);

    if (selectedTransition?.noteRequired && statusNote.trim().length < 5) {
      setActionError(`${selectedTransition.noteLabel} (minimum 5 characters).`);
      setConfirmingStatus(false);
      return;
    }

    setSubmittingStatus(true);
    try {
      await staffService.updateStatus(report.id, {
        status: nextStatus,
        note: statusNote.trim() || undefined,
        isPublic: statusIsPublic,
      });
      setStatusNote('');
      setConfirmingStatus(false);
      setActionSuccess(`Case status updated to ${STATUS_LABELS[nextStatus]}.`);
      await loadDetail();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
      setConfirmingStatus(false);
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleStatusFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (!nextStatus) return;
    if (selectedTransition?.noteRequired && statusNote.trim().length < 5) {
      setActionError(`${selectedTransition.noteLabel} (minimum 5 characters).`);
      return;
    }
    if (selectedTransition?.isSensitive && !confirmingStatus) {
      setConfirmingStatus(true);
      return;
    }
    void submitStatusUpdate();
  };

  const submitAssignment = async () => {
    if (!report || !targetDeptId) return;
    setActionError(null);
    setActionSuccess(null);

    if (isReassignment && assignReason.trim().length < 5) {
      setActionError('Provide a reassignment reason (minimum 5 characters).');
      setConfirmingAssign(false);
      return;
    }

    setSubmittingAssign(true);
    try {
      await staffService.assignCase(report.id, {
        departmentId: targetDeptId,
        reviewerId: targetReviewerId || null,
        reason: assignReason.trim() || undefined,
      });
      setAssignReason('');
      setConfirmingAssign(false);
      setActionSuccess(isReassignment ? 'Case reassigned successfully.' : 'Case assignment saved.');
      await loadDetail();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
      setConfirmingAssign(false);
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleAssignFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (!targetDeptId) {
      setActionError('Select a target department.');
      return;
    }
    if (isReassignment && assignReason.trim().length < 5) {
      setActionError('Provide a reassignment reason (minimum 5 characters).');
      return;
    }
    if (isReassignment && !confirmingAssign) {
      setConfirmingAssign(true);
      return;
    }
    void submitAssignment();
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!report) return;
    setActionError(null);
    setActionSuccess(null);

    if (noteText.trim().length < 3) {
      setActionError('Note must be at least 3 characters.');
      return;
    }

    setSubmittingNote(true);
    try {
      await staffService.addNote(report.id, {
        note: noteText.trim(),
        isPublic: noteIsPublic,
      });
      setNoteText('');
      setNoteIsPublic(false);
      setActionSuccess(
        noteIsPublic ? 'Citizen-visible update added.' : 'Internal staff note recorded.',
      );
      await loadDetail();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setSubmittingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={STAFF_ROUTES.cases}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#333333] hover:underline focus-visible:outline-2 focus-visible:outline-[#111111]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Case Queue
        </Link>
      </div>

      {isLoading && <StaffLoadingBlock label="Loading case details…" />}

      {!isLoading && isForbidden && (
        <StaffPermissionDenied message="You are not authorized to view this case. It may belong to another department." />
      )}

      {!isLoading && !isForbidden && error && (
        <StaffErrorState message={error} onRetry={loadDetail} />
      )}

      {!isLoading && !isForbidden && !error && report && (
        <>
          {actionSuccess && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-xl border border-[#333333] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#111111]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
              <span>{actionSuccess}</span>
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

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Primary case content + timeline */}
            <div className="space-y-6 lg:col-span-2">
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-2.5 py-1 font-mono text-xs font-semibold text-[#111111]">
                    {report.publicReference}
                  </span>
                  <StaffStatusBadge status={report.status} />
                  <StaffPriorityBadge priority={report.priority} />
                </div>

                <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#111111]">
                  {report.title}
                </h1>

                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#333333]">
                  {report.description}
                </p>

                {report.resolutionSummary && (
                  <div className="mt-5 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#555555]">
                      Resolution Summary
                    </p>
                    <p className="mt-1.5 text-sm text-[#111111]">
                      {report.resolutionSummary}
                    </p>
                  </div>
                )}
              </section>

              {/* Evidence metadata only — no private storage keys or unauthorized links */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6">
                <h2 className="text-base font-semibold text-[#111111]">
                  Evidence Metadata
                </h2>
                <p className="mt-1 text-xs text-[#777777]">
                  Private storage keys are hidden. Signed viewing links are issued only
                  through authorized evidence access controls.
                </p>

                {report.evidence.length === 0 ? (
                  <p className="mt-4 text-sm text-[#555555]">
                    No evidence files are attached to this case.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#E0E0E0] rounded-lg border border-[#E0E0E0]">
                    {report.evidence.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText
                            className="h-4 w-4 shrink-0 text-[#555555]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-medium text-[#111111]">
                              {ev.originalFilename}
                            </p>
                            <p className="text-xs text-[#777777]">
                              {ev.mimeType} · {formatBytes(ev.sizeBytes)} · Uploaded{' '}
                              {new Date(ev.uploadedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-2.5 py-0.5 text-xs font-medium text-[#333333]">
                          Moderation: {ev.moderationStatus}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Add note panel */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6">
                <div className="flex items-center gap-2">
                  <MessageSquarePlus
                    className="h-4 w-4 text-[#333333]"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-[#111111]">
                    Add Case Note
                  </h2>
                </div>
                <form onSubmit={handleAddNote} className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="case-note-input"
                      className="mb-1.5 block text-xs font-medium text-[#111111]"
                    >
                      Note text
                    </label>
                    <textarea
                      id="case-note-input"
                      rows={3}
                      value={noteText}
                      disabled={submittingNote}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Record observations, coordination details, or follow-up notes."
                      className="w-full rounded-lg border border-[#777777] bg-[#FFFFFF] p-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#555555]">
                      <input
                        type="checkbox"
                        checked={noteIsPublic}
                        disabled={submittingNote}
                        onChange={(e) => setNoteIsPublic(e.target.checked)}
                        className="h-4 w-4 rounded border-[#555555] accent-[#333333]"
                      />
                      <span>Make visible on citizen tracking timeline</span>
                    </label>
                    <button
                      type="submit"
                      disabled={submittingNote}
                      className="h-9 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-4 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      {submittingNote ? 'Saving…' : 'Add Note'}
                    </button>
                  </div>
                </form>
              </section>

              {/* Case action timeline */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6">
                <h2 className="text-base font-semibold text-[#111111]">
                  Case Action Timeline
                </h2>

                {report.events.length === 0 ? (
                  <p className="mt-4 text-sm text-[#555555]">
                    No workflow actions have been recorded yet.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-4 border-l border-[#E0E0E0] pl-5">
                    {report.events.map((evt) => (
                      <li key={evt.id} className="relative">
                        <span
                          className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#333333] bg-[#FFFFFF]"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#555555]">
                          <span className="font-semibold text-[#111111]">
                            {evt.eventType.replaceAll('_', ' ')}
                          </span>
                          {evt.fromStatus && evt.toStatus && (
                            <span>
                              ({STATUS_LABELS[evt.fromStatus]} →{' '}
                              {STATUS_LABELS[evt.toStatus]})
                            </span>
                          )}
                          <span className="rounded border border-[#E0E0E0] bg-[#F5F5F5] px-1.5 py-0.5 text-[11px] text-[#333333]">
                            {evt.isPublic ? 'Citizen-visible' : 'Internal'}
                          </span>
                          {evt.actorDisplayName && (
                            <span>· By {evt.actorDisplayName}</span>
                          )}
                          <span>· {new Date(evt.createdAt).toLocaleString()}</span>
                        </div>
                        {evt.note && (
                          <p className="mt-1.5 text-sm text-[#333333]">{evt.note}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            {/* Right-hand workflow & metadata column */}
            <aside className="space-y-4">
              {/* Status transition controls */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
                <h2 className="text-sm font-semibold text-[#111111]">Update Status</h2>
                {report.allowedTransitions.length === 0 ? (
                  <p className="mt-2 text-xs text-[#777777]">
                    No further status transitions are available for your role from{' '}
                    <strong className="text-[#111111]">
                      {STATUS_LABELS[report.status]}
                    </strong>
                    .
                  </p>
                ) : (
                  <form onSubmit={handleStatusFormSubmit} className="mt-3 space-y-3">
                    <div>
                      <label
                        htmlFor="next-status-select"
                        className="mb-1 block text-xs font-medium text-[#111111]"
                      >
                        Next status
                      </label>
                      <select
                        id="next-status-select"
                        value={nextStatus}
                        disabled={submittingStatus}
                        onChange={(e) => {
                          setNextStatus(e.target.value as ReportStatus);
                          setConfirmingStatus(false);
                        }}
                        className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                      >
                        {report.allowedTransitions.map((opt) => (
                          <option key={opt.toStatus} value={opt.toStatus}>
                            {STATUS_LABELS[opt.toStatus]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="status-note-input"
                        className="mb-1 block text-xs font-medium text-[#111111]"
                      >
                        {selectedTransition?.noteLabel ?? 'Status note'}
                      </label>
                      <textarea
                        id="status-note-input"
                        rows={3}
                        value={statusNote}
                        disabled={submittingStatus}
                        required={selectedTransition?.noteRequired}
                        onChange={(e) => {
                          setStatusNote(e.target.value);
                          setConfirmingStatus(false);
                        }}
                        placeholder={
                          nextStatus === 'RESOLVED'
                            ? 'Summarize the resolution action taken…'
                            : 'Explain the reason for this transition…'
                        }
                        className="w-full rounded-lg border border-[#777777] bg-[#FFFFFF] p-2.5 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#555555]">
                      <input
                        type="checkbox"
                        checked={statusIsPublic}
                        disabled={submittingStatus}
                        onChange={(e) => setStatusIsPublic(e.target.checked)}
                        className="h-4 w-4 rounded border-[#555555] accent-[#333333]"
                      />
                      <span>Share update note with citizen timeline</span>
                    </label>

                    {confirmingStatus && selectedTransition?.isSensitive ? (
                      <div className="space-y-2 rounded-lg border border-[#333333] bg-[#F5F5F5] p-3">
                        <p className="text-xs font-medium text-[#111111]">
                          Confirm transition from{' '}
                          <strong>{STATUS_LABELS[report.status]}</strong> to{' '}
                          <strong>{STATUS_LABELS[selectedTransition.toStatus]}</strong>?
                          This action will be recorded in the audit log.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={submittingStatus}
                            className="h-8 flex-1 cursor-pointer rounded-lg bg-[#333333] text-xs font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                          >
                            {submittingStatus ? 'Updating…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingStatus(false)}
                            className="h-8 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="submit"
                        disabled={submittingStatus || !nextStatus}
                        className="h-10 w-full cursor-pointer rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#999999] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                      >
                        {submittingStatus
                          ? 'Updating…'
                          : nextStatus
                            ? `Move to ${STATUS_LABELS[nextStatus]}`
                            : 'Update Status'}
                      </button>
                    )}
                  </form>
                )}
              </section>

              {/* Assignment & reassignment panel */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#111111]">
                    {isReassignment ? 'Reassign Case' : 'Assign Case'}
                  </h2>
                </div>
                <form onSubmit={handleAssignFormSubmit} className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="assign-dept-select"
                      className="mb-1 block text-xs font-medium text-[#111111]"
                    >
                      Department
                    </label>
                    <select
                      id="assign-dept-select"
                      value={targetDeptId}
                      disabled={submittingAssign || !isGlobalAdmin}
                      onChange={(e) => {
                        setTargetDeptId(e.target.value);
                        setTargetReviewerId('');
                        setConfirmingAssign(false);
                      }}
                      className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] disabled:bg-[#F5F5F5] disabled:text-[#555555] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      <option value="">Select department</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                    {!isGlobalAdmin && (
                      <p className="mt-1 text-[11px] text-[#777777]">
                        Cross-department reassignment requires administrator permission.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="assign-reviewer-select"
                      className="mb-1 block text-xs font-medium text-[#111111]"
                    >
                      Eligible reviewer (optional)
                    </label>
                    <select
                      id="assign-reviewer-select"
                      value={targetReviewerId}
                      disabled={submittingAssign || !targetDeptId}
                      onChange={(e) => {
                        setTargetReviewerId(e.target.value);
                        setConfirmingAssign(false);
                      }}
                      className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      <option value="">Unassigned</option>
                      {eligibleReviewers.map((rev) => (
                        <option key={rev.id} value={rev.id}>
                          {rev.displayName} ({rev.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="assign-reason-input"
                      className="mb-1 block text-xs font-medium text-[#111111]"
                    >
                      {isReassignment ? 'Reassignment reason (required)' : 'Assignment note (optional)'}
                    </label>
                    <textarea
                      id="assign-reason-input"
                      rows={2}
                      value={assignReason}
                      disabled={submittingAssign}
                      required={isReassignment}
                      onChange={(e) => {
                        setAssignReason(e.target.value);
                        setConfirmingAssign(false);
                      }}
                      placeholder="Explain why this case is being assigned or reassigned…"
                      className="w-full rounded-lg border border-[#777777] bg-[#FFFFFF] p-2.5 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    />
                  </div>

                  {confirmingAssign && isReassignment ? (
                    <div className="space-y-2 rounded-lg border border-[#333333] bg-[#F5F5F5] p-3">
                      <p className="text-xs font-medium text-[#111111]">
                        Confirm reassignment? This change and reason will be recorded in
                        the audit log.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={submittingAssign}
                          className="h-8 flex-1 cursor-pointer rounded-lg bg-[#333333] text-xs font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          {submittingAssign ? 'Saving…' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingAssign(false)}
                          className="h-8 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={submittingAssign || !targetDeptId}
                      className="h-9 w-full cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-4 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
                    >
                      {submittingAssign
                        ? 'Saving…'
                        : isReassignment
                          ? 'Reassign Case'
                          : 'Save Assignment'}
                    </button>
                  )}
                </form>
              </section>

              {/* Case Metadata */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
                <h2 className="text-sm font-semibold text-[#111111]">Case Metadata</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-[#777777]">Category</dt>
                    <dd className="mt-0.5 font-medium text-[#111111]">
                      {report.categoryName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#777777]">
                      Assigned Department
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#111111]">
                      {report.assignedDepartmentName ?? 'Unassigned'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#777777]">
                      Assigned Reviewer
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#111111]">
                      {report.assignedReviewerName ?? 'Unassigned'}
                    </dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#555555]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs font-medium text-[#777777]">
                        Approximate Location ({report.location.precision})
                      </dt>
                      <dd className="mt-0.5 text-[#111111]">{report.location.label}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#555555]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs font-medium text-[#777777]">Submitted</dt>
                      <dd className="mt-0.5 text-[#111111]">
                        {new Date(report.createdAt).toLocaleString()}
                      </dd>
                    </div>
                  </div>
                  {report.observedAt && (
                    <div className="flex items-start gap-2">
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#555555]"
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-xs font-medium text-[#777777]">
                          Observed Time
                        </dt>
                        <dd className="mt-0.5 text-[#111111]">
                          {new Date(report.observedAt).toLocaleString()}
                        </dd>
                      </div>
                    </div>
                  )}
                </dl>
              </section>

              {/* Privacy protection notice */}
              <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
                  <EyeOff className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                  <span>Reporter Identity Protected</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#555555]">
                  Complainant name, email, and phone details are stored separately and
                  are not exposed in the standard reviewer view.
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
