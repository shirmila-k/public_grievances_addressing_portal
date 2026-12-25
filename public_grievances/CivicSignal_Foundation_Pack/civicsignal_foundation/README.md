# CivicSignal

A privacy-conscious civic reporting and case workflow prototype.

CivicSignal aims to help residents submit public-interest reports, keep sensitive reporter information restricted, and help authorized reviewers triage, route, and track cases. It is a complementary prototype, not an official government service.

## Documentation

Read these documents in order:

1. [Project overview](docs/01_PROJECT_OVERVIEW.md)
2. [Requirements](docs/02_REQUIREMENTS.md)
3. [Technology stack](docs/03_TECH_STACK.md)
4. [System architecture](docs/04_SYSTEM_ARCHITECTURE.md)
5. [Database and API design](docs/05_DATABASE_AND_API_DESIGN.md)
6. [Development roadmap and two-developer split](docs/06_DEVELOPMENT_ROADMAP.md)

## Team ownership

- **Developer 1:** Citizen Experience, Reporting & Privacy.
- **Developer 2:** Case Operations, Department Workflow & Governance.

This is a module-based split. Both developers may work across frontend, API, database, and tests within their owned modules.

## Important boundaries

- A CivicSignal reference is not an official government grievance number.
- Do not claim government endorsement or integration without written authorization.
- Do not use real complainant information in demos.
- Do not publish raw complaints or identifying evidence.
- Do not use the platform for emergency reporting.
- AI suggestions, if added, require human review.

## Getting started

The implementation setup commands and environment values should be added after the team confirms the selected hosting/authentication providers. Never commit real secrets. See `.env.example` for the expected configuration keys.
