import { AlertCircle, FolderOpen, Lock, RefreshCw } from 'lucide-react';

export function StaffLoadingBlock({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6"
    >
      <div className="space-y-3 animate-pulse">
        <div className="h-4 w-48 rounded bg-[#E0E0E0]" />
        <div className="h-3 w-full rounded bg-[#F5F5F5]" />
        <div className="h-3 w-5/6 rounded bg-[#F5F5F5]" />
        <div className="h-3 w-2/3 rounded bg-[#F5F5F5]" />
      </div>
      <p className="mt-4 text-xs font-medium text-[#777777]">{label}</p>
    </div>
  );
}

export function StaffEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] text-[#555555]">
        <FolderOpen className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-[#111111]">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-[#777777]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StaffErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-[#555555] bg-[#FFFFFF] p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#333333]" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[#111111]">Unable to load data</p>
          <p className="mt-0.5 text-sm text-[#555555]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3.5 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function StaffPermissionDenied({
  message = 'You do not have permission to view this section.',
}: {
  message?: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] px-6 py-12 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#555555] bg-[#F5F5F5] text-[#333333]">
        <Lock className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-[#111111]">Access Restricted</h2>
      <p className="mt-1.5 max-w-md text-sm text-[#555555]">{message}</p>
    </div>
  );
}
