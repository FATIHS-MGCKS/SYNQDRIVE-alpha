# PRS — API contract (target)

**Convention:** `/api/v1/admin/prospects/*` (master-admin namespace); existing module prefix preserved where applicable.

| Method | Route | Purpose | MFA |
|--------|-------|---------|-----|
| GET | `/admin/prospects` | List + filters | policy |
| GET | `/admin/prospects/:id` | Detail aggregate | policy |
| POST | `/admin/prospects` | Manual create | policy |
| PATCH | `/admin/prospects/:id` | CRM-field guarded update | policy |
| DELETE | `/admin/prospects/:id` | Soft-delete/archive | policy + retention |
| GET | `/admin/prospects/csv/template` | Empty template download (**implemented P4-001**) | import perm |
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
| Success | **None** — no org creation, no `CONVERTED` / `convertedOrgId` mutation; saga internals live on `ProspectConversionSagaService` (P7-001) until Supervisor race gate |
| Deferral | HTTP **501** + JSON body: `code: PRS_CONVERSION_DEFERRED_P7`, `deferredUnit: PRS-U-P7-001`, `ownerDecision: PRS-OD-007` |
| Tests | `prospects-convert-deferred.spec.ts` (structured payload); catalog audit HTTP asserts `501` on convert |

Target P7 behavior remains per [`CUSTOMER_CONVERSION_CONTRACT.md`](CUSTOMER_CONVERSION_CONTRACT.md) and PRS-U-P7-001 (Organizations authority APIs, idempotency, catalog/billing gates).

## Error contract

Reuse platform problem+json patterns; codes include `CRM_FIELD_PROTECTED`, `INVALID_LIFECYCLE_TRANSITION`, `IMPORT_STALE_PREVIEW`, `ENTITY_AMBIGUOUS`, `CONTACT_BLOCKED`, `PRS_BUDGET_EXHAUSTED`, `PRS_BUDGET_DISABLED`, `PROSPECT_REQUIRED_FOR_AI_JOB`, `PRS_CONVERSION_DEFERRED_P7` (HTTP 501 — saga not implemented; see **Implemented convert (P3-011)** and [`CUSTOMER_CONVERSION_CONTRACT.md`](CUSTOMER_CONVERSION_CONTRACT.md)).

## Pagination

Cursor-based `?cursor=&limit=` for lists; max limit 100.

## Implemented acquisition lifecycle (P6-007)

Live behavior after PRS-U-P6-007 — per [`ACQUISITION_LIFECYCLE_CONTRACT.md`](ACQUISITION_LIFECYCLE_CONTRACT.md).

| Item | Value |
|------|-------|
| Routes | `POST /api/v1/admin/prospects/:id/lifecycle/transition` · `GET …/lifecycle/transitions` |
| AuthZ | `MASTER_PROSPECTS_LIFECYCLE` on transition · `MASTER_PROSPECTS_READ` on history |
| MFA | Mutation step-up on `POST …/transition` (`CATALOG_MUTATION`) |
| PATCH | Direct `status` updates rejected (`CRM_FIELD_PROTECTED`) — use lifecycle transition |
| Invalid edge | HTTP **409** + `code: INVALID_LIFECYCLE_TRANSITION` |
| Non-linear | Body `nonLinearOverride: true` requires delegate `MASTER_PROSPECTS_WRITE` JWT claim |
| `CONVERTED` | Requires existing `convertedOrgId` (P7 saga still required to establish linkage) |
| Persistence | Append-only `ProspectLifecycleTransition` rows per transition |
| Tests | `prospect-lifecycle.transition.spec.ts`; `prospect-lifecycle.service.spec.ts`; `prospects-lifecycle.http-security.spec.ts`; opt-in PG `prospects-lifecycle.postgres.integration.spec.ts` |

## Implemented CRM activities + tasks (P6-008)

