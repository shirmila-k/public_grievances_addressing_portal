import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, KeyRound, SearchCheck, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  PageHeader,
} from '@/components/common';
import { TrackingResultCard } from '@/components/tracking';
import { useAuth } from '@/hooks';
import {
  getApiErrorMessage,
  reportService,
  trackingService,
} from '@/services';
import type { OwnerReportItem, TrackingViewData } from '@/types';
import { cn, getStatusMeta } from '@/utils';

type TrackMode = 'mine' | 'token';

export function TrackComplaintPage({ publicView = false }: { publicView?: boolean }) {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const initialRef = searchParams.get('ref') ?? '';

  const [mode, setMode] = useState<TrackMode>(
    publicView || !isAuthenticated ? 'token' : 'mine',
  );
  const [myReports, setMyReports] = useState<OwnerReportItem[]>([]);
  const [referenceInput, setReferenceInput] = useState(initialRef);
  const [tokenInput, setTokenInput] = useState('');
  const [trackingResult, setTrackingResult] = useState<TrackingViewData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOwnerTracking = useCallback(async (ref: string) => {
    const cleaned = ref.trim().toUpperCase();
    if (!cleaned) return;
    setIsLoading(true);
    setErrorMessage(null);
    setTrackingResult(null);
    try {
      const data = await trackingService.getMyTracking(cleaned);
      setTrackingResult(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load authenticated citizen's own complaints for quick selection
  useEffect(() => {
    if (!isAuthenticated || publicView) return;
    reportService
      .listMyReports({ page: 1, pageSize: 10 })
      .then((res) => setMyReports(res.reports))
      .catch(() => undefined);
  }, [isAuthenticated, publicView]);

  // Auto-load when navigated with `?ref=CS-...`
  useEffect(() => {
    if (isAuthenticated && !publicView && initialRef) {
      setMode('mine');
      void loadOwnerTracking(initialRef);
    }
  }, [isAuthenticated, publicView, initialRef, loadOwnerTracking]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedRef = referenceInput.trim().toUpperCase();
    if (!cleanedRef) {
      setErrorMessage('Please enter a CivicSignal complaint reference number.');
      return;
    }

    if (mode === 'mine') {
      await loadOwnerTracking(cleanedRef);
      return;
    }

    if (tokenInput.trim().length < 20) {
      setErrorMessage('Please enter the valid high-entropy tracking token.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setTrackingResult(null);
    try {
      const data = await trackingService.lookupWithToken(cleanedRef, tokenInput);
      setTrackingResult(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className={cn(
        'space-y-6',
        publicView && 'mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12',
      )}
    >
      <PageHeader
        badge={
          <Badge variant="green" dot>
            Visual Progress Timeline
          </Badge>
        }
        title="Track Complaint"
        description={
          publicView
            ? 'Enter your CivicSignal reference number and one-time tracking token to view limited, privacy-safe status updates.'
            : 'Follow complaint lifecycle progress securely. Official statuses are controlled by authorized reviewers.'
        }
      />

      {/* Mode toggle for authenticated workspace */}
      {isAuthenticated && !publicView && (
        <div
          role="tablist"
          aria-label="Tracking method"
          className="inline-flex rounded-xl border border-border-subtle bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'mine'}
            onClick={() => {
              setMode('mine');
              setErrorMessage(null);
              setTrackingResult(null);
            }}
            className={cn(
              'cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              mode === 'mine'
                ? 'bg-civic-700 text-white'
                : 'text-ink-secondary hover:text-ink-primary',
            )}
          >
            My Complaints
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'token'}
            onClick={() => {
              setMode('token');
              setErrorMessage(null);
              setTrackingResult(null);
            }}
            className={cn(
              'cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              mode === 'token'
                ? 'bg-civic-700 text-white'
                : 'text-ink-secondary hover:text-ink-primary',
            )}
          >
            Track with Token
          </button>
        </div>
      )}

      {/* Search form */}
      <Card>
        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
          <div className={cn('grid gap-4', mode === 'token' && 'md:grid-cols-2')}>
            <Input
              label="Complaint Reference Number"
              placeholder="e.g., CS-7K4P9Q2M"
              autoComplete="off"
              required
              value={referenceInput}
              onChange={(event) => setReferenceInput(event.target.value)}
            />

            {mode === 'token' && (
              <Input
                label="One-Time Tracking Token"
                placeholder="Paste your secure tracking token"
                autoComplete="off"
                leftIcon={<KeyRound className="h-4 w-4" />}
                required
                value={tokenInput}
                onChange={(event) => setTokenInput(event.target.value)}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
              {mode === 'token'
                ? 'Only limited, non-identifying status details are returned.'
                : 'Strictly scoped to complaints owned by your signed-in account.'}
            </p>
            <Button
              type="submit"
              isLoading={isLoading}
              disabled={isLoading}
              leftIcon={<SearchCheck className="h-4 w-4" />}
            >
              Track Status
            </Button>
          </div>
        </form>

        {/* Quick-pick list for signed-in citizens */}
        {mode === 'mine' && isAuthenticated && !publicView && myReports.length > 0 && (
          <div className="mt-5 border-t border-border-subtle pt-4">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Quick select from your complaints
            </p>
            <div className="flex flex-wrap gap-2">
              {myReports.map((item) => {
                const meta = getStatusMeta(item.status);
                const selected = trackingResult?.publicReference === item.publicReference;
                return (
                  <button
                    key={item.publicReference}
                    type="button"
                    onClick={() => {
                      setReferenceInput(item.publicReference);
                      void loadOwnerTracking(item.publicReference);
                    }}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition-colors',
                      selected
                        ? 'border-civic-600 bg-civic-50 text-civic-900'
                        : 'border-border-subtle bg-canvas text-ink-secondary hover:border-civic-300',
                    )}
                  >
                    <span className="font-mono font-semibold">{item.publicReference}</span>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <Card padding="lg" className="flex justify-center">
          <Loading size="md" label="Loading complaint timeline..." />
        </Card>
      ) : trackingResult ? (
        <TrackingResultCard data={trackingResult} />
      ) : (
        !errorMessage && (
          <EmptyState
            icon={<SearchCheck className="h-6 w-6" />}
            title="Ready to track progress"
            description={
              mode === 'token'
                ? 'Enter both the reference number and one-time tracking token provided when the report was submitted.'
                : 'Select one of your complaints above or enter a CivicSignal reference number to view its timeline.'
            }
          />
        )
      )}
    </div>
  );
}
