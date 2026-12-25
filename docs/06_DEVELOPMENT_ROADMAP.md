# CivicSignal — Development Roadmap and Two-Developer Work Split

## 1. Team model

Two developers own **product modules**, not a frontend/backend split. Both may work across UI, API, database, and tests within their assigned domain. This gives each person end-to-end responsibility while keeping boundaries clear.

### Developer 1 — Citizen Experience, Reporting & Privacy

**Ownership:** Citizen-facing reporting lifecycle and privacy controls.

Modules:
1. Citizen report form and category selection.
2. Location capture with approximate-location option.
3. Evidence upload and public-reference URL entry.
4. Reporter privacy/contact preference.
5. Submission confirmation and secure tracking.
6. Citizen case timeline and clarification.
7. Frontend and backend validation for citizen flows.
8. Evidence metadata and private-storage integration.
9. Tests for submission, tracking, and privacy leakage.

Deliverables:
- Citizen pages and reusable form components.
- Report-intake API routes/controllers/services.
- Zod schemas for citizen input.
- Evidence upload integration.
- Tracking authorization flow.
- Tests and module documentation.

### Developer 2 — Case Operations, Department Workflow & Governance

**Ownership:** Staff-side processing, routing, moderation, and operational oversight.

Modules:
1. Staff authentication integration and role/department permissions.
2. Department dashboard and case queue.
3. Case detail and action timeline for staff.
4. Status transition and assignment workflow.
5. Category-to-department routing rules.
6. Moderation queue and unsafe-content handling.
7. Audit trail and aggregate analytics.
8. Tests for authorization, case transitions, and audit events.

Deliverables:
- Staff/admin pages and dashboard.
- Staff/case/routing/moderation API modules.
- Database models and migrations for staff workflow.
- Role and permission enforcement.
- Audit events and operational metrics.
- Tests and module documentation.

### Shared responsibilities

Both developers jointly own:
- Architecture and API contract review.
- Shared database schema and migrations.
- Authentication provider choice.
- Shared Zod contracts and TypeScript types.
- Code review and integration.
- Security/privacy review.
- Deployment, demo data, README, and pitch.
- No developer merges breaking schema/API changes without notifying the other.

## 2. Ownership matrix

| Area | Developer 1 | Developer 2 |
|---|---|---|
| Citizen report UX | Owner | Review |
| Report intake API | Owner | Review |
| Evidence upload/privacy | Owner | Review security |
| Citizen tracking | Owner | Review authorization |
| Staff dashboard | Review | Owner |
| Case status workflow | Shared contract | Owner |
| Department routing | Consult | Owner |
| Moderation | Evidence/content support | Owner |
| Audit logs | Integrate events | Owner |
| Database | Shared; agree migrations | Shared; agree migrations |
| Authentication | Integrate citizen flow | Own staff role integration |
| Deployment/testing | Shared | Shared |

## 3. Integration contracts to agree before parallel work

### Report creation
`POST /api/v1/reports`

Developer 1 owns the request/response contract. Developer 2 reviews required fields for staff triage and routing.

### Case status
Developer 2 owns the allowed transition rules. Developer 1 consumes the public-safe timeline representation.

### Evidence
Developer 1 owns upload and metadata flow. Developer 2 owns reviewer authorization and moderation state.

### Shared enums
Agree once and place in shared contracts:
- `ReportCategory`
- `ReportStatus`
- `Priority`
- `PrivacyMode`
- `UserRole`
- `ModerationStatus`

## 4. Suggested hackathon implementation phases

### Phase 0 — Align and design
- Confirm MVP scope and exclusions.
- Agree on category list and status workflow.
- Confirm roles and privacy boundaries.
- Agree API contracts and database entities.
- Create repository, branches, linting, TypeScript config, and environment examples.

Exit criteria: both developers can explain the architecture and their module boundaries.

### Phase 1 — Skeleton and database
- Create React/Vite app and Express API.
- Configure PostgreSQL and Prisma.
- Add health endpoint.
- Add shared Zod contracts.
- Create first migrations and synthetic seed data.
- Configure CORS, Helmet, request limits, and error handling.

Exit criteria: web app calls the running API and the API connects to the database.

### Phase 2 — Vertical slice: submit and review
Developer 1:
- Build report form.
- Validate fields.
- Submit to API.
- Store report and return reference.

Developer 2:
- Build staff login/role guard.
- Build queue endpoint and basic dashboard.
- Display newly submitted cases.

Exit criteria: one report can be submitted and viewed by an authorized reviewer end-to-end.

### Phase 3 — Privacy and workflow
Developer 1:
- Add private contact separation.
- Add secure tracking flow.
- Add evidence upload and access-safe display.

