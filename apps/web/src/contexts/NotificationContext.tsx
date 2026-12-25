import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage, notificationService } from '@/services';
import type { NotificationItem } from '@/types';

export interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  refreshNotifications: (filter?: 'all' | 'unread') => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshNotifications = useCallback(
    async (filter: 'all' | 'unread' = 'all') => {
      if (!isAuthenticated) {
        setNotifications([]);
        setUnreadCount(0);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const data = await notificationService.listNotifications({ filter, limit: 50 });
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated],
  );

  // Sync unread count & clear state cleanly on login/logout or user switch
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setNotifications([]);
      setUnreadCount(0);
      setError(null);
      return;
    }

    let active = true;
    notificationService
      .listNotifications({ filter: 'all', limit: 20 })
      .then((data) => {
        if (active) {
          setNotifications(data.notifications);
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {
        // Silent background sync error; full page displays explicit error + retry
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  const markAsRead = useCallback(async (id: string) => {
    const result = await notificationService.markAsRead(id);
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? result.notification : item)),
    );
    setUnreadCount(result.unreadCount);
  }, []);

  const markAllAsRead = useCallback(async () => {
    const nextUnread = await notificationService.markAllAsRead();
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) => ({
        ...item,
        isRead: true,
        readAt: item.readAt ?? nowIso,
      })),
    );
    setUnreadCount(nextUnread);
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      error,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      error,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}
