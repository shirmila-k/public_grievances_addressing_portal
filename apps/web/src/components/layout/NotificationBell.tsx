import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff, Check, CheckCheck } from 'lucide-react';
import { useNotifications } from '@/hooks';
import { ROUTES, cn, formatDateTime } from '@/utils';

export function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, refreshNotifications } =
    useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      void refreshNotifications('all');
    }
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllAsRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const previewItems = notifications.slice(0, 5);
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-civic-700 px-1 text-[10px] font-bold leading-[18px] text-white shadow-sm">
            {badgeLabel}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[var(--shadow-modal)] sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
            <span className="text-sm font-semibold text-ink-primary">
              Notifications {unreadCount > 0 && `(${unreadCount})`}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAll()}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-civic-700 hover:text-civic-800 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          {previewItems.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <BellOff className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink-primary">
                No notifications yet
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Updates about your complaints will appear here.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-border-subtle overflow-y-auto">
              {previewItems.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    'flex items-start gap-2.5 px-4 py-3 transition-colors',
                    !item.isRead ? 'bg-civic-50/50' : 'bg-white',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      !item.isRead ? 'bg-civic-600' : 'bg-slate-300',
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink-primary">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                      {item.message}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                      <Link
                        to={`${ROUTES.complaints}/${encodeURIComponent(item.complaintReference)}`}
                        onClick={() => setIsOpen(false)}
                        className="font-mono font-semibold text-civic-700 hover:underline"
                      >
                        {item.complaintReference}
                      </Link>
                      <span>{formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>
                  {!item.isRead && (
                    <button
                      type="button"
                      title="Mark as read"
                      aria-label={`Mark "${item.title}" as read`}
                      onClick={() => void markAsRead(item.id)}
                      className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-civic-100 hover:text-civic-800"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-border-subtle bg-canvas px-4 py-2.5 text-center">
            <Link
              to={ROUTES.notifications}
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-civic-700 hover:text-civic-800 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
