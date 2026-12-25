import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilePlus2,
  FolderKanban,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
} from '@/components/common';
import { getApiErrorMessage, reportService } from '@/services';
import type {
  OwnerReportItem,
  PaginationMeta,
  ReportStatusFilter,
} from '@/types';
import {
  ROUTES,
  cn,
  formatShortDate,
  getCategoryLabel,
  getStatusMeta,
} from '@/utils';

const STATUS_FILTER_OPTIONS: Array<{ value: ReportStatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'NEEDS_INFORMATION', label: 'More Information Required' },
];

const PAGE_SIZE = 10;

export function MyComplaintsPage() {
  const [reports, setReports] = useState<OwnerReportItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Debounce search query so typing does not trigger excessive requests
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await reportService.listMyReports({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter,
        search: debouncedSearch || undefined,
      });
      setReports(data.reports);
      setPagination(data.pagination);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const hasActiveFilters = statusFilter !== 'ALL' || Boolean(debouncedSearch);

  const handleClearFilters = () => {
    setStatusFilter('ALL');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge={
          <Badge variant="green" dot>
            Private Citizen View
          </Badge>
        }
        title="My Complaints"
        description="View only the civic issue reports submitted under your account. Official statuses are managed exclusively by authorized reviewers."
        actions={
          <Link to={ROUTES.reportIssue}>
            <Button leftIcon={<FilePlus2 className="h-4 w-4" />}>
              Report an Issue
            </Button>
          </Link>
        }
      />

      {/* Search & Filter Toolbar */}
      <Card padding="sm" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <Input
              aria-label="Search complaints"
              placeholder="Search by Complaint ID, issue title, or category..."
              leftIcon={<Search className="h-4 w-4" />}
              rightIcon={
                searchInput ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchInput('')}
                    className="cursor-pointer rounded p-0.5 text-ink-muted hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : undefined
              }
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter complaints by status"
          className="flex flex-wrap gap-2"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatusFilter(option.value);
                  setPage(1);
                }}
                className={cn(
                  'cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-civic-700 bg-civic-700 text-white'
                    : 'border-border-subtle bg-white text-ink-secondary hover:border-civic-300 hover:bg-civic-50 hover:text-civic-800',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </Card>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadReports()}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Results list */}
      {isLoading ? (
        <Card padding="md" className="space-y-3" aria-busy="true" aria-label="Loading complaints">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </Card>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={
            hasActiveFilters
              ? 'No matching complaints found'
              : 'You have not submitted any complaints yet'
          }
          description={
            hasActiveFilters
              ? 'Try changing the status filter or searching with a different keyword.'
              : 'When you report a civic problem, it will appear here so you can review its details and status history.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={handleClearFilters}>
                Clear filters
              </Button>
            ) : (
              <Link to={ROUTES.reportIssue}>
                <Button leftIcon={<FilePlus2 className="h-4 w-4" />}>
                  Report Your First Issue
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th scope="col" className="px-6 py-3">
                    Complaint ID
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Issue Title
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Location
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Submitted
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {reports.map((report) => {
                  const statusMeta = getStatusMeta(report.status);
                  return (
                    <tr
                      key={report.publicReference}
                      className="transition-colors hover:bg-canvas/70"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs font-semibold text-ink-primary">
                        {report.publicReference}
                      </td>
                      <td className="max-w-[230px] px-4 py-4">
                        <p className="truncate font-medium text-ink-primary">
                          {report.title}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-ink-secondary">
                        {getCategoryLabel(report.categoryCode)}
                      </td>
                      <td className="max-w-[180px] px-4 py-4 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                          <span className="truncate">{report.locationText}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-ink-secondary">
                        {formatShortDate(report.submittedAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <Badge variant={statusMeta.variant} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <Link to={`${ROUTES.complaints}/${encodeURIComponent(report.publicReference)}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            View details
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile / tablet card view */}
          <ul className="divide-y divide-border-subtle lg:hidden">
            {reports.map((report) => {
              const statusMeta = getStatusMeta(report.status);
              return (
                <li key={report.publicReference} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-ink-muted">
                        {report.publicReference}
                      </p>
                      <h2 className="mt-0.5 text-sm font-semibold text-ink-primary">
                        {report.title}
                      </h2>
                    </div>
                    <Badge variant={statusMeta.variant} dot>
                      {statusMeta.label}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                    <span>{getCategoryLabel(report.categoryCode)}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                      {report.locationText}
                    </span>
                    <span>{formatShortDate(report.submittedAt)}</span>
                  </div>
                  <Link
                    to={`${ROUTES.complaints}/${encodeURIComponent(report.publicReference)}`}
                    className="block"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      fullWidth
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      View details
                    </Button>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Pagination footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-canvas px-5 py-3.5 text-xs text-ink-secondary">
            <span>
              Showing{' '}
              <strong className="text-ink-primary">
                {(pagination.page - 1) * pagination.pageSize + 1}
              </strong>
              –
              <strong className="text-ink-primary">
                {Math.min(pagination.page * pagination.pageSize, pagination.total)}
              </strong>{' '}
              of <strong className="text-ink-primary">{pagination.total}</strong> complaint
              {pagination.total === 1 ? '' : 's'}
            </span>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Previous
              </Button>
              <span className="px-2 font-medium text-ink-primary">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                onClick={() =>
                  setPage((prev) => Math.min(pagination.totalPages, prev + 1))
                }
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
