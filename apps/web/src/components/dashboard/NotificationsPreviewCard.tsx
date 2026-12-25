import { Link } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import { Badge, Button, Card, CardHeader, CardTitle } from '@/components/common';
import type { DashboardNotificationPreview } from '@/types';
import { formatShortDate, ROUTES, cn } from '@/utils';

export interface NotificationsPreviewCardProps {
  notifications: DashboardNotificationPreview[];
  isLoading: boolean;
}

export function NotificationsPreviewCard({
  notifications,
  isLoading,
}: NotificationsPreviewCardProps) {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Card padding="none" className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
        <div className="flex items-center gap-2">
          <CardHeader className="mb-0">
            <CardTitle className="text-base">Recent Notifications</CardTitle>
          </CardHeader>
          {unreadCount > 0 && <Badge variant="green">{unreadCount} new</Badge>}
        </div>
        <Link to={ROUTES.notifications}>
          <Button variant="ghost" size="sm">
            View all
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading notifications">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <div
            className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-ink-muted"
            aria-hidden="true"
          >
            <BellOff className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-ink-primary">You&apos;re all caught up</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Complaint status updates and clarification requests will appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {notifications.map((item) => (
            <li
              key={item.id}
              className={cn(
                'flex items-start gap-3 px-5 py-3.5 transition-colors',
                !item.isRead ? 'bg-civic-50/40' : 'bg-white',
              )}
            >
              <span
                className={cn(
                  'mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                  !item.isRead
                    ? 'bg-civic-100 text-civic-700'
                    : 'bg-slate-100 text-ink-muted',
                )}
                aria-hidden="true"
              >
                <Bell className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink-primary">{item.title}</p>
                  {!item.isRead && (
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-civic-600"
                      title="Unread"
                    />
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                  {item.message}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                  <span className="font-mono font-medium">{item.complaintReference}</span>
                  <span>·</span>
                  <span>{formatShortDate(item.createdAt)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
