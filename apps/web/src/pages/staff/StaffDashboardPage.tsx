import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  HelpCircle,
  Inbox,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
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
import { STAFF_ROUTES, type StaffDashboardSummary } from '@/types/staff';

export function StaffDashboardPage() {
  const { identity, canAccessCases, canModerate } = useStaffAuth();
  const [summary, setSummary] = useState<StaffDashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(canAccessCases);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (!canAccessCases) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await staffService.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [canAccessCases]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  if (!canAccessCases) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            Welcome, {identity?.user.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Your account is scoped to content moderation operations.
          </p>
        </header>
        <div className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-[#333333]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-[#111111]">
                Moderation Workspace
              </h2>
              <p className="mt-1 text-sm text-[#555555]">
                Department case queue counts are restricted to assigned department
                reviewers and platform administrators.
              </p>
              {canModerate && (
                <Link
                  to={STAFF_ROUTES.moderation}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  Open Moderation Queue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const metricCards = summary
    ? [
        { label: 'Total Cases', value: summary.counts.totalCases, icon: ClipboardList },
        { label: 'Newly Submitted', value: summary.counts.newlySubmitted, icon: Inbox },
        { label: 'Under Review', value: summary.counts.underReview, icon: Eye },
        { label: 'Assigned', value: summary.counts.assigned, icon: UserCheck },
        { label: 'In Progress', value: summary.counts.inProgress, icon: Clock },
        {
          label: 'Needs More Info',
          value: summary.counts.needsInformation,
          icon: HelpCircle,
        },
        { label: 'Resolved', value: summary.counts.resolved, icon: CheckCircle2 },
        {
          label: 'Awaiting Action',
          value: summary.counts.awaitingAction,
          icon: ShieldAlert,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            Department Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            {summary?.scope === 'GLOBAL'
              ? 'Showing live operational counts across all active departments.'
              : 'Showing live operational counts within your authorized department scope.'}
          </p>
        </div>

        <Link
          to={STAFF_ROUTES.cases}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          Open Case Queue
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      {isLoading && <StaffLoadingBlock label="Loading department counts…" />}

      {!isLoading && error && <StaffErrorState message={error} onRetry={loadSummary} />}

      {!isLoading && !error && summary && (
        <>
          <section
            aria-label="Case status summary counts"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {metricCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#555555]">
                      {card.label}
                    </span>
                    <Icon className="h-4 w-4 text-[#555555]" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#111111]">
                    {card.value}
                  </p>
                </div>
              );
            })}
          </section>

          <section aria-labelledby="recent-cases-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="recent-cases-heading"
                className="text-lg font-semibold text-[#111111]"
              >
                Recent Cases in Scope
              </h2>
              <Link
                to={STAFF_ROUTES.cases}
                className="text-sm font-medium text-[#333333] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                View all
              </Link>
            </div>

            {summary.recentCases.length === 0 ? (
              <StaffEmptyState
                title="No cases in your department scope yet"
                description="When reports are assigned to your department, live counts and recent entries will appear here."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E0E0E0] bg-[#FFFFFF]">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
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
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Priority
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Submitted
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E0E0]">
                    {summary.recentCases.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F5F5F5]">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#111111]">
                          <Link
                            to={STAFF_ROUTES.caseDetail(item.id)}
                            className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[#111111]"
                          >
                            {item.publicReference}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#111111]">
                          {item.title}
                        </td>
                        <td className="px-4 py-3 text-[#555555]">
                          {item.categoryName}
                        </td>
                        <td className="px-4 py-3">
                          <StaffStatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-3">
                          <StaffPriorityBadge priority={item.priority} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#555555] whitespace-nowrap">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
