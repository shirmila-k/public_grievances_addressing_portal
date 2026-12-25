import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, ScrollText, X } from 'lucide-react';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { AuditLogEntry, StaffPagination } from '@/types/staff';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState<StaffPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [actorUserId, setActorUserId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await staffService.listAuditLogs({
        page,
        limit: 20,
        action: action || undefined,
        resourceType: resourceType || undefined,
        actorUserId: actorUserId || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setLogs(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, action, resourceType, actorUserId, fromDate, toDate]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const hasFilters = Boolean(action || resourceType || actorUserId || fromDate || toDate);

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadLogs();
  };

  const resetFilters = () => {
    setAction('');
    setResourceType('');
    setActorUserId('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
          Audit Logs
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Append-only governance log for privileged and workflow events. Passwords,
          tokens, and contact details are automatically redacted.
        </p>
      </header>

      <section
        aria-label="Audit log filters"
        className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-4 sm:p-5"
      >
        <form onSubmit={handleFilterSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="audit-action"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Action
            </label>
            <input
              id="audit-action"
              type="text"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              placeholder="e.g., CASE_REASSIGNED"
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>

          <div>
            <label
              htmlFor="audit-resource"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Resource type
            </label>
            <select
              id="audit-resource"
              value={resourceType}
              onChange={(e) => {
                setResourceType(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <option value="">All resources</option>
              <option value="REPORT">Report</option>
              <option value="EVIDENCE">Evidence</option>
              <option value="DEPARTMENT">Department</option>
              <option value="CATEGORY">Category</option>
              <option value="ROUTING_RULE">Routing Rule</option>
              <option value="USER_DEPARTMENT_ROLE">Staff Role</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="audit-actor"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Actor UUID
            </label>
            <input
              id="audit-actor"
              type="text"
              value={actorUserId}
              onChange={(e) => setActorUserId(e.target.value)}
              placeholder="Optional actor ID"
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>

          <div>
            <label
              htmlFor="audit-from"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              From date
            </label>
            <input
              id="audit-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>

          <div>
            <label
              htmlFor="audit-to"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              To date
            </label>
            <input
              id="audit-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-5">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
            <button
              type="submit"
              className="h-9 cursor-pointer rounded-lg bg-[#333333] px-4 text-xs font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              Apply Filters
            </button>
          </div>
        </form>
      </section>

      {isLoading && <StaffLoadingBlock label="Loading audit log records…" />}
      {!isLoading && error && <StaffErrorState message={error} onRetry={loadLogs} />}

      {!isLoading && !error && logs.length === 0 && (
        <StaffEmptyState
          title="No audit events found"
          description={
            hasFilters
              ? 'No audit records matched your filters.'
              : 'Privileged and workflow actions will appear here automatically.'
          }
        />
      )}

      {!isLoading && !error && logs.length > 0 && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#E0E0E0] bg-[#FFFFFF]">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F5F5F5] text-xs font-semibold uppercase tracking-wider text-[#555555]">
                  <th scope="col" className="px-4 py-3">
                    Timestamp
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Action
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Resource
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Actor ID
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Reason
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Metadata
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F5F5F5]">
                    <td className="px-4 py-3 text-xs text-[#555555] whitespace-nowrap">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-2 py-0.5 font-mono text-xs font-medium text-[#111111]">
                        <ScrollText className="h-3 w-3 text-[#555555]" aria-hidden="true" />
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#333333]">
                      <span className="font-medium">{entry.resourceType}</span>
                      {entry.resourceId && (
                        <span className="block font-mono text-[11px] text-[#777777]">
                          {entry.resourceId.slice(0, 8)}…
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#555555]">
                      {entry.actorUserId ? `${entry.actorUserId.slice(0, 8)}…` : 'SYSTEM'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#333333]">
                      {entry.reason ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#555555] max-w-[240px] truncate">
                      {Object.keys(entry.metadata).length > 0
                        ? JSON.stringify(entry.metadata)
                        : '{}'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] px-4 py-3 text-sm sm:flex-row">
            <p className="text-xs text-[#555555]">
              Page <strong className="text-[#111111]">{pagination.page}</strong> of{' '}
              <strong className="text-[#111111]">{pagination.totalPages}</strong> ·{' '}
              {pagination.total} total event{pagination.total === 1 ? '' : 's'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:border-[#E0E0E0] disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:border-[#E0E0E0] disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
