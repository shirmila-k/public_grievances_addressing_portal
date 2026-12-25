# CivicSignal — Product and Software Requirements

## 1. Scope

This document defines MVP behaviour and quality requirements. Requirements are tagged:

- **P0:** Required for a safe working MVP.
- **P1:** Valuable if time permits.
- **P2:** Later enhancement.

## 2. Functional requirements

### Citizen reporting
- **FR-001 (P0):** A citizen can submit a report without creating a public profile.
- **FR-002 (P0):** The form captures category, title, description, observed time (optional), and approximate location.
- **FR-003 (P0):** A citizen can submit without revealing their identity publicly.
- **FR-004 (P0):** Contact details, if supplied, are stored separately from general case content and are not shown to ordinary reviewers by default.
- **FR-005 (P0):** A citizen can attach permitted evidence files; file validation occurs on the server.
- **FR-006 (P0):** A citizen can include a URL to a publicly accessible social-media post as a reference. The MVP does not scrape content or bypass platform access controls.
- **FR-007 (P0):** Successful submission returns a high-entropy case reference or secure tracking credential. Do not use sequential IDs as secret credentials.
- **FR-008 (P0):** The citizen can view the case status using the secure tracking mechanism.
- **FR-009 (P1):** The citizen can add a clarification without changing the original submission.
- **FR-010 (P1):** The citizen can provide closure feedback.

### Review and case handling
- **FR-020 (P0):** Authorized reviewers can sign in.
- **FR-021 (P0):** Reviewers can see only cases assigned to their department/authorized scope.
- **FR-022 (P0):** Reviewers can accept, request clarification, reclassify, assign, or close a case according to permissions.
- **FR-023 (P0):** Each status change requires a timestamp, actor, and permitted note.
- **FR-024 (P0):** Closure requires a resolution summary or a reason for non-resolution.
- **FR-025 (P0):** Reviewers cannot access reporter identity/contact data unless a separate permission is granted.
- **FR-026 (P1):** Reviewers can see duplicate suggestions and link related cases.
- **FR-027 (P1):** Reviewers can add action evidence, such as a work order reference or completion photo.

### Moderation and administration
- **FR-030 (P0):** Moderators can flag spam, threats, personal data exposure, malicious uploads, and abusive content.
- **FR-031 (P0):** Moderation actions are logged.
- **FR-032 (P0):** Administrators can manage categories, departments, and routing rules.
- **FR-033 (P0):** Role and permission changes are audited.
- **FR-034 (P1):** Administrators can view aggregate operational metrics without exposing reporter identities.

### Notifications and analytics
- **FR-040 (P1):** Citizens receive status notifications through a configured channel when contact details are supplied and consented to.
- **FR-041 (P1):** Authorized staff can filter cases by status, category, department, and date.
- **FR-042 (P1):** Dashboard metrics show volume, ageing, assignment, and closure trends.
- **FR-043 (P2):** AI can suggest a category, summary, or possible duplicate, with human confirmation.

## 3. Non-functional requirements

### Security and privacy
- **NFR-001:** All production traffic uses HTTPS.
- **NFR-002:** Passwords are hashed using Argon2id or bcrypt with an appropriate cost factor; never store plaintext passwords.
- **NFR-003:** Every protected API endpoint performs server-side authentication and authorization.
- **NFR-004:** Sensitive identity data is encrypted at rest where supported and separated logically from case content.
- **NFR-005:** Secrets are stored in environment variables/secret management, never committed to Git.
- **NFR-006:** Uploads are private by default, scanned where possible, and served only through short-lived authorized links.
- **NFR-007:** Logs must not contain passwords, tokens, full contact details, or raw sensitive complaint content.
- **NFR-008:** Rate limits and abuse controls protect public submission, login, and tracking endpoints.
- **NFR-009:** All identity-data access and privileged actions are auditable.
- **NFR-010:** The platform provides a clear privacy notice, retention policy, and contact/escalation mechanism.

### Reliability and performance
- **NFR-020:** Common pages should load quickly on a typical mobile connection.
- **NFR-021:** API errors use consistent, documented response formats.
- **NFR-022:** Database migrations are version-controlled.
- **NFR-023:** The application handles unavailable external services gracefully.
- **NFR-024:** Submission should not be lost if a notification provider is unavailable.
- **NFR-025:** The system should be usable on modern mobile and desktop browsers.

