# CivicSignal — Developer B Guide (Case Operations, Workflow & Governance)

> **Important disclaimer:** CivicSignal is a complementary prototype. A CivicSignal case reference is **not** an official government complaint number, and no government department integration is claimed.

---

## 1. Module Architecture

All Developer B backend code lives inside `apps/api/src/` using the modular monolith pattern (`*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `in-memory-*.repository.ts`, `*.schema.ts`, `*.types.ts`):

- `middleware/authorize.ts` — Active staff verification, RBAC permissions, global-admin guard, department-scope guard.
- `lib/logger.ts` — PII-safe JSON logger + `sanitizeMetadata()` redacting passwords, tokens, cookies, CSRF values, hashes, emails, and phones.
- `contracts/enums.ts` — Shared Zod enums (`UserRole`, `ReportCategoryCode`, `ReportStatus`, `Priority`, `PrivacyMode`, `ModerationStatus`, `CaseEventType`).
- `modules/departments/` — Departments, canonical categories, and `user_department_roles` assignments.
- `modules/routing/` — Category-to-department routing rules and `suggestDepartment()` fallback-to-triage helper.
- `modules/cases/` — Scoped dashboard summary, server-filtered queue, safe case detail DTO, status workflow state machine (`case-workflow.ts`), assignment/reassignment eligibility checks, internal/public notes, and authorized evidence-access endpoint.
- `modules/moderation/` — Flagged reports & pending evidence queue, moderation decisions with mandatory reasons and reason categories (records are never deleted).
- `modules/audit/` — Append-only audit log recording & filtered admin viewer (no update/delete APIs or repository methods).
- `modules/analytics/` — Aggregate operational metrics, ageing buckets, turnaround medians, resolution trends, and minimum-count privacy suppression (`threshold = 3`).

All Developer B frontend code lives separately under `apps/web/src/`:
- `components/staff/` — `StaffLayout`, `StaffProtectedRoute`, `StaffStatusBadge`, `StaffPriorityBadge`, `StaffUiStates`.
- `contexts/StaffAuthContext.tsx` — Scoped strictly to `/staff/*` routes.
- `pages/staff/` — `StaffLoginPage`, `StaffDashboardPage`, `CaseQueuePage`, `CaseDetailPage`, `ModerationQueuePage`, `DepartmentsPage`, `RoutingRulesPage`, `AuditLogsPage`, `AnalyticsPage`.
- `services/staff.service.ts` & `types/staff.ts`.

All staff UI pages strictly follow the monochrome grayscale palette in `docs/07_UI_UX_DESIGN.md` (`#F5F5F5`, `#FFFFFF`, `#111111`, `#333333`, `#555555`, `#777777`, `#999999`, `#E0E0E0`).

---

## 2. Role & Permission Matrix

| Capability | `REVIEWER` (dept-scoped) | `MODERATOR` | Global `ADMIN` (`departmentId = null`) |
|---|:---:|:---:|:---:|
| Staff sign-in & `GET /staff/me` | Yes | Yes | Yes |
| Department dashboard & case queue (own scope) | Yes | No | Yes (all) |
| Case detail (no reporter contact details) | Yes (own dept) | No | Yes |
| Status transitions (standard lifecycle) | Yes (own dept) | Escalated/Reopen only | Yes |
| Assign within department / add notes | Yes (own dept) | No | Yes |
| Reassign across departments (reason required) | No | No | Yes |
| Moderation queue & report/evidence decisions | No | Yes | Yes |
| Request signed evidence URL (non-rejected) | Yes (own dept) | Yes | Yes |
| View `REJECTED` evidence | No | Yes | Yes |
| Manage departments, categories, routing, roles | No | No | Yes |
| Read-only audit logs (`GET /admin/audit-logs`) | No | No | Yes |
| Aggregate analytics (`GET /admin/analytics/summary`) | No | No | Yes |

- `REVIEWER` requires a non-null `departmentId`.
- Department-scoped `ADMIN` (`departmentId !== null`) cannot access global `/admin/*` endpoints.
- Inactive users (`isActive = false`) and citizen-only users are blocked server-side (`401` / `403`).

---

## 3. Case Status Transition Matrix

Authoritative rules enforced in `apps/api/src/modules/cases/case-workflow.ts`:

| From | Allowed Next | Note Required | Role |
|---|---|---|---|
| `SUBMITTED` | `TRIAGE`, `REJECTED` | `REJECTED` | Reviewer / Admin |
| `TRIAGE` | `UNDER_REVIEW`, `NEEDS_INFORMATION`, `REJECTED` | `NEEDS_INFORMATION`, `REJECTED` | Reviewer / Admin |
| `UNDER_REVIEW` | `ASSIGNED`, `NEEDS_INFORMATION`, `ESCALATED`, `REJECTED` | `NEEDS_INFORMATION`, `ESCALATED`, `REJECTED` | Reviewer / Admin |
| `ASSIGNED` | `IN_PROGRESS`, `NEEDS_INFORMATION`, `ESCALATED` | `NEEDS_INFORMATION`, `ESCALATED` | Reviewer / Admin |
| `IN_PROGRESS` | `RESOLVED`, `ESCALATED`, `NEEDS_INFORMATION` | `RESOLVED`, `ESCALATED`, `NEEDS_INFORMATION` | Reviewer / Admin |
| `NEEDS_INFORMATION` | `UNDER_REVIEW` | Optional | Reviewer / Admin |
| `ESCALATED` | `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED` | `RESOLVED`, `REJECTED` | Moderator / Admin |
| `RESOLVED` | `REOPENED` | `REOPENED` | Moderator / Admin |
| `REJECTED` | *(terminal)* | — | — |
| `REOPENED` | `UNDER_REVIEW`, `ASSIGNED`, `IN_PROGRESS` | Optional | Reviewer / Admin |

All transitions execute inside a PostgreSQL transaction updating `reports`, inserting `case_events`, and inserting `audit_logs`.

---

## 4. API Endpoints (`/api/v1`)

All endpoints require the existing `cs_session` HttpOnly cookie, and mutating requests require `X-CSRF-Token`.

### Staff & Cases
- `GET /staff/me`
- `GET /staff/dashboard/summary`
- `GET /staff/departments`
- `GET /staff/categories`
- `GET /staff/reports` (query: `page`, `limit`, `search`, `status`, `categoryCode`, `departmentId`, `priority`, `assignedToMe`, `from`, `to`)
- `GET /staff/reports/eligible-reviewers?departmentId=<uuid>`
- `GET /staff/reports/:id`
- `PATCH /staff/reports/:id/status`
- `PATCH /staff/reports/:id/assignment`
- `POST /staff/reports/:id/notes`
- `POST /staff/reports/:id/evidence-access`

### Moderation
- `GET /moderation/queue`
- `PATCH /moderation/reports/:id`
- `PATCH /moderation/evidence/:id`

### Administration, Audit & Analytics (Global `ADMIN` only)
- `GET / POST / PATCH /admin/departments` (`/:id`)
- `GET / POST / PATCH /admin/categories` (`/:id`)
- `GET / POST / DELETE /admin/staff-roles` (`/:id`)
- `GET / POST / PATCH /admin/routing-rules` (`/:id`)
- `GET /admin/routing-rules/suggest?categoryId=<uuid>&jurisdictionCode=<code>`
- `GET /admin/audit-logs` (query: `page`, `limit`, `action`, `resourceType`, `resourceId`, `actorUserId`, `from`, `to`)
- `GET /admin/analytics/summary` (query: `from`, `to`)

---

## 5. Database Schema & Migrations

- Baseline migration: `apps/api/prisma/migrations/20261225165800_phase1_staff_rbac_workflow/migration.sql`
- Tables added alongside existing `users`, `auth_sessions`, `password_reset_tokens`:
  - `departments`, `user_department_roles`, `categories`, `routing_rules`, `reports`, `evidence`, `case_events`, `audit_logs`.
- Indexes configured on common filters (`status, created_at`, `assigned_department_id, status, created_at`, `category_id, created_at`, `assigned_reviewer_id, status`, `is_flagged, moderation_status`, `case_events(report_id, created_at)`, `audit_logs(created_at / resource_type+resource_id / actor_user_id+created_at)`).
- Production hardening: revoke `UPDATE` and `DELETE` on `audit_logs` from the application DB role.

---

## 6. Environment Setup & Test Commands

```powershell
# 1. Configure environment (copy example and supply real local/managed PostgreSQL URLs)
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env

# 2. Install dependencies & generate Prisma Client
npm --prefix apps/api ci
npm --prefix apps/web ci
npm --prefix apps/api run prisma:generate

# 3. Apply migrations & seed synthetic demo accounts/records
npm --prefix apps/api exec -- prisma migrate deploy
npm --prefix apps/api run prisma:seed

# 4. Run dev servers
npm run dev:api
npm run dev:web

# 5. Run verification & tests
npm --prefix apps/api run typecheck
npm --prefix apps/api run build
npm --prefix apps/api run test
npm --prefix apps/web run typecheck
npm --prefix apps/web run lint
npm --prefix apps/web run build
```

Synthetic seeded accounts (default password `DemoStaff!2026`, override with `SEED_STAFF_PASSWORD`):
- `admin.demo@civicsignal.local` (Global `ADMIN`)
- `moderator.demo@civicsignal.local` (Global `MODERATOR`)
- `reviewer.roads@civicsignal.local` (`REVIEWER`, Public Works & Roads)
- `reviewer.sanitation@civicsignal.local` (`REVIEWER`, Sanitation & Waste Management)

---

## 7. Known Limitations & Remaining Integration with Developer A

1. **Live PostgreSQL not verified in this environment:** No local Postgres server or `apps/api/.env` was present; run `prisma migrate deploy` + `prisma:seed` once a database is connected.
2. **Citizen intake & private tables:** Developer A should attach `reporter_private` and `tracking_credentials` to `reports.id`, call `routingService.suggestDepartment(...)` on report creation, and filter citizen tracking timelines to `case_events.isPublic = true` (omitting `actorUserId` and `actorDisplayName`).
3. **Private object storage adapter:** `POST /staff/reports/:id/evidence-access` is complete and audited, returning `503 STORAGE_NOT_CONFIGURED` until Developer A plugs in `EvidenceAccessAdapter`.
4. **Separate identity-access & `STAFF_LOGIN` audit hook:** Deferred until stakeholder policy and Developer A's `reporter_private` model are finalized.
5. **TanStack Query:** Not installed in `apps/web/package.json`; staff pages use clean `useCallback`/`useEffect` fetching with loading, empty, error, retry, and permission-denied states.
