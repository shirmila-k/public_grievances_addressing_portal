import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BarChart3, Clock, EyeOff, RefreshCw, X } from 'lucide-react';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { AdminAnalyticsSummary } from '@/types/staff';

function GrayscaleBarList({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: Array<{
    key: string;
    label: string;
    count: number | null;
    suppressed?: boolean;
  }>;
  emptyText: string;
}) {
  const maxVal = Math.max(
    1,
    ...items.map((i) => (i.suppressed || i.count === null ? 0 : i.count)),
  );

  return (
    <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
      <h2 className="text-base font-semibold text-[#111111]">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-[#777777]">{emptyText}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => {
            const pct =
              item.suppressed || item.count === null
                ? 0
                : Math.round((item.count / maxVal) * 100);
            return (
              <li key={item.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#111111]">
                    {item.label}
                  </span>
                  <span className="shrink-0 font-mono text-[#555555]">
                    {item.suppressed ? '< 3 (suppressed)' : item.count ?? 0}
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full border border-[#E0E0E0] bg-[#F5F5F5]"
                  aria-hidden="true"
                >
                  {!item.suppressed && (
                    <div
                      className="h-full bg-[#333333] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AdminAnalyticsSummary | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(
    async (opts?: { from?: string; to?: string }) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await staffService.getAnalyticsSummary({
          from: opts?.from ?? (fromDate || undefined),
          to: opts?.to ?? (toDate || undefined),
        });
        setSummary(data);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    },
    [fromDate, toDate],
  );

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadSummary();
  };

  const handleReset = () => {
    setFromDate('');
    setToDate('');
    void loadSummary({ from: undefined, to: undefined });
  };

  const statusItems = summary
    ? Object.entries(summary.byStatus).map(([status, count]) => ({
        key: status,
        label: status.replaceAll('_', ' '),
        count: count ?? 0,
      }))
    : [];

  const maxTrend = summary
    ? Math.max(1, ...summary.resolutionTrend.map((t) => t.resolvedCount))
    : 1;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            Operational Analytics
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Aggregate operational metrics derived from live database records. Reporter
            identities are never exposed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadSummary()}
          disabled={isLoading}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3.5 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </header>

      {/* Date range filters */}
      <section
        aria-label="Analytics date range filter"
        className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-4 sm:p-5"
      >
        <form onSubmit={handleFilterSubmit} className="flex flex-wrap items-end gap-4">
          <div className="min-w-[160px] flex-1">
            <label
              htmlFor="analytics-from"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              From date
            </label>
            <input
              id="analytics-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>
          <div className="min-w-[160px] flex-1">
            <label
              htmlFor="analytics-to"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              To date
            </label>
            <input
              id="analytics-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>
          <div className="flex items-center gap-2">
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Reset
              </button>
            )}
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              Apply Range
            </button>
          </div>
        </form>
      </section>

      {isLoading && <StaffLoadingBlock label="Computing aggregate metrics…" />}
      {!isLoading && error && (
        <StaffErrorState message={error} onRetry={() => void loadSummary()} />
      )}

      {!isLoading && !error && summary && summary.totalReports === 0 && (
        <StaffEmptyState
          title="No reports in selected period"
          description="Operational charts and turnaround medians will appear once reports exist within the selected date range."
        />
      )}

      {!isLoading && !error && summary && summary.totalReports > 0 && (
        <>
          {/* Privacy notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] px-4 py-3 text-xs text-[#555555]">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
            <p>
              Privacy safeguard: granular category and department breakdowns with fewer
              than <strong className="text-[#111111]">{summary.privacyThreshold}</strong>{' '}
              reports are suppressed to reduce re-identification risk.
            </p>
          </div>

          {/* Primary KPI cards */}
          <section
            aria-label="Operational summary counts"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              { label: 'Total Reports', value: summary.totalReports },
              { label: 'Pending Cases', value: summary.kpis.pendingCases },
              { label: 'Assigned Cases', value: summary.kpis.assignedCases },
              { label: 'In Progress', value: summary.kpis.inProgressCases },
              { label: 'Resolved Cases', value: summary.kpis.resolvedCases },
              { label: 'Rejected Cases', value: summary.kpis.rejectedCases },
              { label: 'Reopened Cases', value: summary.kpis.reopenedCases },
              { label: 'Flagged for Moderation', value: summary.flaggedReports },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5"
              >
                <p className="text-xs font-medium text-[#555555]">{kpi.label}</p>
                <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#111111]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </section>

          {/* Turnaround medians */}
          <section
            aria-label="Median turnaround times"
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#555555]">
                <Clock className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                <span>Median Time to First Review</span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-[#111111]">
                {summary.medianHoursToFirstReview === null
                  ? 'No review events yet'
                  : `${summary.medianHoursToFirstReview} hrs`}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#555555]">
                <BarChart3 className="h-4 w-4 text-[#333333]" aria-hidden="true" />
                <span>Median Time to Assignment</span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-[#111111]">
                {summary.medianHoursToAssignment === null
                  ? 'No assignment events yet'
                  : `${summary.medianHoursToAssignment} hrs`}
              </p>
            </div>
          </section>

          {/* Breakdowns & ageing */}
          <div className="grid gap-6 lg:grid-cols-2">
            <GrayscaleBarList
              title="Reports by Status"
              items={statusItems}
              emptyText="No status data available."
            />
            <GrayscaleBarList
              title="Open Case Ageing"
              items={summary.caseAgeing}
              emptyText="No open cases."
            />
            <GrayscaleBarList
              title="Reports by Category"
              items={summary.byCategory.map((c) => ({
                key: c.categoryCode,
                label: c.categoryName,
                count: c.count,
                suppressed: c.suppressed,
              }))}
              emptyText="No category data available."
            />
            <GrayscaleBarList
              title="Reports by Department"
              items={summary.byDepartment.map((d) => ({
                key: d.departmentId ?? '__UNASSIGNED__',
                label: d.departmentName,
                count: d.count,
                suppressed: d.suppressed,
              }))}
              emptyText="No department data available."
            />
          </div>

          {/* Resolution trend */}
          <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
            <h2 className="text-base font-semibold text-[#111111]">Resolution Trends</h2>
            {summary.resolutionTrend.length === 0 ? (
              <p className="mt-4 text-sm text-[#777777]">
                No resolved case events recorded in this period.
              </p>
            ) : (
              <div className="mt-4 flex items-end gap-3 overflow-x-auto pb-2">
                {summary.resolutionTrend.map((point) => {
                  const heightPct = Math.max(
                    12,
                    Math.round((point.resolvedCount / maxTrend) * 100),
                  );
                  return (
                    <div
                      key={point.date}
                      className="flex min-w-[64px] flex-col items-center gap-1.5"
                    >
                      <span className="font-mono text-xs font-semibold text-[#111111]">
                        {point.resolvedCount}
                      </span>
                      <div className="flex h-28 w-8 items-end overflow-hidden rounded-t-md border border-[#E0E0E0] bg-[#F5F5F5]">
                        <div
                          className="w-full bg-[#333333]"
                          style={{ height: `${heightPct}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#555555]">
                        {point.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
