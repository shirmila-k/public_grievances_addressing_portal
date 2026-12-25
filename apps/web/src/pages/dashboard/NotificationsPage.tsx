import { Bell } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '@/components/common';

export function NotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        badge={<Badge variant="amber">Upcoming Phase</Badge>}
        title="Notifications"
        description="Status updates and clarification requests for your submitted complaints will appear here."
      />
      <EmptyState
        icon={<Bell className="h-6 w-6" />}
        title="Notifications module not connected yet"
        description="This placeholder confirms routing and responsive layout for citizen notifications. Real updates will be wired up after authentication and complaint tracking are built."
      />
    </div>
  );
}
