# CivicSignal — Phase 7 Complaint Tracking API Contract

## 1. Shared Status Lifecycle (Coordinate with Developer B)

Standard progression:
`SUBMITTED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED`

Alternative states:
- `NEEDS_INFORMATION` (More Information Required)
- `REJECTED` (Rejected — reason required by Developer B)
- `REOPENED` (Reopened — permitted role + reason required by Developer B)

> Citizens **cannot** change official complaint statuses.

## 2. Database Table Added
`tracking_credentials` (aligned with `docs/05_DATABASE_AND_API_DESIGN.md`):
- `id` (UUID PK), `report_id` (FK `reports`), `token_hash` (unique SHA-256 hex), `expires_at`, `revoked_at`, `created_at`.
- Raw high-entropy tracking tokens (192-bit random) are returned **only once** and never stored or logged.

## 3. Endpoints
- `GET /api/v1/tracking/my/:publicReference` — Authenticated owner-only tracking view.
- `POST /api/v1/tracking/my/:publicReference/token` — Owner-only + CSRF; revokes previous tokens and returns a new one-time tracking token.
- `POST /api/v1/tracking/lookup` — Rate-limited (`20 / 15m`) + CSRF; accepts `{ publicReference, trackingToken }`, returns limited safe DTO (approximate area label only, `reporterIdentityVisible: false`, zero internal notes). Returns generic `404` on any mismatch, invalid, revoked, or expired token.

## 4. Internal Notes Exclusion
The tracking serializer **always strips** `INTERNAL_NOTE`, `STAFF_NOTE`, `MODERATOR_NOTE`, and `IDENTITY_ACCESS` events, as well as `actorUserId`, reporter identity, and exact coordinates.
