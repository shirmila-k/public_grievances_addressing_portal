import { Link } from 'react-router-dom';
import { Eye, FilePlus2, Inbox } from 'lucide-react';
import { Badge, Button, Card, CardHeader, CardTitle } from '@/components/common';
import type { DashboardComplaintSummary } from '@/types';
import { formatShortDate, getCategoryLabel, getStatusMeta, ROUTES } from '@/utils';

export interface RecentComplaintsCardProps {
  complaints: DashboardComplaintSummary[];
  isLoading: boolean;
  onViewDetails: (complaint: DashboardComplaintSummary) => void;
}

export function RecentComplaintsCard({
  complaints,
  isLoading,
  onViewDetails,
}: RecentComplaintsCardProps) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-4 sm:px-6">
        <CardHeader className="mb-0">
          <CardTitle>Recent Complaints</CardTitle>
          <p className="text-xs text-ink-secondary">
            Showing only complaints associated with your citizen account.
          </p>
        </CardHeader>
        <Link to={ROUTES.complaints}>
          <Button variant="ghost" size="sm">
            View all
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5 sm:p-6" aria-busy="true" aria-label="Loading complaints">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-civic-50 text-civic-700"
            aria-hidden="true"
          >
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-ink-primary">No complaints yet</h3>
          <p className="mt-1.5 max-w-sm text-sm text-ink-secondary">
            You have not submitted any civic issue reports yet. Your recent submissions and
            updates will appear here.
          </p>
          <Link to={ROUTES.reportIssue} className="mt-5">
            <Button size="sm" leftIcon={<FilePlus2 className="h-4 w-4" />}>
              Report Your First Issue
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop table view */}
          <div className="hidden overflow-x-auto md:block">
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
                {complaints.map((complaint) => {
                  const statusMeta = getStatusMeta(complaint.status);
                  return (
                    <tr
                      key={complaint.publicReference}
                      className="transition-colors hover:bg-canvas/70"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs font-semibold text-ink-primary">
                        {complaint.publicReference}
                      </td>
                      <td className="max-w-[260px] px-4 py-4">
                        <p className="truncate font-medium text-ink-primary">
                          {complaint.title}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-ink-secondary">
                        {getCategoryLabel(complaint.category)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-ink-secondary">
                        {formatShortDate(complaint.submittedAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <Badge variant={statusMeta.variant} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => onViewDetails(complaint)}
                        >
                          View details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked card view */}
          <ul className="divide-y divide-border-subtle md:hidden">
            {complaints.map((complaint) => {
              const statusMeta = getStatusMeta(complaint.status);
              return (
                <li key={complaint.publicReference} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-ink-muted">
                        {complaint.publicReference}
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-ink-primary">
                        {complaint.title}
                      </h3>
                    </div>
                    <Badge variant={statusMeta.variant} dot>
                      {statusMeta.label}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span>{getCategoryLabel(complaint.category)}</span>
                    <span>{formatShortDate(complaint.submittedAt)}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => onViewDetails(complaint)}
                  >
                    View details
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}