Live behavior after PRS-U-P6-008 — per [`ACTIVITIES_TASKS_CONTRACT.md`](ACTIVITIES_TASKS_CONTRACT.md). Distinct from catalog audit timeline `GET …/:id/activity` (P3-007).

| Item | Value |
|------|-------|
| Routes | `GET/POST /api/v1/admin/prospects/:id/activities` · `GET/POST /api/v1/admin/prospects/:id/tasks` · `PATCH …/tasks/:taskId` |
| AuthZ | `MASTER_PROSPECTS_READ` on lists · `MASTER_PROSPECTS_ACTIVITY_WRITE` on activity create · `MASTER_PROSPECTS_TASK_WRITE` on task create/patch · assignee changes require `MASTER_PROSPECTS_TASK_ASSIGN` |
| MFA | Mutation step-up on POST/PATCH (`CATALOG_MUTATION`) |
| Pagination | Cursor `?cursor=&limit=` (max 100) on activity/task lists |
| Overdue tasks | `GET …/tasks?overdue=true` → `status=OPEN` and `dueAt < now()` |
| Lead score | `activityCountLast90Days` / `lastActivityAt` from `ProspectActivity`; best-effort recalc trigger `crm_activity` on activity create |
| Persistence | `ProspectActivity` + `ProspectTask` (platform-global; no org scope) |
| Tests | `prospect-crm-activities-tasks.service.spec.ts`; `prospects-activities-tasks.http-security.spec.ts`; opt-in PG `prospects-activities-tasks.postgres.integration.spec.ts` |

## Implemented AI research batch admission (P6-010)

Live behavior after PRS-U-P6-010 — per [`MISTRAL_INTEGRATION_CONTRACT.md`](MISTRAL_INTEGRATION_CONTRACT.md) flow **H** and **PRS-OP-005**.

| Item | Value |
|------|-------|
| Route | `POST /api/v1/admin/prospects/ai/research/batch` |
| Body | JSON `{ prospectIds: uuid[] }` (unique, non-empty; max **25**) |
| AuthZ | `MASTER_PROSPECTS_WRITE` (wired; conceptual `master.prospects.ai.research` per security contract) |
| MFA | No step-up (enqueue only; human review remains on apply path) |
| Flow | `H` batch enrichment — per-row durable job + BullMQ enqueue when worker enabled |
| Budget | Aggregate `PrsAiBudgetService.reserveEstimatedCost` for `count × stubReserveEurMicros` before enqueue; `releaseReservation` after admission (per-job reserve at processor unchanged) |
| Errors | `PRS_AI_BATCH_SIZE_EXCEEDED` (400); `PRS_BUDGET_EXHAUSTED` / `AI_BUDGET_DISABLED`; per-row `PROSPECT_REQUIRED_FOR_AI_JOB`; `PRS_AI_RESEARCH_WORKER_DISABLED` when worker gate off |
| Tests | `prospect-ai-research-batch-admission.service.spec.ts`; `prospects-ai-research-batch.http-security.spec.ts` |

## Implemented AI outreach draft admission (P6-011)

Live behavior after PRS-U-P6-011 — per [`MISTRAL_INTEGRATION_CONTRACT.md`](MISTRAL_INTEGRATION_CONTRACT.md) flow **G** and PRS-OD-010 (assisted drafts, **no send**).

| Item | Value |
|------|-------|
| Route | `POST /api/v1/admin/prospects/:id/ai/research` |
| Body | JSON `{ flow: "G", channel: "email" \| "phone_script" \| "linkedin", templateKey: "intro" \| "follow_up" \| "meeting_request" \| "value_proposition" }` |
| AuthZ | `MASTER_PROSPECTS_WRITE` |
| MFA | No step-up (enqueue only; human review + manual activity log on confirm) |
| Flow | `G` outreach draft — structured `outreachDraft` proposal; confirm logs `ProspectActivity` (`AI_REVIEW`) — **no** outbound send |
| Budget | Single-job `PrsAiBudgetService.reserveEstimatedCost` + `releaseReservation` around enqueue (same stub micros as batch row) |
| Errors | `PRS_AI_RESEARCH_WORKER_DISABLED`; `PRS_BUDGET_EXHAUSTED` / `AI_BUDGET_DISABLED`; archived/missing prospect |
| Tests | `prospect-ai-research-outreach-draft-admission.service.spec.ts`; `prospects-ai-research-outreach-draft.http-security.spec.ts` |

