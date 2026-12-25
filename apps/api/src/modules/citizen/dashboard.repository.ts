import type { NotificationsRepository } from '../notifications/notifications.repository.js';
import type { ReportsRepository } from '../reports/reports.repository.js';
import type { ReportCategory, ReportStatus } from './dashboard.types.js';
import type {
  DashboardComplaintSummary,
  DashboardDataSource,
  DashboardNotificationPreview,
} from './dashboard.types.js';

export interface CitizenDashboardRawData {
  complaints: DashboardComplaintSummary[];
  notifications: DashboardNotificationPreview[];
  dataSource: DashboardDataSource;
  notice: string | null;
}

export interface CitizenDashboardRepository {
  /**
   * Fetches complaints & notifications strictly belonging to the authenticated citizen.
   */
  getCitizenRecords(params: { userId: string; email: string }): Promise<CitizenDashboardRawData>;
}

/**
 * Live database-backed dashboard repository reading strictly from the authenticated
 * citizen's persisted `reports` and `notifications` records.
 */
export class LiveCitizenDashboardRepository implements CitizenDashboardRepository {
  private readonly reportsRepo: ReportsRepository;
  private readonly notificationsRepo: NotificationsRepository;

  constructor(
    reportsRepo: ReportsRepository,
    notificationsRepo: NotificationsRepository,
  ) {
    this.reportsRepo = reportsRepo;
    this.notificationsRepo = notificationsRepo;
  }

  async getCitizenRecords(params: {
    userId: string;
    email: string;
  }): Promise<CitizenDashboardRawData> {
    const [reportsResult, notificationRows] = await Promise.all([
      this.reportsRepo.findReportsByReporter({
        reporterUserId: params.userId,
        page: 1,
        pageSize: 50,
        status: 'ALL',
      }),
      this.notificationsRepo.listForRecipient({
        recipientUserId: params.userId,
        unreadOnly: false,
        limit: 5,
      }),
    ]);

    const complaints: DashboardComplaintSummary[] = reportsResult.items.map((report) => {
      const latestEvent = report.events?.length
        ? [...report.events]
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .find(
              (ev) =>
                ev.eventType !== 'INTERNAL_NOTE' &&
                ev.eventType !== 'STAFF_NOTE' &&
                ev.eventType !== 'MODERATOR_NOTE' &&
                ev.eventType !== 'IDENTITY_ACCESS',
            )
        : undefined;

      return {
        publicReference: report.publicReference,
        title: report.title,
        category: report.categoryCode as ReportCategory,
        status: report.status as ReportStatus,
        locationLabel: `${report.locationText} (area level)`,
        description: report.description,
        submittedAt: report.createdAt.toISOString(),
        updatedAt: report.updatedAt.toISOString(),
        latestNote: latestEvent?.note ?? null,
      };
    });

    const notifications: DashboardNotificationPreview[] = notificationRows.map((row) => ({
      id: row.id,
      complaintReference: row.reportReference,
      title: row.title,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
      isRead: row.isRead,
    }));

    return {
      complaints,
      notifications,
      dataSource: 'DATABASE',
      notice: null,
    };
  }
}

/**
 * Fallback repository when reports/notifications modules are not mounted.
 */
export class EmptyCitizenDashboardRepository implements CitizenDashboardRepository {
  async getCitizenRecords(): Promise<CitizenDashboardRawData> {
    return {
      complaints: [],
      notifications: [],
      dataSource: 'AWAITING_COMPLAINTS_MODULE',
      notice:
        'Complaint submission and tracking persistence are not connected yet. No records are stored yet.',
    };
  }
}
