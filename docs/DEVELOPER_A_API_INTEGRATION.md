# CivicSignal — Developer A API & Integration Documentation

> **Owner:** Developer A (Citizen Experience & Privacy)  
> **Target Audience:** Developer B (Department Workflow, Moderation, Audit, Analytics)  
> **Base URL:** `/api/v1`

---

## 1. Shared Conventions & Security

- **Authentication:** Opaque random session token stored as a SHA-256 hash in `auth_sessions`, delivered via **`HttpOnly`, `SameSite=Lax`, `Secure` (prod)** cookie `cs_session`.
- **CSRF Protection:** Double-submit cookie (`cs_csrf`) + `X-CSRF-Token` request header verified on every mutating request (`POST`, `PATCH`, `PUT`, `DELETE`). Fetch initial token from `GET /api/v1/auth/csrf`.
- **Response Envelope:**
  - Success: `{ "data": { ... } }`
  - Error: `{ "error": { "code": "ERROR_CODE", "message": "Safe user-facing message", "details?": [{ "field": "...", "message": "..." }] } }`
- **Complaint ID Format:** `CS-[2-9A-HJ-NP-Z]{8}` (random, non-sequential, cryptographically generated).
- **Tracking Token Format:** 192-bit random base64url string returned **once** on creation/regeneration. Only its 64-char SHA-256 hash is stored in `tracking_credentials`.
- **Shared Status Values:**
  `SUBMITTED`, `TRIAGE`, `UNDER_REVIEW`, `ASSIGNED`, `IN_PROGRESS`, `NEEDS_INFORMATION`, `ESCALATED`, `RESOLVED`, `REJECTED`, `REOPENED`
- **Category Codes:**
  `ROAD_INFRASTRUCTURE`, `WASTE_SANITATION`, `WATER_LEAKAGE`, `DRAINAGE_PROBLEM`, `DRAINAGE_WATER`, `STREETLIGHT_PUBLIC_FACILITY`, `PUBLIC_SANITATION`, `ELECTRICITY_INFRASTRUCTURE`, `PUBLIC_HEALTH_ENVIRONMENT`, `PUBLIC_SPACE_SAFETY`, `OTHER`

---

## 2. Shared Database Tables (Prisma / PostgreSQL)

