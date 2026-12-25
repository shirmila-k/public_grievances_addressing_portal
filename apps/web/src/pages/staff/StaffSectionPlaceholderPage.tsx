import { StaffEmptyState } from '@/components/staff/StaffUiStates';

export function StaffSectionPlaceholderPage({
  title,
  description,
  phaseLabel = 'Phase 3',
}: {
  title: string;
  description: string;
  phaseLabel?: string;
}) {
  return (
    <div className="space-y-6">
      <header>
        <span className="inline-block rounded-lg border border-[#E0E0E0] bg-[#FFFFFF] px-2.5 py-0.5 text-xs font-medium text-[#555555]">
          {phaseLabel} Module
        </span>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#111111]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[#777777]">{description}</p>
      </header>
      <StaffEmptyState
        title={`${title} UI coming in ${phaseLabel}`}
        description="Backend API routes and role permissions are already enforced. No fabricated data is displayed here."
      />
    </div>
  );
}
