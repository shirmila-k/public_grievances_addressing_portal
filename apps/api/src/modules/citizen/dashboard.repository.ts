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
 * Default fallback when the complaints database module is not yet migrated
 * and synthetic demo data is disabled (e.g., production).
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

interface SyntheticCitizenFixture {
  complaints: DashboardComplaintSummary[];
  notifications: DashboardNotificationPreview[];
}

/**
 * Temporary synthetic demo fixtures for Phase 3 UI/isolation demonstration ONLY.
 * All names, locations, references, and issues are 100% fictional.
 * Never enabled in production (`NODE_ENV === 'production'`).
 */
const SYNTHETIC_FIXTURES_BY_EMAIL: Record<string, SyntheticCitizenFixture> = {
  'asha.demo@example.com': {
    complaints: [
      {
        publicReference: 'CS-7K4P9Q2M',
        title: 'Overflowing waste near public park gate',
        category: 'WASTE_SANITATION',
        status: 'IN_PROGRESS',
        locationLabel: 'North Park Avenue (area level)',
        description:
          'Shared waste collection point near the north entrance has been overflowing for two days.',
        submittedAt: '2026-12-20T08:30:00.000Z',
        updatedAt: '2026-12-22T14:15:00.000Z',
        latestNote: 'Report acknowledged and scheduled for field clearance review.',
      },
      {
        publicReference: 'CS-3M8R2T6N',
        title: 'Damaged streetlight along bus stop lane',
        category: 'STREETLIGHT_PUBLIC_FACILITY',
        status: 'UNDER_REVIEW',
        locationLabel: 'Maple Crossing Zone 4 (area level)',
        description:
          'One pole near the evening bus stop has been non-functional since last weekend.',
        submittedAt: '2026-12-18T18:10:00.000Z',
        updatedAt: '2026-12-19T10:00:00.000Z',
        latestNote: 'Initial review is in progress.',
      },
      {
        publicReference: 'CS-9V2L5X1B',
        title: 'Pothole causing water pooling after rain',
        category: 'ROAD_INFRASTRUCTURE',
        status: 'ASSIGNED',
        locationLabel: 'Cedar Ring Road (area level)',
        description:
          'Medium-sized surface depression near the pedestrian crossing fills with water during rainfall.',
        submittedAt: '2026-12-14T09:45:00.000Z',
        updatedAt: '2026-12-16T11:20:00.000Z',
        latestNote: 'Queued for road maintenance assessment.',
      },
      {
        publicReference: 'CS-4H6D8W3K',
        title: 'Leaking public water standpost',
        category: 'DRAINAGE_WATER',
        status: 'RESOLVED',
        locationLabel: 'Lakeview Ward 2 (area level)',
        description:
          'Steady trickle from the public tap valve creating slippery pavement nearby.',
        submittedAt: '2026-12-05T07:15:00.000Z',
        updatedAt: '2026-12-10T16:40:00.000Z',
        latestNote: 'Tap washer replaced and leak stopped (synthetic demo closure note).',
      },
    ],
    notifications: [
      {
        id: 'notif-asha-1',
        complaintReference: 'CS-7K4P9Q2M',
        title: 'Status updated to In Progress',
        message: 'Your report about waste near North Park Avenue is now marked In Progress.',
        createdAt: '2026-12-22T14:15:00.000Z',
        isRead: false,
      },
      {
        id: 'notif-asha-2',
        complaintReference: 'CS-3M8R2T6N',
        title: 'Report is under review',
        message: 'Your streetlight observation near Maple Crossing is under initial review.',
        createdAt: '2026-12-19T10:00:00.000Z',
        isRead: false,
      },
      {
        id: 'notif-asha-3',
        complaintReference: 'CS-4H6D8W3K',
        title: 'Issue marked Resolved',
        message: 'A resolution summary has been added to CS-4H6D8W3K.',
        createdAt: '2026-12-10T16:40:00.000Z',
        isRead: true,
      },
    ],
  },
  'rohan.demo@example.com': {
    complaints: [
      {
        publicReference: 'CS-2P5N7J4C',
        title: 'Blocked stormwater drain grate',
        category: 'DRAINAGE_WATER',
        status: 'SUBMITTED',
        locationLabel: 'Riverfront Market Sector (area level)',
        description:
          'Leaves and debris are covering the drain grate at the corner, slowing runoff.',
        submittedAt: '2026-12-23T11:05:00.000Z',
        updatedAt: '2026-12-23T11:05:00.000Z',
        latestNote: 'Received by CivicSignal prototype.',
      },
      {
        publicReference: 'CS-8Q1F3Z9P',
        title: 'Broken bench slat at community playground',
        category: 'STREETLIGHT_PUBLIC_FACILITY',
        status: 'RESOLVED',
        locationLabel: 'Oakwood Playground (area level)',
        description: 'One wooden slat on the west seating bench was cracked.',
        submittedAt: '2026-12-01T15:20:00.000Z',
        updatedAt: '2026-12-08T12:00:00.000Z',
        latestNote: 'Bench repaired (synthetic demo closure note).',
      },
    ],
    notifications: [
      {
        id: 'notif-rohan-1',
        complaintReference: 'CS-2P5N7J4C',
        title: 'Report received',
        message: 'Your submission CS-2P5N7J4C has been logged for review.',
        createdAt: '2026-12-23T11:05:00.000Z',
        isRead: false,
      },
      {
        id: 'notif-rohan-2',
        complaintReference: 'CS-8Q1F3Z9P',
        title: 'Issue marked Resolved',
        message: 'A resolution summary has been posted for CS-8Q1F3Z9P.',
        createdAt: '2026-12-08T12:00:00.000Z',
        isRead: true,
      },
    ],
  },
};

export class SyntheticDemoDashboardRepository implements CitizenDashboardRepository {
  async getCitizenRecords(params: {
    userId: string;
    email: string;
  }): Promise<CitizenDashboardRawData> {
    const fixture = SYNTHETIC_FIXTURES_BY_EMAIL[params.email.toLowerCase()];

    return {
      complaints: fixture ? fixture.complaints.map((item) => ({ ...item })) : [],
      notifications: fixture ? fixture.notifications.map((item) => ({ ...item })) : [],
      dataSource: 'SYNTHETIC_DEMO',
      notice:
        'Showing temporary synthetic demo data for Phase 3 while the complaints database module is pending.',
    };
  }
}
