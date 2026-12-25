import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  RefreshCw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from '@/components/common';
import { useNotifications } from '@/hooks';
import { ROUTES, cn, formatDateTime } from '@/utils';

type NotificationFilter = 'all' | 'unread';

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  useEffect(() => {
    void refreshNotifications(filter);
  }, [filter, refreshNotifications]);

  const handleMarkOne = async (id: string) => {
    setMarkingId(id);
    try {
      await markAsRead(id);
      if (filter === 'unread') {
        await refreshNotifications('unread');
      }
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllAsRead();
      if (filter === 'unread') {
        await refreshNotifications('unread');
      }
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge={
          <Badge variant={unreadCount > 0 ? 'green' : 'neutral'} dot>
            {unreadCount} unread
          </Badge>
        }
        title="Notifications"
        description="In-app updates about your submitted complaints. Private department notes and other citizens' information are never shown."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={unreadCount === 0 || markingAll}
            isLoading={markingAll}
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={() => void handleMarkAll()}
          >
            Mark all as read
          </Button>
        }
      />

      {/* Filter tabs */}
      <div
        role="group"
        aria-label="Filter notifications"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { value: 'all', label: 'All' },
            { value: 'unread', label: `Unread (${unreadCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={cn(
              'cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
              filter === tab.value
                ? 'border-civic-700 bg-civic-700 text-white'
                : 'border-border-subtle bg-white text-ink-secondary hover:border-civic-300 hover:bg-civic-50',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void refreshNotifications(filter)}
          >
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <Card padding="md" className="space-y-3" aria-busy="true" aria-label="Loading notifications">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-20 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </Card>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<BellOff className="h-6 w-6" />}
          title={
            filter === 'unread' ? 'No unread notifications' : 'No notifications yet'
          }
          description={
            filter === 'unread'
              ? 'You have read all of your recent complaint updates.'
              : 'When you submit a report or its status changes, an update will appear here.'
          }
          action={
            filter === 'unread' ? (
              <Button variant="outline" onClick={() => setFilter('all')}>
                View all notifications
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <ul className="divide-y divide-border-subtle">
            {notifications.map((item) => (
              <li
                key={item.id}
                className={cn(
                  'flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between',
                  !item.isRead ? 'bg-civic-50/40' : 'bg-white',
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                      !item.isRead
                        ? 'bg-civic-100 text-civic-700'
                        : 'bg-slate-100 text-ink-muted',
                    )}
                    aria-hidden="true"
                  >
                    <Bell className="h-5 w-5" />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-ink-primary">
                        {item.title}
                      </h2>
                      <Badge variant={item.isRead ? 'neutral' : 'green'} dot>
                        {item.isRead ? 'Read' : 'Unread'}
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {item.message}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-ink-muted">
                      <Link
                        to={`${ROUTES.complaints}/${encodeURIComponent(item.complaintReference)}`}
                        className="font-mono font-semibold text-civic-700 hover:underline"
                      >
                        Complaint {item.complaintReference}
                      </Link>
                      <span>·</span>
                      <time>{formatDateTime(item.createdAt)}</time>
                    </div>
                  </div>
                </div>

                {!item.isRead && (
                  <div className="shrink-0 sm:pl-4">
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={markingId === item.id}
                      disabled={markingId === item.id}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => void handleMarkOne(item.id)}
                    >
                      Mark as read
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
