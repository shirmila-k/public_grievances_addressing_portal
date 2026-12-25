# CivicSignal — Phase 4 Issue Reporting & Private Evidence API Contract

> **Status:** Implemented for Developer A (`apps/api/src/modules/reports/`). Ready for review by Developer B.

## 1. Schema Changes (Additive / Backwards-Compatible)

Added to [schema.prisma](file:///c:/Desktop/task/public_grievances/CivicSignal_Foundation_Pack/civicsignal_foundation/apps/api/prisma/schema.prisma):
- `reports` — core issue record (`public_reference`, `reporter_user_id`, `category_code`, `title`, `description`, `additional_notes`, `location_text`, `latitude`, `longitude`, `confidentiality_mode`, `status`, timestamps)
- `reporter_private` — logical separation for reporter confidentiality preference & contact consent
- `evidence` — file metadata only (`storage_key`, `original_filename`, verified `mime_type`, `size_bytes`, `sha256`, `moderation_status`)
- `report_links` — optional user-submitted public `http://`/`https://` URLs (**never fetched server-side**)
- `case_events` — timestamped audit event starting with `SUBMITTED`

### Category Codes
Existing `docs/05` codes remain valid, with 4 granular additions requested for the citizen form:
- `ROAD_INFRASTRUCTURE` (Road damage)
- `WASTE_SANITATION` (Garbage accumulation)
- `WATER_LEAKAGE` (Water leakage — *new*)
- `DRAINAGE_PROBLEM` (Drainage problems — *new*)
- `STREETLIGHT_PUBLIC_FACILITY` (Streetlight problems)
- `PUBLIC_SANITATION` (Public sanitation — *new*)
- `ELECTRICITY_INFRASTRUCTURE` (Electricity-related public infrastructure — *new*)
- `OTHER` (Other)
*(Legacy codes `DRAINAGE_WATER`, `PUBLIC_HEALTH_ENVIRONMENT`, `PUBLIC_SPACE_SAFETY` remain accepted.)*

## 2. Endpoints

### `POST /api/v1/reports`
- **Auth:** Required (`cs_session` HttpOnly cookie) + CSRF (`X-CSRF-Token`) + rate limit (`15 / 15m`)
- **Content types:** `multipart/form-data` (field name `evidence`, up to 5 files) or `application/json` (no files)
- **Validation:**
  - Magic-byte inspection (JPEG, PNG, WebP, GIF up to **5 MB**; MP4, MOV, WebM up to **25 MB**). Extensions and client MIME headers are never trusted alone.
  - Required: `title`, `categoryCode`, `description` (20–5000 chars), `locationText`, `latitude`, `longitude`
  - Optional: `socialMediaUrl` (`http://`/`https://` only, never fetched), `additionalNotes`
  - `confidentialityMode`: `NORMAL` | `CONFIDENTIAL`
- **Response (`201 Created`):**
```json
{
  "data": {
    "publicReference": "CS-7K4P9Q2M",
    "status": "SUBMITTED",
    "confidentialityMode": "CONFIDENTIAL",
    "evidenceCount": 2,
    "submittedAt": "2026-12-25T16:30:00.000Z",
    "message": "Your report has been received by CivicSignal."
  }
}
```

### `GET /api/v1/reports/mine`
- **Auth:** Required (`cs_session`). Strictly scoped to `req.user.id`.

### `POST /api/v1/reports/:publicReference/evidence/:evidenceId/access`
- **Auth:** Required (`cs_session`) + CSRF + ownership check.
- **Returns:** Short-lived (**5-minute**) HMAC-signed URL `/api/v1/evidence/access/:evidenceId?expires=...&sig=...`.

### `GET /api/v1/evidence/access/:evidenceId?expires=...&sig=...`
- **Auth:** Required (`cs_session`), valid non-expired HMAC signature, AND report ownership check.
- Serves private file with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
