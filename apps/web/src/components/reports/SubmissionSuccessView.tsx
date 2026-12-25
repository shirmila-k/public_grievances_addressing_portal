import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  KeyRound,
  LayoutDashboard,
  SearchCheck,
} from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import type { CreatedReportSummary } from '@/types';
import { NON_GOV_DISCLAIMER, ROUTES, formatDateTime } from '@/utils';

export interface SubmissionSuccessViewProps {
  result: CreatedReportSummary;
  onReportAnother: () => void;
}

export function SubmissionSuccessView({
  result,
  onReportAnother,
}: SubmissionSuccessViewProps) {
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const copyText = async (value: string, target: 'ref' | 'token') => {
    try {
      await navigator.clipboard.writeText(value);
      if (target === 'ref') {
        setCopiedRef(true);
        window.setTimeout(() => setCopiedRef(false), 2000);
      } else {
        setCopiedToken(true);
        window.setTimeout(() => setCopiedToken(false), 2000);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <Card padding="lg" className="mx-auto max-w-2xl text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-civic-100 text-civic-700">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>

      <Badge variant="green" dot>
        Status: Submitted
      </Badge>

      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary">
        Report submitted successfully
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        {result.message} Save your reference number below to track updates.
      </p>

      <div className="mt-6 rounded-2xl border border-civic-200 bg-civic-50/70 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-civic-800">
          CivicSignal Reference Number
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <span className="font-mono text-2xl font-bold tracking-wide text-civic-950 sm:text-3xl">
            {result.publicReference}
          </span>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              copiedRef ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
            }
            onClick={() => void copyText(result.publicReference, 'ref')}
          >
            {copiedRef ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="mt-3 text-xs text-civic-900/80">
          Submitted {formatDateTime(result.submittedAt)} · {result.evidenceCount}{' '}
          private evidence file{result.evidenceCount === 1 ? '' : 's'} attached ·{' '}
          {result.confidentialityMode === 'CONFIDENTIAL'
            ? 'Confidential handling requested'
            : 'Normal reporting'}
        </p>
      </div>

      {result.trackingToken && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-left">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-900">
            <KeyRound className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            One-Time Private Tracking Token
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-amber-900/90">
            Save this token now if you want to check progress without signing in. For
            security, it is shown <strong>only once</strong> and only its SHA-256 hash is
            stored on our server.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-ink-primary">
              {result.trackingToken}
            </code>
            <Button
              variant="outline"
              size="sm"
              leftIcon={
                copiedToken ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
              onClick={() => void copyText(result.trackingToken!, 'token')}
            >
              {copiedToken ? 'Copied' : 'Copy token'}
            </Button>
          </div>
        </div>
      )}

      <p className="mt-5 text-xs leading-relaxed text-ink-muted">
        {NON_GOV_DISCLAIMER} This is a CivicSignal reference number, not an official
        government grievance ID.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={`${ROUTES.trackComplaint}?ref=${encodeURIComponent(result.publicReference)}`}
        >
          <Button leftIcon={<SearchCheck className="h-4 w-4" />}>
            Track This Complaint
          </Button>
        </Link>
        <Link to={ROUTES.dashboard}>
          <Button variant="secondary" leftIcon={<LayoutDashboard className="h-4 w-4" />}>
            Dashboard
          </Button>
        </Link>
        <Button
          variant="outline"
          leftIcon={<FilePlus2 className="h-4 w-4" />}
          onClick={onReportAnother}
        >
          Report Another
        </Button>
      </div>
    </Card>
  );
}
