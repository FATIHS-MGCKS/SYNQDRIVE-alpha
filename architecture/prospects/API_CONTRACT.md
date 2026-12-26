# PRS — API contract (target)

**Convention:** `/api/v1/admin/prospects/*` (master-admin namespace); existing module prefix preserved where applicable.

| Method | Route | Purpose | MFA |
|--------|-------|---------|-----|
| GET | `/admin/prospects` | List + filters | policy |
| GET | `/admin/prospects/:id` | Detail aggregate | policy |
| POST | `/admin/prospects` | Manual create | policy |
| PATCH | `/admin/prospects/:id` | CRM-field guarded update | policy |
| DELETE | `/admin/prospects/:id` | Soft-delete/archive | policy + retention |
| GET | `/admin/prospects/csv/template` | Empty template download | import perm |
| GET | `/admin/prospects/csv/spec` | JSON field spec | import perm |
| POST | `/admin/prospects/import/preview` | Upload → preview | import perm |
| POST | `/admin/prospects/import/confirm` | Admit rows | import perm |
| GET | `/admin/prospects/import/batches` | History | import perm |
| GET | `/admin/prospects/export/research` | Research CSV export | export perm |
| POST | `/admin/prospects/:id/ai/research` | Start Mistral job (**existing prospect only**) | ai perm |
| POST | `/admin/prospects/ai/research/batch` | Batch enrichment (`prospectId[]`, cap OP-005) | ai perm |
| GET | `/admin/prospects/ai/jobs/:jobId` | Job status/result | ai perm |
| POST | `/admin/prospects/:id/ai/admit` | Admit proposal | admit perm |
| GET | `/admin/prospects/ai/budget` | Current month budget + consumption | ai admin perm |
| PATCH | `/admin/prospects/ai/budget` | Configure monthly EUR cap (authorized MA) | ai admin perm |
| POST | `/admin/prospects/:id/lifecycle/transition` | State machine | lifecycle perm |
| GET/POST/PATCH/DELETE | `/admin/prospects/:id/contacts` (+ `/:contactId`) | Canonical contact projections | read / write + MFA on mutations |
| GET/POST/PATCH/DELETE | `/admin/prospects/:id/locations` (+ `/:locationId`) | Canonical location projections | read / write + MFA on mutations |
| GET | `/admin/prospects/:id/research-snapshots` (+ `/:snapshotId`) | Versioned research snapshots (list + detail `rowPayload`) | read |
| POST | `/admin/prospects/:id/research-snapshots` | Append immutable snapshot (`PENDING`) | write + MFA |
| POST | `/admin/prospects/:id/research-snapshots/:snapshotId/admit` | Admit snapshot; supersede prior `ADMITTED` | write + MFA |
| POST | `/admin/prospects/:id/research-snapshots/:snapshotId/reject` | Reject `PENDING` snapshot | write + MFA |
| GET/POST | `/admin/prospects/:id/activities` | Activities | activity perm |
| GET/POST/PATCH | `/admin/prospects/:id/tasks` | Tasks | task perm |
| POST | `/admin/prospects/:id/convert` _(implemented route; target rename deferred)_ | See **Implemented convert (P3-011)** below — live `501` deferral stub; target row is full **P7** conversion saga | convert perm + MFA |
| GET | `/admin/prospects/map` | Geo bbox query | read |
| GET | `/admin/prospects/analytics/overview` | KPIs | read |

## Implemented convert (P3-011)

Live behavior on `main` after PRS-U-P3-011 ([#2916](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2916)) — distinct from the **target** saga row in the route table above.

| Item | Value |
|------|-------|
| Route | `POST /api/v1/admin/prospects/:id/convert` (module prefix + global `/api/v1`) |
| AuthZ | `MASTER_PROSPECTS_CONVERT` · MA MFA `MASTER_PLATFORM_SETTINGS` on mutation |
| Preconditions | Active prospect (`archivedAt: null`); rejects missing prospect / already-`CONVERTED` with `404` (unchanged pre-P7 semantics) |
| Success | **None** — no org creation, no `CONVERTED` / `convertedOrgId` mutation |
| Deferral | HTTP **501** + JSON body: `code: PRS_CONVERSION_DEFERRED_P7`, `deferredUnit: PRS-U-P7-001`, `ownerDecision: PRS-OD-007` |
| Tests | `prospects-convert-deferred.spec.ts` (structured payload); catalog audit HTTP asserts `501` on convert |

Target P7 behavior remains per [`CUSTOMER_CONVERSION_CONTRACT.md`](CUSTOMER_CONVERSION_CONTRACT.md) and PRS-U-P7-001 (Organizations authority APIs, idempotency, catalog/billing gates).

## Error contract

Reuse platform problem+json patterns; codes include `CRM_FIELD_PROTECTED`, `INVALID_LIFECYCLE_TRANSITION`, `IMPORT_STALE_PREVIEW`, `ENTITY_AMBIGUOUS`, `CONTACT_BLOCKED`, `PRS_BUDGET_EXHAUSTED`, `PRS_BUDGET_DISABLED`, `PROSPECT_REQUIRED_FOR_AI_JOB`, `PRS_CONVERSION_DEFERRED_P7` (HTTP 501 — saga not implemented; see **Implemented convert (P3-011)** and [`CUSTOMER_CONVERSION_CONTRACT.md`](CUSTOMER_CONVERSION_CONTRACT.md)).

## Pagination

Cursor-based `?cursor=&limit=` for lists; max limit 100.

**P1:** Documentation only — no route implementation.