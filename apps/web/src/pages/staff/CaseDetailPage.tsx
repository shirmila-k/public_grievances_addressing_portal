import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  EyeOff,
  FileText,
  MapPin,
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
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import { STAFF_ROUTES, type StaffReportDetail } from '@/types/staff';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<StaffReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isForbidden, setIsForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    setIsForbidden(false);
    try {
      const data = await staffService.getReportDetail(id);
      setReport(data);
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
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Primary case content */}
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
                            ({evt.fromStatus} → {evt.toStatus})
                          </span>
                        )}
                        <span className="rounded border border-[#E0E0E0] bg-[#F5F5F5] px-1.5 py-0.5 text-[11px] text-[#333333]">
                          {evt.isPublic ? 'Citizen-visible' : 'Internal'}
                        </span>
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

          {/* Right-hand metadata column */}
          <aside className="space-y-4">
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
                Complainant name, email, and phone details are stored separately and are
                not exposed in the standard reviewer view.
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
