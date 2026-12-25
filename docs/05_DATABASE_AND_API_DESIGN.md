# CivicSignal — Database and API Design

> This is the initial logical design. Confirm exact fields, retention, and access policy with the deployment authority before using real personal data.

## 1. Database principles

- PostgreSQL relational model.
- UUID primary keys for internal entities.
- UTC timestamps.
- Foreign keys and indexes for common filters.
- Separate private reporter identity from general case data.
- Store evidence in private object storage; store metadata and object keys in PostgreSQL.
- Never use a sequential database ID as a secret tracking credential.
- Use migrations and transactions.

## 2. Core entities

### `users`
Staff and registered users authenticated through the selected identity provider.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key; maps to auth provider subject |
| display_name | VARCHAR | Staff display name |
| email | VARCHAR | Unique where appropriate |
| is_active | BOOLEAN | Disable access without deleting audit history |
| created_at | TIMESTAMPTZ | UTC |

### `departments`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | VARCHAR | Department name |
| jurisdiction_code | VARCHAR | Locality/area code |
| is_active | BOOLEAN | Routing availability |

### `user_department_roles`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | FK users |
| department_id | UUID | FK departments |
| role | ENUM | REVIEWER, MODERATOR, ADMIN |
| created_at | TIMESTAMPTZ | UTC |

### `reports`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Internal primary key |
| public_reference | VARCHAR | Random, non-sequential reference |
| category_id | UUID | FK categories |
| title | VARCHAR(120) | Short description |
| description | TEXT | Citizen-provided facts |
| observed_at | TIMESTAMPTZ nullable | Approximate observation time |
| location_text | VARCHAR | User-provided area description |
| latitude | DECIMAL nullable | Prefer approximate coordinates |
| longitude | DECIMAL nullable | Prefer approximate coordinates |
| status | ENUM | Controlled case status |
| priority | ENUM | Operational review priority |
| assigned_department_id | UUID nullable | FK departments |
| created_at | TIMESTAMPTZ | UTC |
| updated_at | TIMESTAMPTZ | UTC |

### `reporter_private`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| report_id | UUID | Unique FK reports |
| contact_name | encrypted text nullable | Restrict access |
| contact_email | encrypted text nullable | Restrict access |
| contact_phone | encrypted text nullable | Restrict access |
| privacy_mode | ENUM | PRIVATE_CONTACT, NO_CONTACT |
| consent_to_contact | BOOLEAN | Explicit consent |
| created_at | TIMESTAMPTZ | UTC |

Use application-level encryption or a managed encryption mechanism for sensitive fields. Keep encryption keys outside the database. A production implementation needs key rotation and recovery procedures.

### `categories`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| code | VARCHAR | Unique stable code |
| name | VARCHAR | Display label |
| description | TEXT | Help text |
| is_active | BOOLEAN | Available to intake |

Suggested initial categories:
- `ROAD_INFRASTRUCTURE`
- `WASTE_SANITATION`
- `DRAINAGE_WATER`
- `STREETLIGHT_PUBLIC_FACILITY`
- `PUBLIC_HEALTH_ENVIRONMENT`
- `PUBLIC_SPACE_SAFETY`
- `OTHER`

### `evidence`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| report_id | UUID | FK reports |
| storage_key | TEXT | Private object key |
| original_filename | VARCHAR | Sanitize before display |
| mime_type | VARCHAR | Verified content type |
| size_bytes | BIGINT | Enforce limit |
| sha256 | CHAR(64) | Integrity/deduplication aid |
| moderation_status | ENUM | PENDING, APPROVED, REJECTED |
| uploaded_at | TIMESTAMPTZ | UTC |

### `report_links`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| report_id | UUID | FK reports |
| url | TEXT | Public URL submitted by citizen |
| platform | VARCHAR nullable | Optional user-selected platform |
| review_status | ENUM | PENDING, REVIEWED, INVALID |
| created_at | TIMESTAMPTZ | UTC |

