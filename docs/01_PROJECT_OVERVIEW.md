# CivicSignal — Project Overview

> **Working title:** CivicSignal (rename after team agreement)  
> **Product category:** Civic issue reporting, public-interest signal collection, and accountable grievance workflow  
> **Document status:** Foundation draft for a hackathon MVP  
> **Primary users:** Residents/citizens, verified department/municipal staff, platform administrators

## 1. Problem statement

Public-interest issues are frequently reported through fragmented channels: social-media posts, informal community groups, direct messages, phone calls, and word of mouth. Reports can be difficult for the responsible authority to discover, verify, route, prioritize, and track. The problem includes both:

1. **Public infrastructure and maintenance issues** — damaged roads, overflowing waste, broken streetlights, blocked drains, unsafe public facilities, water leakage, and similar civic issues.
2. **Public-health and public-space concerns** — activities or conditions that may affect community health, sanitation, safety, or the lawful use of shared spaces.

People may hesitate to report sensitive concerns if their identity, contact details, location, or supporting evidence could be exposed. Publicly reposting a complaint can also expose complainants or affected people to harassment or retaliation.

## 2. Proposed solution

CivicSignal is a privacy-conscious platform where citizens can submit structured civic reports, attach evidence, optionally provide a public social-media reference, and receive a private tracking reference. The platform organizes reports into actionable cases, identifies possible duplicates, helps route cases to the appropriate department or authorized reviewer, and gives authorized staff a dashboard to update progress and record resolution evidence.

The product is intended to **complement existing official grievance channels**, not claim to replace them or to have government authority. Any real-world forwarding, official integration, or service-level commitment requires approval and integration with the relevant authority.

## 3. Product principles

- **Privacy by default:** Do not display a complainant's identity, phone, email, or exact private location on public views.
- **Safety first:** Avoid public accusations, doxxing, vigilantism, or publishing identifiable images of alleged offenders.
- **Evidence, not verdicts:** A report is an allegation or observation, not proof of wrongdoing. The platform must not label a person guilty.
- **Accountability:** Keep a timestamped status history and record who changed a case.
- **Accessibility:** Mobile-first, low-bandwidth-friendly, plain language, and extensible to local languages.
- **Human review:** Automated categorization and prioritization assist staff; they do not make final enforcement decisions.
- **Honest integration:** Clearly distinguish a platform case from an official government complaint/reference number.

## 4. Goals

1. Make it easy to submit a civic issue in a consistent format.
2. Protect complainant identity from other citizens and unauthorized staff.
3. Capture enough location, category, description, and evidence for review.
4. Reduce duplicate work by detecting similar reports.
5. Help authorized reviewers route cases to the right department.
6. Let citizens privately track progress without exposing sensitive details.
7. Give authorized staff an operational view of pending, overdue, and resolved cases.
8. Preserve an audit trail for important actions.

## 5. Non-goals for the MVP

- Replacing CPGRAMS, municipal portals, police systems, or other official channels.
- Claiming that a government department is connected unless a real, authorized integration exists.
- Automatically accusing, identifying, or penalizing individuals.
- Facial recognition, biometric identification, or public offender databases.
- Scraping private social-media accounts, closed groups, or content behind login restrictions.
- Publishing raw complaints, complainant details, or unreviewed evidence to the public.
- Guaranteeing absolute anonymity. Network, device, and operational metadata may exist; explain the actual privacy model.
- Emergency dispatch. The UI must direct emergencies to the appropriate emergency service rather than suggesting this platform is monitored continuously.

## 6. Core user roles

| Role | Capabilities |
|---|---|
| Citizen / Reporter | Submit a report, attach evidence, choose privacy options, track own case, add clarification, provide feedback |
| Department Reviewer | View cases assigned to their authorized department, request clarification, update status, record action taken |
| Platform Moderator | Review abuse, spam, unsafe content, duplicates, and privacy risks; limited access to identity data |
| Platform Administrator | Manage roles, departments, categories, routing rules, and system configuration; sensitive access must be audited |

**Role separation:** A department reviewer should normally see the case details required to act, not the complainant's contact details. Identity access, if needed for follow-up, must be separately permissioned and logged.

## 7. Core user journeys

### Citizen journey
1. Open the platform and choose a category.
2. Enter a concise description, approximate location, and time observed.
3. Add optional photos/documents or a link to a public post.
4. Choose whether to submit with a protected identity or provide contact details privately for follow-up.
5. Review a privacy notice and submit.
6. Receive a random case reference and a secure way to track it.
7. Receive status updates and respond to clarification requests.
8. Review the closure summary and submit feedback.

### Reviewer journey
1. Sign in using an authorized staff account.
2. View cases assigned to the reviewer's department.
3. Check category, location, description, evidence, and duplicate suggestions.
4. Accept, reclassify, request clarification, or reassign with a reason.
5. Update progress and add an action-taken note/evidence.
6. Close the case only with a resolution summary or a documented reason it cannot be resolved.
7. All important actions are recorded in an audit log.

## 8. MVP feature scope

### Must have
- Responsive citizen report form.
- Categories for maintenance, sanitation, public health/environment, public-space safety, and other.
- Approximate location capture with manual entry/map pin; do not require exact home address.
- Evidence upload with file type/size checks and private storage.
- Optional public post URL field (URL only; no automatic scraping in MVP).
- Private case reference and status tracking.
- Role-based reviewer dashboard.
- Case status workflow and action history.
- Basic category/department routing rules.
- Server-side validation, authentication, authorization, rate limiting, and audit events.
- Moderator workflow for spam, unsafe content, and privacy concerns.

### Should have
- Duplicate suggestions based on category, text similarity, and nearby location.
- Email or in-app status notifications.
- Basic operational analytics.
- Local-language-ready text architecture.
- Map view with approximate/blurred locations.

### Could have later
- Authorized integration with municipal/state grievance systems.
- Publicly shareable aggregate statistics with privacy thresholds.
- AI-assisted categorization and summarization with human confirmation.
- OCR or image classification to assist evidence review.
- Multi-language translation with user confirmation.

## 9. Success metrics

- Report completion rate.
- Percentage of reports with sufficient information for review.
- Median time to first review.
- Median time to assignment.
- Percentage of cases with status updates.
- Resolution rate by category and department.
- Reopen/appeal rate.
- Duplicate rate.
- Privacy incidents and unauthorized access events (target: zero).
- Citizen feedback after closure.

Do not optimize only for the number of complaints. A high-quality system values verified, actionable reports and safe handling.

## 10. Important existing-system context

India already has official grievance mechanisms, including CPGRAMS, with grievance registration, routing, tracking, and appeal features. CivicSignal should be presented as a complementary discovery, intake, and workflow layer unless a formal integration is established. Do not claim that a report submitted to CivicSignal is automatically lodged with a government authority.

Reference: [CPGRAMS official overview](https://www.pgportal.gov.in/Home/AboutUs) and [CPGRAMS portal](https://pgportal.gov.in/).

## 11. Assumptions to validate with stakeholders

- Which local bodies/departments are in scope for the pilot?
- Which categories can the selected authority actually handle?
- What information can the department legally and operationally receive?
- What identity/contact details are genuinely necessary?
- What is the correct retention period for reports and evidence?
- Who is authorized to view identity data?
- What are the official escalation and emergency pathways?
- Can the authority accept cases through an API, email, or only a manual export?

## 12. Definition of MVP done

A citizen can submit a report, receive a private reference, and track status. An authorized reviewer can view only permitted cases, update the workflow, and record an action. A moderator can handle unsafe or abusive submissions. Access controls, validation, audit logging, privacy notices, and a tested deployment are in place.
