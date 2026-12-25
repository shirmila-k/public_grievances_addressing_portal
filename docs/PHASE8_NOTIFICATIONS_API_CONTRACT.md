# CivicSignal — Phase 8 Citizen Notifications API Contract

## 1. Notification Events
1. `COMPLAINT_SUBMITTED` — emitted automatically by Developer A on `POST /api/v1/reports`
2. `RECEIVED_FOR_REVIEW` — emitted by Developer B when entering triage/review
3. `ASSIGNED_TO_DEPARTMENT` — emitted by Developer B on department assignment
4. `STATUS_CHANGED` — emitted by Developer B on official status updates
5. `INFO_REQUESTED` — emitted by Developer B when requesting clarification
6. `COMPLAINT_RESOLVED` — emitted by Developer B upon resolution
7. `COMPLAINT_REOPENED` — emitted by Developer B when reopening a case

Developer B can trigger events #2–#7 by calling:
```ts
await notificationsService.createNotificationForEvent({
  recipientUserId: report.reporterUserId,
  reportReference: report.publicReference,
  eventType: 'ASSIGNED_TO_DEPARTMENT',
  publicDetail: 'Public citizen-safe summary only (never internal staff notes).',
});
```

## 2. Endpoints (`/api/v1/notifications`)
- `GET /` — Authenticated citizen's own notifications (`?filter=all|unread&limit=50`).
- `GET /unread-count` — Unread count strictly for `req.user.id`.
- `PATCH /:id/read` — Mark single owned notification read (CSRF required; `404` for other users).
- `PATCH /read-all` — Mark all unread notifications for `req.user.id` read (CSRF required).

## 3. Security Rules
- Every response omits `recipientUserId` and never exposes internal department notes or other citizens' data.
- Email/SMS delivery is intentionally deferred for a later phase once provider infrastructure is approved.