Schema location: [schema.prisma](file:///c:/Desktop/task/public_grievances/CivicSignal_Foundation_Pack/civicsignal_foundation/apps/api/prisma/schema.prisma)

| Table | Owner | Purpose |
|---|---|---|
| `users` | Shared | Citizen & staff accounts (`display_name`, `email`, `phone`, `password_hash`, `privacy_accepted_at`, `is_active`) |
| `auth_sessions` | Dev A | Server-side revocable hashed session tokens |
| `password_reset_tokens` | Dev A | Single-use hashed password-reset tokens |
| `reports` | Shared | Civic issue records (`public_reference`, `reporter_user_id`, `category_code`, `status`, approximate location) |
| `reporter_private` | Dev A | Separated confidentiality preference (`NORMAL` / `CONFIDENTIAL`) & contact consent |
| `evidence` | Shared | Metadata only (`storage_key`, verified `mime_type`, `size_bytes`, `sha256`, `moderation_status`) |
| `report_links` | Dev A | Optional submitted URLs (never fetched server-side) |
| `case_events` | Shared | Timestamped status history (`SUBMITTED`, `ASSIGNED`, `DEPARTMENT_RESPONSE`, `RESOLUTION_SUMMARY`, `INTERNAL_NOTE`) |
| `audit_logs` | Shared | Append-only privileged/privacy audit trail (no PII in `metadata`) |
| `tracking_credentials` | Dev A | SHA-256 hashes of high-entropy public tracking tokens |
| `notifications` | Shared | Citizen in-app notifications (`recipient_user_id`, `report_reference`, `event_type`, `title`, `message`, `is_read`) |

---

## 3. Developer A API Endpoints

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Request Body | Success Response | Common Errors |
|---|---|---|---|---|---|
| `GET` | `/csrf` | Public | — | `200 { data: { csrfToken } }` | — |
| `POST` | `/register` | CSRF | `{ fullName, email, mobileNumber, password, confirmPassword, acceptPrivacyPolicy: true }` | `201 { data: { user, message } }` + sets `cs_session` | `400 VALIDATION_ERROR`, `403 CSRF_INVALID`, `409 EMAIL_ALREADY_IN_USE`, `429 RATE_LIMITED` |
| `POST` | `/login` | CSRF | `{ email, password, rememberMe? }` | `200 { data: { user, message } }` + sets `cs_session` | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 CSRF_INVALID`, `429 RATE_LIMITED` |
| `POST` | `/logout` | CSRF | — | `200 { data: { message } }` + revokes session | `403 CSRF_INVALID` |
| `GET` | `/me` | Session | — | `200 { data: { user } }` | `401 UNAUTHENTICATED`, `401 SESSION_EXPIRED` |
| `PATCH` | `/me` | Session + CSRF | `{ fullName, mobileNumber }` | `200 { data: { user, message } }` | `400 VALIDATION_ERROR`, `401`, `403` |
| `POST` | `/forgot-password` | CSRF | `{ email }` | `200 { data: { message } }` (identical message always) | `400`, `403`, `429` |
| `POST` | `/reset-password` | CSRF | `{ token, password, confirmPassword }` | `200 { data: { message } }` (revokes all sessions) | `400 INVALID_RESET_TOKEN`, `403`, `429` |

### Citizen Dashboard (`/api/v1/citizen`)
| Method | Endpoint | Auth | Request | Success Response | Common Errors |
|---|---|---|---|---|---|
| `GET` | `/dashboard` | Session | — | `200 { data: { stats, recentComplaints, notifications, meta: { dataSource, notice } } }` | `401 UNAUTHENTICATED`, `429 RATE_LIMITED` |

### Reports & Evidence (`/api/v1/reports` & `/api/v1/evidence`)
| Method | Endpoint | Auth | Request Body | Success Response | Common Errors |
|---|---|---|---|---|---|
| `POST` | `/reports` | Session + CSRF | JSON or `multipart/form-data` (`title`, `categoryCode`, `description`, `locationText`, `latitude`, `longitude`, `confidentialityMode`, optional `socialMediaUrl`, `additionalNotes`, up to 5 `evidence` files) | `201 { data: { publicReference, status, confidentialityMode, evidenceCount, submittedAt, message, trackingToken } }` | `400 VALIDATION_ERROR`, `400 INVALID_FILE_TYPE`, `401`, `403`, `413 FILE_TOO_LARGE`, `429` |
| `GET` | `/reports/mine` | Session | Query: `page`, `pageSize` (≤50), `status`, `search` | `200 { data: { reports: OwnerReportDTO[], pagination } }` | `400`, `401`, `429` |
| `GET` | `/reports/:publicReference` | Session (owner) | — | `200 { data: { report: OwnerReportDTO } }` | `401`, `404 REPORT_NOT_FOUND` |
| `PATCH` | `/reports/:publicReference/confidentiality` | Session (owner) + CSRF | `{ confidentialityMode: "NORMAL" \| "CONFIDENTIAL" }` | `200 { data: { report, message } }` (writes `audit_logs`) | `400`, `401`, `403`, `404` |
| `GET` | `/reports/:publicReference/privacy` | Session (owner) | — | `200 { data: { publicReference, confidentialityMode, identityRestricted, identityAccessEvents, notice } }` | `401`, `404` |
| `POST` | `/reports/:publicReference/evidence/:evidenceId/access` | Session (owner) + CSRF | — | `200 { data: { evidenceId, originalFilename, mimeType, sizeBytes, accessUrl, expiresAt } }` (5-min HMAC URL) | `401`, `403`, `404` |
| `GET` | `/evidence/access/:evidenceId?expires=&sig=` | Session (owner) | — | `200 <binary stream>` (`X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`) | `401`, `403 INVALID_OR_EXPIRED_LINK`, `404` |

### Tracking (`/api/v1/tracking`)
| Method | Endpoint | Auth | Request Body | Success Response | Common Errors |
|---|---|---|---|---|---|
| `GET` | `/tracking/my/:publicReference` | Session (owner) | — | `200 { data: { tracking: TrackingViewDTO } }` | `401`, `404 TRACKING_NOT_FOUND` |
| `POST` | `/tracking/my/:publicReference/token` | Session (owner) + CSRF | — | `200 { data: { publicReference, trackingToken, expiresAt, notice } }` | `401`, `403`, `404`, `429` |
| `POST` | `/tracking/lookup` | CSRF | `{ publicReference, trackingToken }` | `200 { data: { tracking: TrackingViewDTO } }` (`scope: "PUBLIC_TOKEN"`) | `400`, `403`, `404 TRACKING_NOT_FOUND`, `429` |

### Notifications (`/api/v1/notifications`)
| Method | Endpoint | Auth | Request | Success Response | Common Errors |
|---|---|---|---|---|---|
| `GET` | `/notifications` | Session | Query: `filter=all\|unread`, `limit` | `200 { data: { notifications, unreadCount } }` | `401`, `429` |
| `GET` | `/notifications/unread-count` | Session | — | `200 { data: { unreadCount } }` | `401`, `429` |
| `PATCH` | `/notifications/:id/read` | Session (owner) + CSRF | — | `200 { data: { notification, unreadCount } }` | `401`, `403`, `404` |
| `PATCH` | `/notifications/read-all` | Session + CSRF | — | `200 { data: { updatedCount, unreadCount: 0, message } }` | `401`, `403` |

---

## 4. Integration Contract for Developer B

1. **Official Status Updates (Developer B owns):**
   - Update `reports.status` inside a transaction and append a row to `case_events` using:
     - `ASSIGNED` — visible to citizen as Department Update
     - `DEPARTMENT_RESPONSE` — visible to citizen as Response Message & Department Response
     - `RESOLUTION_SUMMARY` — visible to citizen as Resolution Description
     - `INTERNAL_NOTE` / `STAFF_NOTE` / `MODERATOR_NOTE` — **automatically stripped** from citizen/public APIs
2. **Notification Emission Hook:**
   Call `notificationsService.createNotificationForEvent(...)` for `RECEIVED_FOR_REVIEW`, `ASSIGNED_TO_DEPARTMENT`, `STATUS_CHANGED`, `INFO_REQUESTED`, `COMPLAINT_RESOLVED`, and `COMPLAINT_REOPENED`. Never pass internal notes in `publicDetail`.
3. **Confidentiality & Identity Access Permissions:**
   Standard reviewers must use `toOperationalSafeReportDTO(report)` (`identityVisible: false`). Sensitive identity access must call `assertAuthorizedIdentityAccess(...)` (`PRIVACY_OFFICER` / `IDENTITY_AUTHORIZED_ADMIN` + documented `reason` ≥ 10 chars + `audit_logs` write).
4. **Evidence Access Permissions:**
   Do not mount `PRIVATE_STORAGE_DIR` statically. Developer B should generate short-lived signed access links after verifying reviewer department scope and `moderation_status`.