## Implemented CSV template (P4-001)

Live behavior after PRS-U-P4-001 — per [`CSV_RESEARCH_CONTRACT_V1.md`](CSV_RESEARCH_CONTRACT_V1.md) **Template download**.

| Item | Value |
|------|-------|
| Route | `GET /api/v1/admin/prospects/csv/template` |
| AuthZ | `MASTER_PROSPECTS_IMPORT` · `MasterProspectsPermissionGuard` + `MasterAdminMfaGuard` (no mutation MFA) |
| Body | Single header row from [`fixtures/research-template-headers.v1.csv`](fixtures/research-template-headers.v1.csv) (46 columns) |
| Response | `Content-Type: text/csv; charset=utf-8`; `X-SynqDrive-Contract-Version: 1.1.0-draft`; `Content-Disposition: attachment; filename="synqdrive_prospects_research_template_v1.1.csv"` |
| Tests | `prospects-research-csv-template.service.spec.ts`; `prospects-csv-template.http-security.spec.ts` |

## Implemented CSV parse hook (P4-002)

| Item | Value |
|------|-------|
| Service | `ProspectsResearchCsvParseService` (`prospects-research-csv-parse.service.ts`) |
| Contract | [`CSV_RESEARCH_CONTRACT_V1.md`](CSV_RESEARCH_CONTRACT_V1.md) parser normalization + [`fixtures/research-schema.v1.json`](fixtures/research-schema.v1.json) |
| Output | Structured header warnings/errors + per-row `normalized` payload and `PRS_CSV_*` validation issues |
| Consumers | P4-003 `POST …/import/preview` (**implemented**); exported from `ProspectsModule` |
| Tests | `prospects-research-csv-parse.service.spec.ts` (valid/invalid/header/column fixtures) |

## Implemented CSV import preview (P4-003)

Live behavior after PRS-U-P4-003 — per [`IMPORT_SYNCHRONIZATION_CONTRACT.md`](IMPORT_SYNCHRONIZATION_CONTRACT.md) preview stage (parse/validate only; **no** canonical mutation).

| Item | Value |
|------|-------|
| Route | `POST /api/v1/admin/prospects/import/preview` |
| AuthZ | `MASTER_PROSPECTS_IMPORT` · guards consistent with template route (no mutation MFA step-up) |
| Upload | Multipart `file` only (raw `text/csv` body deferred — no global text parser in P4-003) |
| Response | JSON: `previewId`, `revisionToken`, `contractVersion`, `delimiter`, `summary`, `header` (errors/warnings), `rows` (normalized + per-row errors), `batchErrors`; `CRM_FIELD_PROTECTED` for CRM columns in file |
| Storage | In-memory preview cache (24h TTL) for P4-005 confirm handoff — **no** Prisma writes in P4-003 |
| Limits | 10 MiB file · 500 data rows (contract defaults) |
| Tests | `prospects-research-csv-import-preview.service.spec.ts`; `prospects-import-preview.http-security.spec.ts` |

## Implemented CSV import confirm (P4-005)

Live behavior after PRS-U-P4-005 — per [`IMPORT_SYNCHRONIZATION_CONTRACT.md`](IMPORT_SYNCHRONIZATION_CONTRACT.md) confirmation stage.

