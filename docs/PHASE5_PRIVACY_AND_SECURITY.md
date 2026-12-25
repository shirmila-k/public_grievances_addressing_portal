# CivicSignal — Phase 5 Privacy & Security Architecture Note

## 1. Logical Separation of Citizen vs Complaint Data
- **Citizen/Account info (`users`):** `display_name`, `email`, `phone`, `password_hash`, `privacy_accepted_at`
- **Complaint info (`reports`, `evidence`, `report_links`, `case_events`):** `public_reference`, `title`, `description`, `category_code`, `location_text`, `latitude`, `longitude`, `status`, metadata-only evidence rows
- **Confidentiality record (`reporter_private`):** logically separate row tracking `confidentiality_mode` (`NORMAL` | `CONFIDENTIAL`) and contact consent
- **Safe serializers** ([reports.serializers.ts](file:///c:/Desktop/task/public_grievances/CivicSignal_Foundation_Pack/civicsignal_foundation/apps/api/src/modules/reports/reports.serializers.ts)):
  - `toOwnerReportDTO` omits internal UUID `id`, `reporterUserId`, contact fields, and `storageKey`.
  - `toOperationalSafeReportDTO` exposes only approximate location and `reporter: { identityVisible: false }`.

## 2. Sensitive Identity Access & Audit Trail
- Added append-only `audit_logs` table (aligned with `docs/05_DATABASE_AND_API_DESIGN.md`).
- [privacy.service.ts](file:///c:/Desktop/task/public_grievances/CivicSignal_Foundation_Pack/civicsignal_foundation/apps/api/src/modules/privacy/privacy.service.ts) provides `assertAuthorizedIdentityAccess(...)`:
  - Only roles in `IDENTITY_AUTHORIZED_ROLES` (`PRIVACY_OFFICER`, `IDENTITY_AUTHORIZED_ADMIN`) are permitted.
  - Requires a documented `reason` (≥ 10 characters).
  - Records `REPORTER_IDENTITY_VIEWED` or `REPORTER_IDENTITY_ACCESS_DENIED` without logging PII.
- Developer B owns the admin audit-log viewer UI; Developer A only emits privacy/security audit events.

## 3. Owner-Only Privacy Endpoints
- `GET /api/v1/reports/:publicReference` — strictly owner-only (returns generic `404` for non-owners).
- `PATCH /api/v1/reports/:publicReference/confidentiality` — strictly owner-only + CSRF + Zod; logs `CONFIDENTIALITY_UPDATED`.
- `GET /api/v1/reports/:publicReference/privacy` — returns confidentiality status & non-PII event timeline for the owner.

## 4. PII-Redacting Logger
- [logger.ts](file:///c:/Desktop/task/public_grievances/CivicSignal_Foundation_Pack/civicsignal_foundation/apps/api/src/lib/logger.ts) recursively masks sensitive keys (`password`, `token`, `secret`, `cookie`, `email`, `phone`, `csrf`, `sig`, etc.) and email/phone substrings in free text.

## 5. Honest Privacy Model
- CivicSignal **never** promises absolute anonymity.
- No facial recognition or automated individual identification exists.
- Not officially integrated with any government department or emergency service.
