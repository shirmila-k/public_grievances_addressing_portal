import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Loading,
  Modal,
  PageHeader,
} from '@/components/common';
import { getApiErrorMessage, reportService } from '@/services';
import type {
  ConfidentialityMode,
  OwnerReportItem,
  SafeEvidenceItem,
} from '@/types';
import {
  NON_GOV_DISCLAIMER,
  ROUTES,
  formatDateTime,
  formatFileSize,
  getCategoryLabel,
  getStatusMeta,
} from '@/utils';

interface EvidencePreviewState {
  item: SafeEvidenceItem;
  url: string;
  expiresAt: string;
}

export function ComplaintDetailsPage() {
  const { publicReference } = useParams<{ publicReference: string }>();

  const [report, setReport] = useState<OwnerReportItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [preview, setPreview] = useState<EvidencePreviewState | null>(null);
  const [loadingEvidenceId, setLoadingEvidenceId] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);

  const loadReport = useCallback(async () => {
    if (!publicReference) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await reportService.getMyReport(publicReference);
      setReport(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [publicReference]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleCopyReference = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.publicReference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore if clipboard blocked
    }
  };

  const handleViewEvidence = async (item: SafeEvidenceItem) => {
    if (!report) return;
    setEvidenceError(null);
    setLoadingEvidenceId(item.id);
    try {
      const link = await reportService.requestEvidenceAccess(
        report.publicReference,
        item.id,
      );
      setPreview({
        item,
        url: link.accessUrl,
        expiresAt: link.expiresAt,
      });
    } catch (error) {
      setEvidenceError(getApiErrorMessage(error));
    } finally {
      setLoadingEvidenceId(null);
    }
  };

  const handleToggleConfidentiality = async (nextMode: ConfidentialityMode) => {
    if (!report || updatingPrivacy || report.confidentialityMode === nextMode) return;
    setUpdatingPrivacy(true);
    setErrorMessage(null);
    try {
      const updated = await reportService.updateConfidentiality(
        report.publicReference,
        nextMode,
      );
      setReport(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setUpdatingPrivacy(false);
    }
  };

  if (isLoading) {
    return <Loading fullScreen size="lg" label="Loading complaint details..." />;
  }

  if (errorMessage && !report) {
    return (
      <div className="space-y-5">
        <Link to={ROUTES.complaints}>
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Back to My Complaints
          </Button>
        </Link>
        <Card className="border-red-200 bg-red-50/70">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadReport()}
            >
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!report) return null;

  const statusMeta = getStatusMeta(report.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={ROUTES.complaints}>
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Back to My Complaints
          </Button>
        </Link>

        <Button
          variant="outline"
          size="sm"
          leftIcon={
            copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
          }
          onClick={handleCopyReference}
        >
          {copied ? 'Copied ID' : report.publicReference}
        </Button>
      </div>

      <PageHeader
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusMeta.variant} dot>
              {statusMeta.label}
            </Badge>
            <Badge variant="neutral">
              <Tag className="h-3 w-3" aria-hidden="true" />
              {getCategoryLabel(report.categoryCode)}
            </Badge>
            <Badge
              variant={report.confidentialityMode === 'CONFIDENTIAL' ? 'amber' : 'green'}
              dot
            >
              {report.confidentialityMode === 'CONFIDENTIAL'
                ? 'Confidential handling'
                : 'Normal reporting'}
            </Badge>
          </div>
        }
        title={report.title}
        description={`CivicSignal Reference: ${report.publicReference} · Official status updates are controlled solely by authorized department reviewers.`}
      />

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left main column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Core details */}
          <Card>
            <CardHeader>
              <CardTitle>Issue Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                {report.description}
              </p>

              {report.additionalNotes && (
                <div className="rounded-xl border border-border-subtle bg-canvas p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Additional Notes
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink-secondary">
                    {report.additionalNotes}
                  </p>
                </div>
              )}

              <div className="grid gap-3 border-t border-border-subtle pt-4 text-xs text-ink-secondary sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink-primary">Location</p>
                    <p className="mt-0.5">{report.locationText}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      Lat {report.latitude.toFixed(6)}, Lng {report.longitude.toFixed(6)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink-primary">Submitted</p>
                    <p className="mt-0.5">{formatDateTime(report.submittedAt)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Last updated {formatDateTime(report.updatedAt)}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Department response */}
          <Card className="border-civic-200/80 bg-civic-50/40">
            <CardHeader className="mb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquareText className="h-4 w-4 text-civic-700" aria-hidden="true" />
                Department Response
              </CardTitle>
            </CardHeader>
            <CardContent>
              {report.departmentResponse ? (
                <div className="space-y-1.5">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-primary">
                    {report.departmentResponse.message}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Posted {formatDateTime(report.departmentResponse.respondedAt)}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-ink-secondary">
                  No department response has been posted yet. Official updates are managed
                  by authorized reviewers.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Submitted evidence */}
          <Card>
            <CardHeader>
              <CardTitle>Submitted Evidence ({report.evidence.length})</CardTitle>
              <CardDescription>
                Stored privately and opened only through short-lived (5-minute) authorized
                links.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {evidenceError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{evidenceError}</span>
                </div>
              )}

              {report.evidence.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No photo or video evidence was attached to this report.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.evidence.map((item) => {
                    const isVideo = item.mimeType.startsWith('video/');
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-civic-700 shadow-sm">
                            {isVideo ? (
                              <Film className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <ImageIcon className="h-5 w-5" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-primary">
                              {item.originalFilename}
                            </p>
                            <p className="text-xs text-ink-muted">
                              {item.mimeType} · {formatFileSize(item.sizeBytes)}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={loadingEvidenceId === item.id}
                          disabled={loadingEvidenceId === item.id}
                          leftIcon={<Lock className="h-3.5 w-3.5" />}
                          onClick={() => void handleViewEvidence(item)}
                        >
                          Open securely
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right sidebar column */}
        <div className="space-y-6 lg:col-span-4">
          {/* Status history timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock3 className="h-4 w-4 text-civic-700" aria-hidden="true" />
                Status History
              </CardTitle>
              <CardDescription>Read-only chronological timeline.</CardDescription>
            </CardHeader>
            <CardContent>
              {report.statusHistory.length === 0 ? (
                <p className="text-sm text-ink-muted">No status events recorded yet.</p>
              ) : (
                <ol className="relative space-y-5 border-l-2 border-civic-200 pl-4">
                  {report.statusHistory.map((event, idx) => {
                    const label = event.toStatus
                      ? getStatusMeta(event.toStatus as OwnerReportItem['status']).label
                      : event.eventType;
                    return (
                      <li key={`${event.createdAt}-${idx}`} className="relative">
                        <span
                          className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-civic-600"
                          aria-hidden="true"
                        />
                        <p className="text-sm font-semibold text-ink-primary">{label}</p>
                        {event.note && (
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                            {event.note}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-ink-muted">
                          {formatDateTime(event.createdAt)}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Privacy preference control (never changes complaint status) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-civic-700" aria-hidden="true" />
                Confidentiality Preference
              </CardTitle>
              <CardDescription>
                Control how your identity preference is marked. Changes are audited.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-2">
                <Button
                  variant={report.confidentialityMode === 'NORMAL' ? 'primary' : 'outline'}
                  size="sm"
                  fullWidth
                  disabled={updatingPrivacy}
                  onClick={() => void handleToggleConfidentiality('NORMAL')}
                >
                  Normal reporting
                </Button>
                <Button
                  variant={
                    report.confidentialityMode === 'CONFIDENTIAL' ? 'secondary' : 'outline'
                  }
                  size="sm"
                  fullWidth
                  disabled={updatingPrivacy}
                  onClick={() => void handleToggleConfidentiality('CONFIDENTIAL')}
                >
                  Request confidential handling
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Confidential handling restricts identity access but does not guarantee
                complete anonymity.
              </p>
            </CardContent>
          </Card>

          <p className="px-1 text-[11px] leading-relaxed text-ink-muted">
            {NON_GOV_DISCLAIMER}
          </p>
        </div>
      </div>

      {/* Private evidence preview modal */}
      <Modal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.item.originalFilename ?? 'Evidence Preview'}
        description={
          preview
            ? `Private authorized link · expires ${formatDateTime(preview.expiresAt)}`
            : undefined
        }
        size="lg"
        footer={
          preview && (
            <>
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex"
              >
                <Button variant="outline" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                  Open in new tab
                </Button>
              </a>
              <Button onClick={() => setPreview(null)}>Close</Button>
            </>
          )
        }
      >
        {preview &&
          (preview.item.mimeType.startsWith('video/') ? (
            <video
              controls
              src={preview.url}
              className="max-h-[60vh] w-full rounded-xl bg-black"
            />
          ) : (
            <img
              src={preview.url}
              alt={preview.item.originalFilename}
              className="mx-auto max-h-[60vh] rounded-xl object-contain"
            />
          ))}
      </Modal>
    </div>
  );
}
