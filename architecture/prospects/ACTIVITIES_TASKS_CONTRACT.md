# PRS — activities & tasks contract

**Owner:** PRS-OD-016

## Activity types (proposed)

`CALL`, `EMAIL_LOG`, `MEETING`, `DEMO`, `OFFER`, `NOTE`, `RESEARCH_ADMISSION`, `IMPORT`, `AI_REVIEW`, `LIFECYCLE_CHANGE`, `CONVERSION_STEP`

## Task model

| Field | Type |
|-------|------|
| `id` | UUID |
| `prospectId` | FK |
| `title` | string |
| `dueAt` | timestamptz (user TZ display via i18n formatting) |
| `status` | `OPEN` \| `DONE` \| `CANCELLED` |
| `assigneeUserId` | platform user |
| `createdByUserId` | actor |
| `completedAt` | optional |

## Manual compliance (PRS-OP-012)

- Contact activities recorded **manually** by authorized MAs; eligibility/objection fields updated manually.
- AI may suggest draft call/email text; **no** automated send or campaign scheduling.

## Rules

- No fictional local actors; Clerk user ids only.
- Reminders via **Notifications** authority integration (read-only dependency until P6).
- Overdue: server-side query `dueAt < now()` AND `status=OPEN`.
- Dedupe reminders per task per day.

## Permissions

- `prospects.activity.write`, `prospects.task.write`, `prospects.task.assign` (conceptual — map to IAM in P3).