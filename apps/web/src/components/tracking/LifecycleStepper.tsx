import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  RotateCcw,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { ReportStatus } from '@/types';
import { cn } from '@/utils';

const LIFECYCLE_STEPS: Array<{
  key: ReportStatus;
  label: string;
  icon: typeof FileCheck2;
}> = [
  { key: 'SUBMITTED', label: 'Submitted', icon: FileCheck2 },
  { key: 'UNDER_REVIEW', label: 'Under Review', icon: Clock3 },
  { key: 'ASSIGNED', label: 'Assigned to Department', icon: Building2 },
  { key: 'IN_PROGRESS', label: 'In Progress', icon: Wrench },
  { key: 'RESOLVED', label: 'Resolved', icon: CheckCircle2 },
];

function getStepIndex(status: ReportStatus): number {
  switch (status) {
    case 'SUBMITTED':
      return 0;
    case 'TRIAGE':
    case 'UNDER_REVIEW':
    case 'NEEDS_INFORMATION':
      return 1;
    case 'ASSIGNED':
      return 2;
    case 'IN_PROGRESS':
    case 'ESCALATED':
    case 'REOPENED':
      return 3;
    case 'RESOLVED':
      return 4;
    case 'REJECTED':
      return -1;
    default:
      return 0;
  }
}

export function LifecycleStepper({ status }: { status: ReportStatus }) {
  const activeIndex = getStepIndex(status);

  return (
    <div className="space-y-4">
      {/* Alternate state notices */}
      {status === 'NEEDS_INFORMATION' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            <strong>More Information Required:</strong> Authorized reviewers need
            additional clarification before progressing this report.
          </span>
        </div>
      )}

      {status === 'REJECTED' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>
            <strong>Rejected:</strong> This complaint could not be progressed. Check the
            timeline below for the documented reason.
          </span>
        </div>
      )}

      {status === 'REOPENED' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
        >
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <span>
            <strong>Reopened:</strong> This report has been reopened for further review
            and follow-up.
          </span>
        </div>
      )}

      {/* Visual 5-step progress tracker */}
      <ol
        aria-label="Complaint lifecycle progress"
        className="grid gap-3 md:grid-cols-5 md:gap-2"
      >
        {LIFECYCLE_STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCompleted = activeIndex > index || (activeIndex === 4 && index === 4);
          const isCurrent = activeIndex === index && status !== 'RESOLVED';

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-3 md:flex-col md:items-center md:text-center"
            >
              <div className="relative flex items-center md:w-full md:justify-center">
                {index > 0 && (
                  <div
                    className={cn(
                      'hidden h-0.5 flex-1 md:block',
                      activeIndex >= index ? 'bg-civic-600' : 'bg-slate-200',
                    )}
                    aria-hidden="true"
                  />
                )}

                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    isCompleted
                      ? 'border-civic-700 bg-civic-700 text-white'
                      : isCurrent
                        ? 'border-civic-700 bg-civic-50 text-civic-800 ring-4 ring-civic-100'
                        : status === 'REJECTED'
                          ? 'border-red-200 bg-red-50 text-red-400'
                          : 'border-slate-200 bg-white text-slate-400',
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>

                {index < LIFECYCLE_STEPS.length - 1 && (
                  <div
                    className={cn(
                      'hidden h-0.5 flex-1 md:block',
                      activeIndex > index ? 'bg-civic-600' : 'bg-slate-200',
                    )}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="min-w-0 md:mt-2">
                <p
                  className={cn(
                    'text-xs font-semibold leading-tight',
                    isCompleted || isCurrent ? 'text-ink-primary' : 'text-ink-muted',
                  )}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-ink-muted md:mt-0.5">
                  {isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Pending'}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