### Accessibility and usability
- **NFR-030:** Forms have labels, keyboard support, visible focus, and understandable validation errors.
- **NFR-031:** Do not rely on colour alone to communicate case status.
- **NFR-032:** Use plain language and responsive layouts.
- **NFR-033:** Provide text alternatives for meaningful images and icons.

## 4. User stories and acceptance criteria

### US-01 — Submit a protected report
As a citizen, I want to report a public issue without exposing my identity to other users.

Acceptance:
- Required fields are validated on client and server.
- The reporter chooses a privacy/contact option and sees what it means.
- The public case view contains no reporter identity or contact details.
- A secure tracking credential is returned once and is not guessable.

### US-02 — Track a report
As a reporter, I want to know whether my case is received, under review, assigned, or resolved.

Acceptance:
- Tracking requires a secure token/reference, not just a sequential case number.
- The response reveals only the minimum case information.
- Repeated invalid attempts are rate-limited.

### US-03 — Review an assigned case
As a department reviewer, I want to process cases belonging to my department.

Acceptance:
- API authorization is checked on the server.
- A reviewer cannot retrieve another department's cases by changing an ID.
- Every status change is recorded with actor and timestamp.

### US-04 — Protect sensitive identity
As a citizen, I want my identity/contact information restricted.

Acceptance:
- Identity is stored separately from case details.
- Default reviewer role cannot access identity.
- A special permission is required for identity access.
- Identity access is logged and has a recorded reason.

### US-05 — Moderate unsafe content
As a moderator, I want to restrict content that exposes personal data or makes unsupported accusations.

Acceptance:
- Moderator can flag/hide an unsafe attachment or description.
- Moderation reason and actor are recorded.
- The reporter can be asked to provide a redacted replacement where appropriate.

## 5. Case status model

Allowed lifecycle:

`SUBMITTED → TRIAGE → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED`

Alternative transitions:
- `SUBMITTED → REJECTED` (spam, out of scope, or insufficient information; reason required)
- `TRIAGE → NEEDS_INFORMATION → UNDER_REVIEW`
- `ASSIGNED → NEEDS_INFORMATION`
- `RESOLVED → REOPENED` (permitted role and reason required)
- `IN_PROGRESS → ESCALATED`

Do not allow arbitrary status strings. Enforce valid transitions in the backend service.

## 6. Severity and priority

Priority is an operational triage aid, not a judgement about a person.

Suggested levels:
- `LOW`: non-urgent maintenance issue.
- `NORMAL`: routine public-service issue.
- `HIGH`: issue with plausible ongoing public-health/safety impact.
- `URGENT_REVIEW`: credible immediate risk requiring prompt human review.

Never imply emergency response is guaranteed. Show the appropriate emergency contact instructions for the deployment jurisdiction.

## 7. Privacy levels

Suggested reporter options:
- `PRIVATE_CONTACT`: identity/contact is collected for follow-up but restricted.
- `NO_CONTACT`: no direct contact details are requested; follow-up occurs only through the secure tracking channel if supported.

Avoid promising “anonymous” unless the system's technical and operational design genuinely supports it. Explain any account, device, network, or metadata that may still be processed.

## 8. Abuse and safety rules

- Do not allow public accusations naming private individuals.
- Do not publish faces, vehicle registration numbers, phone numbers, home addresses, or other identifying details in public dashboards.
- Provide a redaction/moderation path for evidence containing bystanders.
- Do not encourage confrontation or surveillance.
- Do not automatically identify alleged offenders.
- Distinguish observed facts from assumptions in the report form.
- Provide an emergency notice: this platform is not an emergency service.
- Reject executable files and risky formats; validate file signatures, not only extensions.
- Use moderation for threats, harassment, discriminatory abuse, and irrelevant content.

## 9. MVP acceptance checklist

- [ ] Citizen can submit a report.
- [ ] Server validates all inputs.
- [ ] Evidence upload is private and restricted.
- [ ] Tracking credential is unguessable and protected.
- [ ] Reporter identity is not visible in normal reviewer views.
- [ ] Reviewer permissions are enforced server-side.
- [ ] Status history and audit events are recorded.
- [ ] Moderator can flag unsafe content.
- [ ] Duplicate suggestion does not automatically merge or reject cases.
- [ ] Error/loading/empty states exist.
- [ ] Core flows have automated tests.
- [ ] Deployment and privacy limitations are documented.
