import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  Inbox,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { Priority, ReportStatus } from '@/types/common';

const STATUS_META: Record<
  ReportStatus,
  { label: string; icon: typeof Inbox; inverted?: boolean; dashed?: boolean }
> = {
  SUBMITTED: { label: 'Submitted', icon: Inbox },
  TRIAGE: { label: 'Triage', icon: Eye },
  UNDER_REVIEW: { label: 'Under Review', icon: Eye },
  ASSIGNED: { label: 'Assigned', icon: UserCheck },
  IN_PROGRESS: { label: 'In Progress', icon: Clock },
  NEEDS_INFORMATION: { label: 'More Information Required', icon: HelpCircle, dashed: true },
  ESCALATED: { label: 'Escalated', icon: ShieldAlert, inverted: true },
  RESOLVED: { label: 'Resolved', icon: CheckCircle2, inverted: true },
  REJECTED: { label: 'Rejected', icon: XCircle, dashed: true },
  REOPENED: { label: 'Reopened', icon: RotateCcw },
};

const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT_REVIEW: 'Urgent Review',
};

export function StaffStatusBadge({ status }: { status: ReportStatus }) {
  const meta = STATUS_META[status] ?? { label: status, icon: AlertCircle };
  const Icon = meta.icon;

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap border',
        meta.inverted
          ? 'bg-[#333333] text-[#FFFFFF] border-[#333333]'
          : meta.dashed
            ? 'bg-[#FFFFFF] text-[#111111] border-[#555555] border-dashed'
            : 'bg-[#F5F5F5] text-[#111111] border-[#E0E0E0]',
      ].join(' ')}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function StaffPriorityBadge({ priority }: { priority: Priority }) {
  const isHigh = priority === 'HIGH' || priority === 'URGENT_REVIEW';
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium whitespace-nowrap border',
        isHigh
          ? 'bg-[#FFFFFF] text-[#111111] border-[#333333]'
          : 'bg-[#F5F5F5] text-[#555555] border-[#E0E0E0]',
      ].join(' ')}
    >
      {PRIORITY_LABELS[priority] ?? priority}
    </span>
  );
}