Do not fetch arbitrary submitted URLs from the server in the MVP. This avoids SSRF and unauthorized scraping risks.

### `case_events`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| report_id | UUID | FK reports |
| actor_user_id | UUID nullable | Null for system event |
| event_type | VARCHAR | SUBMITTED, ASSIGNED, STATUS_CHANGED, NOTE_ADDED |
| from_status | ENUM nullable | Previous state |
| to_status | ENUM nullable | New state |
| note | TEXT nullable | Do not place private contact details here |
| created_at | TIMESTAMPTZ | UTC |

### `audit_logs`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| actor_user_id | UUID nullable | Actor |
| action | VARCHAR | E.g. REPORTER_IDENTITY_VIEWED |
| resource_type | VARCHAR | Entity type |
| resource_id | UUID nullable | Entity ID |
| reason | TEXT nullable | Required for sensitive access |
| created_at | TIMESTAMPTZ | UTC |
| metadata | JSONB | Minimal, non-sensitive metadata |

Restrict update/delete privileges on audit records. Avoid logging sensitive payloads.

### `tracking_credentials`
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| report_id | UUID | FK reports |
| token_hash | TEXT | Store hash, never raw token |
| expires_at | TIMESTAMPTZ nullable | Expiry policy |
| revoked_at | TIMESTAMPTZ nullable | Revocation |
| created_at | TIMESTAMPTZ | UTC |

Generate a cryptographically random token, show it once, and store only a secure hash. Alternatively, require a user account and use account-bound authorization.

## 3. Relationships

- One department has many staff-role assignments.
- One report belongs to one category.
- One report may have one private reporter record.
- One report may have many evidence records.
- One report may have many public reference links.
- One report has many case events.
- One report has one or more tracking credentials over time.
- One report may be assigned to one department at a time.

## 4. Indexes

Recommended:
- `reports(status, created_at)`
- `reports(assigned_department_id, status, created_at)`
- `reports(category_id, created_at)`
- `reports(public_reference)` unique
- `case_events(report_id, created_at)`
- `evidence(report_id)`
- `user_department_roles(user_id, department_id)`
- `tracking_credentials(token_hash)` unique

Add geospatial indexes only if PostGIS is adopted.

## 5. API conventions

Base path: `/api/v1`

JSON request/response. Use consistent error shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted fields.",
    "details": [
      { "field": "email", "message": "Enter a valid email address." }
    ]
  }
}
```

Never return stack traces, SQL messages, private contact data, or storage credentials.

## 6. Initial endpoints

### Public/citizen
| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/reports` | Submit report | Public, rate-limited |
| POST | `/reports/track` | Exchange tracking credential for limited case view | Public, rate-limited |
| GET | `/reports/:publicReference/timeline` | View limited timeline after tracking authorization | Tracking session |
| POST | `/reports/:id/clarifications` | Add clarification | Authorized reporter |
| POST | `/reports/:id/feedback` | Closure feedback | Authorized reporter |

### Staff
| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/staff/reports` | Filter assigned/authorized cases | Reviewer |
| GET | `/staff/reports/:id` | Case detail | Reviewer in scope |
| PATCH | `/staff/reports/:id/status` | Valid status transition | Reviewer in scope |
| PATCH | `/staff/reports/:id/assignment` | Assign/reassign case | Authorized reviewer/admin |
| POST | `/staff/reports/:id/notes` | Add internal note | Reviewer in scope |
| POST | `/staff/reports/:id/evidence-access` | Create short-lived evidence link | Reviewer in scope |

### Moderator/admin
| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/moderation/queue` | Review flagged content | Moderator |
| PATCH | `/moderation/evidence/:id` | Approve/restrict evidence | Moderator |
| PATCH | `/moderation/reports/:id` | Moderate report content | Moderator |
| GET | `/admin/departments` | List departments | Admin |
| POST | `/admin/routing-rules` | Create routing rule | Admin |
| GET | `/admin/audit-logs` | View audit events | Admin with permission |
| GET | `/admin/analytics/summary` | Aggregate metrics | Admin |

