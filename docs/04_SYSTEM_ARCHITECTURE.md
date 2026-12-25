# CivicSignal — System Architecture

## 1. Architecture style

Use a modular monolith for the MVP: one web client, one API service, one relational database, and private object storage. Organize the backend by domain modules rather than splitting into microservices.

```text
Citizen / Reviewer / Moderator
             |
             v
     React + TypeScript Web
             |
        HTTPS / JSON
             |
             v
      Express REST API
             |
   ┌─────────┼──────────┐
   |         |          |
   v         v          v
Auth &    Domain      Security /
Access   Modules      Validation
   |         |
   |    ┌────┼──────────────────┐
   |    |    |        |         |
   |    v    v        v         v
   |  Reports Cases  Routing  Moderation
   |    |    |        |         |
   └────┴────┴────────┴─────────┘
             |
       Prisma ORM
             |
             v
        PostgreSQL
             |
      ┌──────┴────────┐
      v               v
Private Object     Audit Events
Storage            (database)
      |
      v
Short-lived authorized evidence access

Optional external services:
- Email/SMS notification provider
- AI classification/summarization provider
- Map tile provider
- Authorized government integration (future only)
```

## 2. Core domain modules

1. **Identity and Access:** authentication, roles, department membership, permissions.
2. **Report Intake:** citizen form, report creation, evidence metadata, tracking credential.
3. **Case Management:** review queue, status transitions, assignment, action history.
4. **Department Routing:** category-to-department rules, manual reassignment, routing reasons.
5. **Privacy and Evidence:** identity separation, private files, redaction, controlled access.
6. **Moderation:** spam, threats, unsafe personal information, malicious uploads.
7. **Notifications:** status notifications; asynchronous and non-blocking.
8. **Analytics:** aggregate operational metrics with privacy safeguards.
9. **Audit:** immutable-style append-only records for privileged and workflow actions.

## 3. Trust boundaries

- Browser input is untrusted.
- Uploaded files are untrusted.
- Public social-media URLs are untrusted references; do not fetch them automatically in MVP.
- AI output is untrusted and must be reviewed by a human.
- Department users are authenticated but not automatically trusted with all departments' data.
- Admin privileges are sensitive and must be narrowly granted and audited.

## 4. Data separation

Separate the reporter's identity/contact information from the operational case record.

Suggested logical separation:
- `reports`: issue description, category, approximate location, status.
- `reporter_private`: encrypted or tightly restricted contact details, consent, privacy preference.
- `evidence`: storage key, content type, size, hash, moderation state.
- `case_events`: status/action history.
- `audit_logs`: privileged access and security-relevant actions.

Normal department reviewers should see only the operational data required to act. Access to reporter identity must use a separate permission and reason.

## 5. Report submission flow

1. Browser validates the form for immediate feedback.
2. API applies rate limiting.
3. API validates request body with Zod.
4. API checks allowed category, file metadata, and URL policy.
5. API creates a report with `SUBMITTED` status.
6. API stores private identity data separately if provided.
7. Evidence is uploaded to a private bucket; server verifies metadata and storage ownership.
8. API creates audit and case-event records.
9. Routing service suggests a department based on configured rules.
10. API returns a public case reference plus a high-entropy tracking secret or secure account-bound access method.
11. Notification is queued if consent and contact details exist.

Use a database transaction for related database writes. Object storage operations are not part of a PostgreSQL transaction; design cleanup/retry behaviour for partial failures.

## 6. Review and routing flow

1. Reviewer signs in.
2. API validates session/token and loads role/department scope.
3. API returns only cases in the reviewer's permitted scope.
4. Reviewer opens a case; evidence links are generated only after authorization.
5. Reviewer accepts, requests information, reassigns, or updates status.
6. Service checks the transition and reviewer permission.
7. Database transaction updates the case and writes a case event/audit event.
8. Notification is queued after the transaction succeeds.

## 7. Suggested backend module layout

```text
apps/api/src/
├── app.ts
├── server.ts
├── config/
├── middleware/
│   ├── authenticate.ts
│   ├── authorize.ts
│   ├── error-handler.ts
│   ├── rate-limit.ts
│   └── validate.ts
├── modules/
│   ├── auth/
│   ├── reports/
│   ├── cases/
│   ├── routing/
│   ├── evidence/
│   ├── moderation/
│   ├── departments/
│   ├── notifications/
│   ├── analytics/
│   └── audit/
├── lib/
│   ├── prisma.ts
│   ├── logger.ts
│   └── storage.ts
└── tests/
```

Each module may contain `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.schema.ts`, and `*.test.ts`. Keep the service layer responsible for business rules.

## 8. Frontend page map

### Citizen
- Landing / How it works
- Submit a report
- Submission confirmation
- Secure track report
- Case timeline
- Privacy and safety information

### Staff
- Staff sign-in
- Department dashboard
- Case queue and filters
- Case detail and evidence viewer
- Assignment and status update panel

### Moderator / Admin
- Moderation queue
- Department/category management
- Routing rule management
- Audit and aggregate analytics

Do not create a public feed of raw complaints for the MVP. If public transparency is added later, publish only reviewed, redacted, aggregated data.

## 9. Deployment topology

- Web client: static hosting.
- API: managed Node.js service.
- PostgreSQL: managed database with backups.
- Evidence: private object storage.
- Secrets: deployment secret manager/environment configuration.
- Monitoring: application logs and error reporting with PII redaction.

Use separate development and production environments. Never use real citizen data in a demo; seed synthetic examples.

## 10. Failure handling

| Failure | Expected behaviour |
|---|---|
| Database unavailable | Return safe 503 response; do not claim report was submitted |
| Notification provider unavailable | Preserve case; retry notification separately |
| Evidence upload fails | Do not mark evidence as attached; let user retry |
| AI provider unavailable | Continue with manual category selection/review |
| Map service unavailable | Allow manual location text or pin coordinates |
| Duplicate detector uncertain | Show suggestion to reviewer; never auto-reject |
| Unauthorized access | Return 401/403 without revealing whether a private case exists |

## 11. Future integration boundary

An official integration must be a separate, explicitly authorized adapter. It should define:
- Authority and legal basis.
- Approved API and credentials.
- Permitted fields and data minimization.
- Consent/notice requirements.
- Acknowledgement and official reference handling.
- Retry, reconciliation, and failure reporting.
- Audit and retention rules.

Until then, label records as **CivicSignal case references**, not official government complaint numbers.
