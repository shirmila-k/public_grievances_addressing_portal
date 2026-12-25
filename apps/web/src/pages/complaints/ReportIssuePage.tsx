import { FilePlus2 } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '@/components/common';

export function ReportIssuePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        badge={<Badge variant="amber">Upcoming Phase</Badge>}
        title="Report an Issue"
        description="Submit civic issues with category selection, approximate location, privacy choices, and private photo/video evidence."
      />
      <EmptyState
        icon={<FilePlus2 className="h-6 w-6" />}
        title="Report form coming in a later phase"
        description="Issue submission, React Hook Form + Zod validation, location selection, and private file uploads will be implemented after Phase 1 approval."
      />
    </div>
  );
}
