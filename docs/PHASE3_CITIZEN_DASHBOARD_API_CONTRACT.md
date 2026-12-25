# CivicSignal — Phase 3 Citizen Dashboard API Contract

> **Status:** Draft contract for Phase 3 (`Developer A`). Complaint submission and persistence (`reports` / `notifications` tables) will be implemented in upcoming phases and coordinated with Developer B.

## 1. Purpose

Defines the citizen-only API endpoints powering the Citizen Dashboard without exposing another citizen's complaints, private contact info, internal database IDs, or Developer B department workflows.

## 2. Authentication & Security

- All endpoints require a valid `HttpOnly` citizen session cookie (`cs_session`).
- All mutating endpoints (`PATCH`, `POST`, `DELETE`) require a valid double-submit CSRF token (`X-CSRF-Token` matching `cs_csrf`).
- The backend **must** derive the citizen identity strictly from `req.user` (verified session), **never** from `userId` or `email` query/body parameters.

---

## 3. Endpoints

### `GET /api/v1/auth/me` (Implemented in Phase 2)
Returns the authenticated citizen profile (never `passwordHash`).

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "displayName": "Asha Verma",
      "email": "asha.demo@example.com",
      "phone": "+91 98765 43210",
      "privacyAcceptedAt": "2026-12-25T10:00:00.000Z",
      "createdAt": "2026-12-25T10:00:00.000Z"
    }
  }
}
```

### `PATCH /api/v1/auth/me` (Implemented in Phase 3)
Allows a citizen to update their own `fullName` and `mobileNumber`. Email remains read-only.

**Request body:**
```json
{
  "fullName": "Asha Verma",
  "mobileNumber": "+91 98765 43211"
}
```

**Response (`200 OK`):** Same safe `user` DTO shape as `GET /api/v1/auth/me` plus `message`.

### `GET /api/v1/citizen/dashboard`
Returns complaint statistics, recent complaints, and recent complaint notifications strictly for the logged-in citizen.

**Status grouping rules (for stats cards):**
| Dashboard Card | Mapped `ReportStatus` values |
|---|---|
| `total` | All complaints owned by the citizen |
| `underReview` | `SUBMITTED`, `TRIAGE`, `UNDER_REVIEW`, `NEEDS_INFORMATION` |
| `inProgress` | `ASSIGNED`, `IN_PROGRESS`, `ESCALATED`, `REOPENED` |
| `resolved` | `RESOLVED` |

**Response (`200 OK`):**
```json
{
  "data": {
    "stats": {
      "total": 4,
      "underReview": 1,
      "inProgress": 2,
      "resolved": 1
    },
    "recentComplaints": [
      {
        "publicReference": "CS-7K4P9Q2M",
        "title": "Overflowing waste near public park gate",
        "category": "WASTE_SANITATION",
        "status": "IN_PROGRESS",
        "locationLabel": "North Park Avenue (Area level)",
        "description": "Waste bin has been overflowing for two days near the main footpath.",
        "submittedAt": "2026-12-20T08:30:00.000Z",
        "updatedAt": "2026-12-22T14:15:00.000Z",
        "latestNote": "Issue acknowledged and scheduled for clearance."
      }
    ],
    "notifications": [
      {
        "id": "notif-demo-1",
        "complaintReference": "CS-7K4P9Q2M",
        "title": "Status updated to In Progress",
        "message": "Your report regarding waste near North Park Avenue is now being addressed.",
        "createdAt": "2026-12-22T14:15:00.000Z",
        "isRead": false
      }
    ],
    "meta": {
      "dataSource": "SYNTHETIC_DEMO",
      "notice": "Temporary synthetic demo data is active until the complaints database module is connected."
    }
  }
}
```

> **Note:** Until PostgreSQL `reports` and `notifications` tables are created in Phase 4+, `apps/api` serves clearly labeled `SYNTHETIC_DEMO` records **only** when `ENABLE_DEMO_DASHBOARD_DATA=true` (otherwise returns empty arrays and zero counts with `dataSource: "AWAITING_COMPLAINTS_MODULE"`).

## 4. Developer B Integration Dependencies
- Developer B owns official status transitions (`docs/02_REQUIREMENTS.md` section 5).
- `latestNote` in `recentComplaints` must come only from citizen-visible status notes — **never** internal staff notes or private contact info.
- `locationLabel` must remain approximate / area-level when rendered in general summaries.
