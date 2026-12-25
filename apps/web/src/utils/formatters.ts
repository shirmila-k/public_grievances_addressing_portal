import type { BadgeVariant } from '@/components/common';
import type { ReportCategory, ReportStatus } from '@/types';

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  ROAD_INFRASTRUCTURE: 'Road damage',
  WASTE_SANITATION: 'Garbage accumulation',
  WATER_LEAKAGE: 'Water leakage',
  DRAINAGE_PROBLEM: 'Drainage problems',
  DRAINAGE_WATER: 'Drainage & Water',
  STREETLIGHT_PUBLIC_FACILITY: 'Streetlight problems',
  PUBLIC_SANITATION: 'Public sanitation',
  ELECTRICITY_INFRASTRUCTURE: 'Electricity-related public infrastructure',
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

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
