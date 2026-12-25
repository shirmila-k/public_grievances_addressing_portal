import { SearchCheck } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '@/components/common';

export function TrackComplaintPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        badge={<Badge variant="amber">Upcoming Phase</Badge>}
        title="Track Complaint"
        description="Follow complaint progress privately using a secure, non-guessable tracking reference."
      />
      <EmptyState
        icon={<SearchCheck className="h-6 w-6" />}
        title="Tracking view coming in a later phase"
        description="Secure complaint tracking and timeline updates will be connected once the backend API contract is implemented."
      />
    </div>
  );
}
