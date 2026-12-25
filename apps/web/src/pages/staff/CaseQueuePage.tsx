import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import {
  StaffPriorityBadge,
  StaffStatusBadge,
} from '@/components/staff/StaffStatusBadge';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { useStaffAuth } from '@/contexts/StaffAuthContext';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { Priority, ReportStatus } from '@/types/common';
import {
  STAFF_ROUTES,
  type StaffCategory,
  type StaffDepartment,
  type StaffPagination,
  type StaffReportSummary,
} from '@/types/staff';

const STATUS_OPTIONS: Array<{ value: ReportStatus; label: string }> = [
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'TRIAGE', label: 'Triage' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'NEEDS_INFORMATION', label: 'More Information Required' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'REOPENED', label: 'Reopened' },
];

const PRIORITY_OPTIONS: Array<{ value: Priority; label: string }> = [
  { value: 'LOW', label: 'Low' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT_REVIEW', label: 'Urgent Review' },
];

export function CaseQueuePage() {
  const { isGlobalAdmin } = useStaffAuth();

  const [items, setItems] = useState<StaffReportSummary[]>([]);
  const [pagination, setPagination] = useState<StaffPagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [departments, setDepartments] = useState<StaffDepartment[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [categoryCode, setCategoryCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void staffService
      .getCategories()
      .then(setCategories)
      .catch(() => {});
    if (isGlobalAdmin) {
      void staffService
        .getDepartments()
        .then(setDepartments)
        .catch(() => {});
    }
  }, [isGlobalAdmin]);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await staffService.listReports({
        page,
        limit: 10,
        search,
        status,
        categoryCode,
        departmentId: isGlobalAdmin ? departmentId : undefined,
        priority,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setItems(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status, categoryCode, departmentId, priority, fromDate, toDate, isGlobalAdmin]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const hasFilters = Boolean(
    search || status || categoryCode || departmentId || priority || fromDate || toDate,
  );

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setCategoryCode('');
    setDepartmentId('');
    setPriority('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
          Staff Case Queue
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Search, filter, and review cases within your authorized department scope.
          Filtering runs on the server.
        </p>
      </header>

      {/* Filter bar */}
      <section
        aria-label="Case queue filters"
        className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-4 sm:p-5"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor="queue-search"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Search reference, title, or area
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]"
                  aria-hidden="true"
                />
                <input
                  id="queue-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g., CS-DEMO-1001 or park"
                  className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
                />
              </div>
              <button
                type="submit"
                className="h-10 shrink-0 cursor-pointer rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Search
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="queue-status"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Status
            </label>
            <select
              id="queue-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as ReportStatus | '');
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="queue-priority"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Priority
            </label>
            <select
              id="queue-priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as Priority | '');
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <option value="">All priorities</option>
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="queue-category"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Category
            </label>
            <select
              id="queue-category"
              value={categoryCode}
              onChange={(e) => {
                setCategoryCode(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.code}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {isGlobalAdmin && (
            <div>
              <label
                htmlFor="queue-department"
                className="mb-1.5 block text-xs font-medium text-[#111111]"
              >
                Department
              </label>
              <select
                id="queue-department"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <option value="">All departments</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="queue-from"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Submitted from
            </label>
            <input
              id="queue-from"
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
              htmlFor="queue-to"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Submitted to
            </label>
            <input
              id="queue-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>
        </form>

        {hasFilters && (
          <div className="mt-4 flex items-center justify-end border-t border-[#E0E0E0] pt-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          </div>
        )}
      </section>

      {isLoading && <StaffLoadingBlock label="Fetching case queue from server…" />}

      {!isLoading && error && <StaffErrorState message={error} onRetry={loadQueue} />}

      {!isLoading && !error && items.length === 0 && (
        <StaffEmptyState
          title={hasFilters ? 'No matching cases found' : 'No cases in queue'}
          description={
            hasFilters
              ? 'No cases matched your current search or filters. Adjust or clear filters to try again.'
              : 'There are currently no cases assigned to your authorized scope.'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-4 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#E0E0E0] bg-[#FFFFFF]">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F5F5F5] text-xs font-semibold uppercase tracking-wider text-[#555555]">
                  <th scope="col" className="px-4 py-3">
                    Reference
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Issue Title
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Department
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Approx. Location
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Submitted
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Priority
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Reviewer
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F5F5F5]">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#111111] whitespace-nowrap">
                      <Link
                        to={STAFF_ROUTES.caseDetail(item.id)}
                        className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[#111111]"
                      >
                        {item.publicReference}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#111111]">
                      <Link
                        to={STAFF_ROUTES.caseDetail(item.id)}
                        className="hover:underline focus-visible:outline-2 focus-visible:outline-[#111111]"
                      >
                        {item.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#555555]">{item.categoryName}</td>
                    <td className="px-4 py-3 text-[#555555]">
                      {item.assignedDepartmentName ?? 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-[#555555]">{item.locationLabel}</td>
                    <td className="px-4 py-3 text-xs text-[#555555] whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StaffStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StaffPriorityBadge priority={item.priority} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[#555555]">
                      {item.assignedReviewerName ?? 'Unassigned'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] px-4 py-3 text-sm sm:flex-row">
            <p className="text-xs text-[#555555]">
              Page <strong className="text-[#111111]">{pagination.page}</strong> of{' '}
              <strong className="text-[#111111]">{pagination.totalPages}</strong> ·{' '}
              {pagination.total} total case{pagination.total === 1 ? '' : 's'}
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