| Item | Value |
|------|-------|
| Route | `POST /api/v1/admin/prospects/import/confirm` |
| AuthZ | `MASTER_PROSPECTS_IMPORT` · mutation MFA `MASTER_PLATFORM_SETTINGS` |
| Body | JSON: `previewId`, `revisionToken`, optional `rowNumbers[]` (subset admit) |
| Headers | `Idempotency-Key` (required); `X-SynqDrive-Contract-Version` on response |
| Stale preview | HTTP **409** + `code: IMPORT_STALE_PREVIEW` when preview missing or `revisionToken` mismatch |
| Idempotency | Durable PostgreSQL batch keyed by `Idempotency-Key` (see **P4-007**); Redis HTTP replay layer deferred |
| Persistence | Per-row Prisma transactions: create or update prospect, canonical slices, admitted `IMPORT` research snapshot |
| Entity resolution | `export_record_ref` → `(namespace, external_research_id)` → `ProspectsEntityResolutionService` candidate query |
| Per-row report | `success` / `skip` / `error` with codes `ADMITTED_CREATE`, `ADMITTED_UPDATE`, `ENTITY_AMBIGUOUS`, `CONTACT_BLOCKED`, `CRM_FIELD_PROTECTED`, `ROW_VALIDATION_FAILED` |
| Tests | `prospects-research-csv-import-confirm.service.spec.ts`; `prospects-import-confirm.http-security.spec.ts` |

## Implemented research CSV export (P4-006)

Live behavior after PRS-U-P4-006 — per [`CSV_RESEARCH_CONTRACT_V1.md`](CSV_RESEARCH_CONTRACT_V1.md) export + [`DURABLE_RESEARCH_IDENTITY_CONTRACT.md`](DURABLE_RESEARCH_IDENTITY_CONTRACT.md).

| Item | Value |
|------|-------|
| Route | `GET /api/v1/admin/prospects/export/research` |
| AuthZ | `MASTER_PROSPECTS_EXPORT_RESEARCH` · guards consistent with template route (no mutation MFA step-up) |
| Body | Header row + one row per active prospect from admitted snapshot `row_payload` or legacy canonical projection |
| Response | `Content-Type: text/csv; charset=utf-8`; `X-SynqDrive-Contract-Version: 1.1.0-draft`; `Content-Disposition: attachment; filename="synqdrive_prospects_research_export_v1.1.csv"` |
| Identity | Server-issued `export_record_ref` on every row (never client snapshot value) |
| Safety | Formula-injection escape on export (`\t` prefix / RFC4180 quoting); E.164 phones preserved |
| Tests | `prospects-research-csv-export.service.spec.ts`; `prospects-research-csv-serialize.util.spec.ts`; `prospects-export-research.http-security.spec.ts` |

## Implemented import batch history (P4-007)

Live behavior after PRS-U-P4-007 — per [`DURABLE_RESEARCH_IDENTITY_CONTRACT.md`](DURABLE_RESEARCH_IDENTITY_CONTRACT.md) + [`IMPORT_SYNCHRONIZATION_CONTRACT.md`](IMPORT_SYNCHRONIZATION_CONTRACT.md).

| Item | Value |
|------|-------|
| Route | `GET /api/v1/admin/prospects/import/batches` |
| AuthZ | `MASTER_PROSPECTS_IMPORT` · guards consistent with template route (no mutation MFA step-up) |
| Pagination | Cursor `?cursor=&limit=` (max 100); committed batches only |
| Confirm persistence | `POST …/import/confirm` writes `ProspectImportBatch` + `ProspectImportRow`; `batchId` in response is persisted UUID |
| Idempotency | Re-submitting same `Idempotency-Key` returns stored confirm JSON (no double-admit); in-memory-only replay removed |
| Content hash | Batch stores `contentSha256` from preview upload + optional `externalResearchNamespace` |
| Redis | 24h HTTP replay layer **deferred** — DB durable keys authoritative |
| Tests | `prospects-research-csv-import-confirm.service.spec.ts`; `prospects-import-batches.http-security.spec.ts`; `prospects-import-batch.postgres.integration.spec.ts` |

**P1 (remainder):** CSV spec HTTP, compliance export, and AI routes — documentation only until implemented.