The exact `:id` strategy must be consistent. Internal UUIDs are not authorization. Every endpoint must enforce ownership/role/department scope server-side.

## 7. Zod schema examples

```ts
import { z } from "zod";

export const createReportSchema = z.object({
  categoryCode: z.enum([
    "ROAD_INFRASTRUCTURE",
    "WASTE_SANITATION",
    "DRAINAGE_WATER",
    "STREETLIGHT_PUBLIC_FACILITY",
    "PUBLIC_HEALTH_ENVIRONMENT",
    "PUBLIC_SPACE_SAFETY",
    "OTHER"
  ]),
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(5000),
  observedAt: z.string().datetime().optional(),
  locationText: z.string().trim().min(3).max(250),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  privacyMode: z.enum(["PRIVATE_CONTACT", "NO_CONTACT"]),
  consentToContact: z.boolean().default(false),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().min(7).max(20).optional(),
  publicReferenceUrl: z.string().url().max(2000).optional()
}).superRefine((value, ctx) => {
  if (value.privacyMode === "PRIVATE_CONTACT" &&
      value.consentToContact &&
      !value.contactEmail &&
      !value.contactPhone) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["contactEmail"],
      message: "Provide an email or phone number for follow-up."
    });
  }
  if ((value.latitude === undefined) !== (value.longitude === undefined)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latitude"],
      message: "Latitude and longitude must be supplied together."
    });
  }
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
```

Validate URL schemes and allowed destinations separately. `z.string().url()` only checks URL syntax; it does not make fetching that URL safe.

Status transition schema:

```ts
export const updateStatusSchema = z.object({
  status: z.enum([
    "TRIAGE",
    "UNDER_REVIEW",
    "ASSIGNED",
    "IN_PROGRESS",
    "NEEDS_INFORMATION",
    "ESCALATED",
    "RESOLVED",
    "REJECTED",
    "REOPENED"
  ]),
  note: z.string().trim().max(2000).optional()
});
```

Zod validates shape; the service layer must validate whether the transition is permitted for the current status and actor.

## 8. API response examples

### Successful report submission
```json
{
  "data": {
    "publicReference": "CS-7K4P9Q2M",
    "status": "SUBMITTED",
    "trackingCredential": "shown-once-random-secret",
    "message": "Your report has been received by CivicSignal."
  }
}
```

In a real implementation, return the tracking credential only once and avoid storing it in logs or analytics. Consider a secure account-bound flow instead.

### Staff case detail
```json
{
  "data": {
    "id": "uuid",
    "publicReference": "CS-7K4P9Q2M",
    "category": "WASTE_SANITATION",
    "title": "Overflowing waste near public park",
    "description": "Waste has accumulated near the park entrance...",
    "location": {
      "label": "Area-level location",
      "latitude": 12.9,
      "longitude": 77.6,
      "precision": "APPROXIMATE"
    },
    "status": "UNDER_REVIEW",
    "priority": "NORMAL",
    "reporter": {
      "identityVisible": false
    },
    "events": []
  }
}
```

All example coordinates and data are fictional.

## 9. Security and privacy requirements for API implementation

- Authenticate every staff endpoint.
- Authorize each report against department membership and role.
- Do not trust a `departmentId` supplied by the browser.
- Do not return reporter contact fields in standard case serializers.
- Create a separate audited identity-access endpoint if operationally necessary.
- Use rate limits for submission, login, and tracking.
- Use generic errors where revealing case existence could leak information.
- Protect against CSRF if cookie-based authentication is used.
- Validate upload size, actual file type/signature, and allowed extensions.
- Use random object keys; do not expose bucket paths.
- Prevent SSRF by not server-fetching arbitrary user URLs.
- Keep an explicit data-retention and deletion process.
