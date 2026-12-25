import type { BadgeVariant } from '@/components/common';
import type { ReportCategory, ReportStatus } from '@/types';

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  ROAD_INFRASTRUCTURE: 'Road & Infrastructure',
  WASTE_SANITATION: 'Waste & Sanitation',
  DRAINAGE_WATER: 'Drainage & Water',
  STREETLIGHT_PUBLIC_FACILITY: 'Streetlight & Facility',
  PUBLIC_HEALTH_ENVIRONMENT: 'Public Health & Environment',
  PUBLIC_SPACE_SAFETY: 'Public Space Safety',
  OTHER: 'Other',
};

const STATUS_META: Record<ReportStatus, { label: string; variant: BadgeVariant }> = {
  SUBMITTED: { label: 'Submitted', variant: 'neutral' },
  TRIAGE: { label: 'In Triage', variant: 'blue' },
  UNDER_REVIEW: { label: 'Under Review', variant: 'blue' },
  NEEDS_INFORMATION: { label: 'Needs Info', variant: 'amber' },
  ASSIGNED: { label: 'Assigned', variant: 'blue' },
  IN_PROGRESS: { label: 'In Progress', variant: 'amber' },
  ESCALATED: { label: 'Escalated', variant: 'red' },
  RESOLVED: { label: 'Resolved', variant: 'green' },
  REJECTED: { label: 'Rejected', variant: 'red' },
  REOPENED: { label: 'Reopened', variant: 'amber' },
};

export function getCategoryLabel(category: ReportCategory): string {
  return CATEGORY_LABELS[category] ?? 'Other';
}

export function getStatusMeta(status: ReportStatus): {
  label: string;
  variant: BadgeVariant;
} {
  return STATUS_META[status] ?? { label: status, variant: 'neutral' };
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