Developer 2:
- Add assignment and status transitions.
- Add audit trail.
- Add moderation action.

Exit criteria: reporter data is not exposed to ordinary reviewers; status changes are auditable.

### Phase 4 — Quality and usability
- Add loading, empty, error, and success states.
- Add mobile responsiveness and accessibility.
- Add duplicate suggestions only if time permits.
- Test role isolation and common abuse cases.
- Use synthetic data for demo.

Exit criteria: core paths pass manual and automated tests.

### Phase 5 — Deploy and pitch
- Deploy web, API, database, and private storage.
- Configure secrets in hosting provider.
- Run smoke tests on deployed URLs.
- Prepare demo accounts and synthetic reports.
- Prepare architecture diagram, privacy explanation, limitations, and roadmap.

Exit criteria: judges can use the deployed demo without developer intervention.

## 5. Git workflow

Branch names:
- `main` — stable demo-ready branch.
- `dev` — integrated development branch.
- `feat/citizen-reporting`
- `feat/private-tracking`
- `feat/evidence-upload`
- `feat/staff-dashboard`
- `feat/case-workflow`
- `feat/moderation-audit`

Rules:
1. Never commit directly to `main`.
2. Keep pull requests small and focused.
3. Require the other developer to review shared-contract or database changes.
4. Pull `dev` before starting work.
5. Do not commit `.env`, credentials, real citizen data, or private evidence.
6. Resolve schema changes together; avoid simultaneous uncoordinated Prisma migrations.
7. Commit meaningful units of work.

Example:
```bash
git checkout dev
git pull origin dev
git checkout -b feat/citizen-reporting

git add .
git commit -m "feat(reports): add citizen report submission"
git push -u origin feat/citizen-reporting
```

## 6. Testing strategy

### Developer 1 tests
- Valid report submission succeeds.
- Missing/invalid category is rejected.
- Oversized or unsupported evidence is rejected.
- Contact details do not appear in citizen timeline or normal staff response.
- Tracking secret is not guessable and invalid attempts are rate-limited.
- A user cannot access another report's tracking view.

### Developer 2 tests
- Unauthenticated staff cannot access staff routes.
- Reviewer cannot access another department's cases.
- Invalid status transitions are rejected.
- Reassignment requires permission and a reason.
- Moderation actions create audit records.
- Audit data does not contain secrets or unnecessary PII.

### Shared end-to-end test
1. Submit a synthetic report as a citizen.
2. Receive reference/tracking credential.
3. Sign in as reviewer.
4. Review and assign the report.
5. Update status to `IN_PROGRESS`.
6. Confirm citizen sees only the public-safe status/timeline.
7. Resolve with a summary.
8. Confirm audit history exists.

## 7. Demo data

Use fictional records only. Example:
- Overflowing waste near a public park.
- Damaged streetlight on a fictional road.
- Blocked public drain after rainfall.
- Broken public water tap.

Do not use real names, phone numbers, faces, vehicle registration numbers, or real allegations in the demo.

## 8. Definition of release-ready

- [ ] Both developers' modules integrated.
- [ ] Core citizen-to-reviewer flow works.
- [ ] No public exposure of reporter identity.
- [ ] Staff access is role- and department-scoped.
- [ ] Evidence is private and access-controlled.
- [ ] Input validation runs on the server.
- [ ] Rate limiting and secure headers enabled.
- [ ] Status changes and privileged actions are audited.
- [ ] Tests pass.
- [ ] Environment secrets are configured outside Git.
- [ ] Privacy notice and limitations are visible.
- [ ] Demo uses synthetic data.
- [ ] Deployed application passes smoke tests.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| False or malicious reports | Moderation, evidence review, no automatic public accusations |
| Reporter retaliation | Separate identity storage, least-privilege access, no public identity |
| Sensitive bystander data in photos | Warning, redaction workflow, restricted evidence access |
| Wrong department assignment | Configurable rules and manual reassignment |
| Duplicate complaints | Suggest related reports; human decides whether to link |
| No official government integration | Clearly label as platform-only tracking and provide official channel guidance |
| AI misclassification | Human confirmation; fallback to manual review |
| Upload abuse | File limits, signature checks, private storage, scanning |
| Scope creep | P0-first implementation; defer optional AI and integrations |

## 10. Product demo narrative

1. Show a citizen reporting a public maintenance or sanitation issue.
2. Explain the privacy choice and how identity is separated.
3. Submit and show the private tracking reference.
4. Switch to an authorized department reviewer.
5. Show the case queue, category, approximate location, and evidence.
6. Assign the case and update its status.
7. Return to the citizen view and show the safe progress timeline.
8. Show audit history and aggregate dashboard.
9. Explain what the prototype does today and what would require official authorization/integration.
