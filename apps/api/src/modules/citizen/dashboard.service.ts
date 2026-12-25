import type { CitizenDashboardRepository } from './dashboard.repository.js';
import type {
  CitizenDashboardDTO,
  DashboardComplaintSummary,
  DashboardStats,
  ReportStatus,
} from './dashboard.types.js';

const UNDER_REVIEW_STATUSES = new Set<ReportStatus>([
  'SUBMITTED',
  'TRIAGE',
  'UNDER_REVIEW',
  'NEEDS_INFORMATION',
]);

const IN_PROGRESS_STATUSES = new Set<ReportStatus>([
  'ASSIGNED',
  'IN_PROGRESS',
  'ESCALATED',
  'REOPENED',
]);

export function computeDashboardStats(
  complaints: DashboardComplaintSummary[],
): DashboardStats {
  let underReview = 0;
  let inProgress = 0;
  let resolved = 0;

  for (const complaint of complaints) {
    if (UNDER_REVIEW_STATUSES.has(complaint.status)) {
      underReview += 1;
    } else if (IN_PROGRESS_STATUSES.has(complaint.status)) {
      inProgress += 1;
    } else if (complaint.status === 'RESOLVED') {
      resolved += 1;
    }
  }

  return {
    total: complaints.length,
    underReview,
    inProgress,
    resolved,
  };
}

export class CitizenDashboardService {
  private readonly repo: CitizenDashboardRepository;

  constructor(repo: CitizenDashboardRepository) {
    this.repo = repo;
  }

  async getDashboardForCitizen(params: {
    userId: string;
    email: string;
  }): Promise<CitizenDashboardDTO> {
    const raw = await this.repo.getCitizenRecords(params);

    // Keep all complaints for accurate stats, return latest 5 for recent list
    const recentComplaints = [...raw.complaints]
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .slice(0, 5);

    const notifications = [...raw.notifications]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    return {
      stats: computeDashboardStats(raw.complaints),
      recentComplaints,
      notifications,
      meta: {
        dataSource: raw.dataSource,
        notice: raw.notice,
      },
    };
  }
}
