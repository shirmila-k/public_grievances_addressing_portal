import type { ReportRecord } from './reports.types.js';

export interface SafeEvidenceDTO {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  moderationStatus: string;
  uploadedAt: string;
}

export interface SafeCaseEventDTO {
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string;
}

/**
 * Owner-facing safe complaint DTO.
 * Explicitly omits `id` (internal UUID), `reporterUserId`, reporter email/phone,
 * staff actor IDs, and private `storageKey`.
 */
export interface OwnerReportDTO {
  publicReference: string;
  title: string;
  description: string;
  categoryCode: string;
  status: string;
  locationText: string;
  latitude: number;
  longitude: number;
  additionalNotes: string | null;
  confidentialityMode: string;
  evidenceCount: number;
  evidence: SafeEvidenceDTO[];
  statusHistory: SafeCaseEventDTO[];
  departmentResponse: {
    message: string;
    respondedAt: string;
  } | null;
  submittedAt: string;
  updatedAt: string;
}

/**
 * Standard non-owner / operational view serializer.
 * Never includes reporter identity, contact info, exact internal IDs, or private storage paths.
 */
export interface OperationalSafeReportDTO {
  publicReference: string;
  title: string;
  description: string;
  categoryCode: string;
  status: string;
  location: {
    label: string;
    precision: 'APPROXIMATE';
  };
  confidentialityMode: string;
  reporter: {
    identityVisible: false;
  };
  submittedAt: string;
  updatedAt: string;
}

export function toOwnerReportDTO(report: ReportRecord): OwnerReportDTO {
  const evidence = (report.evidence ?? []).map((item) => ({
    id: item.id,
    originalFilename: item.originalFilename,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    moderationStatus: item.moderationStatus,
    uploadedAt: item.uploadedAt.toISOString(),
  }));

  const sortedEvents = [...(report.events ?? [])].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  const statusHistory: SafeCaseEventDTO[] = sortedEvents.map((event) => ({
    eventType: event.eventType,
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    note: event.note,
    createdAt: event.createdAt.toISOString(),
  }));

  // Latest citizen-visible department response event (posted by Developer B's workflow)
  const latestDepartmentEvent = [...sortedEvents]
    .reverse()
    .find(
      (event) =>
        event.eventType === 'DEPARTMENT_RESPONSE' ||
        event.eventType === 'RESOLUTION_SUMMARY',
    );

  return {
    publicReference: report.publicReference,
    title: report.title,
    description: report.description,
    categoryCode: report.categoryCode,
    status: report.status,
    locationText: report.locationText,
    latitude: report.latitude,
    longitude: report.longitude,
    additionalNotes: report.additionalNotes,
    confidentialityMode: report.confidentialityMode,
    evidenceCount: evidence.length,
    evidence,
    statusHistory,
    departmentResponse:
      latestDepartmentEvent && latestDepartmentEvent.note
        ? {
            message: latestDepartmentEvent.note,
            respondedAt: latestDepartmentEvent.createdAt.toISOString(),
          }
        : null,
    submittedAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}

export function toOperationalSafeReportDTO(report: ReportRecord): OperationalSafeReportDTO {
  return {
    publicReference: report.publicReference,
    title: report.title,
    description: report.description,
    categoryCode: report.categoryCode,
    status: report.status,
    location: {
      label: report.locationText,
      precision: 'APPROXIMATE',
    },
    confidentialityMode: report.confidentialityMode,
    reporter: {
      identityVisible: false,
    },
    submittedAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}
