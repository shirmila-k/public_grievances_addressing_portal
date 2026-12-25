import { FolderKanban } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '@/components/common';

export function MyComplaintsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        badge={<Badge variant="amber">Upcoming Phase</Badge>}
        title="My Complaints"
        description="A private list showing only the complaints submitted under your account."
      />
      <EmptyState
        icon={<FolderKanban className="h-6 w-6" />}
        title="Complaint list coming in a later phase"
        description="No complaints or mock backend responses are loaded in Phase 1. Access control will ensure each citizen can only view their own submissions."
      />
    </div>
  );
}
