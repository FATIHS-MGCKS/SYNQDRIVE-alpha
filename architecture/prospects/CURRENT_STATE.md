# Prospects & Acquisition Center — current state

**Epistemic:** repository-inspected `CONFIRMED` · Production runtime `UNKNOWN` (read-only VPS audit **NOT_EXECUTED**)

**Baseline:** `37f43079dc8ae4a284e8f9b064b7c63cc4a9cc24` (main @ #2957 merge)

## Executive summary

The Master Admin **Prospects / Acquisition center** UI (`ProspectsView.tsx`) **loads list rows from `GET /admin/prospects`** (PRS-U-P5-001) with server pagination and supported filters. **`?view=prospects&prospectId={uuid}`** opens a refresh-safe detail surface wired to `GET /admin/prospects/:id` (PRS-U-P5-002). **`detailMode=drawer`** opens [`ProspectQuickViewDrawer.tsx`](../../frontend/src/master/components/ProspectQuickViewDrawer.tsx) with the same API detail aggregate (PRS-U-P5-003). **Mock CSV import and AI enrich timers were removed** (PRS-U-P5-004). **Research CSV import preview UI** (PRS-U-P5-005). **Nine-locale product copy** for list/detail/drawer/add-modal chrome (PRS-U-P5-006). **Geographic map** plots **real** primary-location coordinates from list API + Mapbox (PRS-U-P5-007); prospects without stored coords show an honest unlocated state (no random offsets). **confirm import** remains backend-only until a later UI unit. AI enrich header CTA stays **disabled** (Option C). Manual-add prospect row remains **local-only** (not persisted via API). Prospect geocode **plumbing** (PRS-U-P5-008): BullMQ `prospects.geocode` queue + Redis cache helpers exist but **`PRS_GEOCODE_WORKER_ENABLED` and `PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED` both default OFF** (dual gate; pipeline active only when both explicit `true`) — no Mapbox fetch, cache, enqueue, or geocode field writes until Owner authorizes storage-compatible Mapbox plan (Owner HOLD 2026-12-28; see OP-014). Location CRUD / CSV import match pre-U008 behavior while disabled. **Playwright MA prospects smoke** (PRS-U-P5-009): `frontend/e2e/master-prospects-smoke.spec.ts` + P2B.5 `GATE_PLAYWRIGHT_PROSPECTS_SMOKE` (mocked MA auth + prospects API; DV-003 engineering subset). **PRS-P5 complete (9/9).** **PRS AI budget ledger plumbing** (PRS-U-P6-001, **MERGED** #2950): `PrsAiBudgetService` + durable `prs_ai_budget_*` tables; `PRS_AI_BUDGET_LEDGER_ENABLED` default **OFF** (fail-closed). **PRS AI research worker plumbing** (PRS-U-P6-002, **MERGED** #2951): BullMQ `prospects.ai.research` + `ProspectAiResearchJob` durable rows; `PRS_AI_RESEARCH_WORKER_ENABLED` default **OFF**. **Mistral execution layer** (PRS-U-P6-003, **MERGED** #2952): `ProspectAiResearchExecutionService` injects `LlmGatewayService` behind **`PRS_AI_RESEARCH_EXECUTION_ENABLED`** default **OFF** — terminal **`FAILED`/`EXECUTION_GATE_DISABLED`** when gate off; **`REVIEW_REQUIRED`** + proposal JSON v1 in `failureDetail` when gate explicitly on (tests mock gateway only; no live Mistral HTTP in CI/default runtime). **Human review + apply** (PRS-U-P6-004, **MERGED** #2953): `GET/POST …/admin/prospects/ai/jobs*` preview/confirm/reject with **`PRS_AI_RESEARCH_APPLY_ENABLED`** default **OFF**; MA detail [`ProspectAiResearchReviewPanel`](../../frontend/src/master/components/ProspectAiResearchReviewPanel.tsx) when gates on and jobs exist (nine locales). **OP-002 verification harness** (PRS-U-P6-005, **MERGED** #2954). **Lead score v1.1** (PRS-U-P6-006, **MERGED** #2955). **Acquisition lifecycle FSM** (PRS-U-P6-007, **MERGED** #2956): `POST/GET …/lifecycle/*`, `MASTER_PROSPECTS_LIFECYCLE`, PATCH `status` → `CRM_FIELD_PROTECTED`. **CRM activities + tasks** (PRS-U-P6-008, **MERGED** #2957): `ProspectActivity` / `ProspectTask` persistence + `GET/POST …/activities`, `GET/POST/PATCH …/tasks` (distinct from catalog audit `GET …/activity`); engagement signals feed lead score when activities exist. **AI security test suite** (PRS-U-P6-009, **in flight**): `prospect-ai-research-security.spec.ts` covers prompt-injection boundaries, SSRF URL policy (aligned with U-P6-005 OP-002), and existing-prospect scope — mocks only, no live LLM/outbound in CI.

In parallel, the backend exposes a **real Master Admin REST API** and **`prospects` Postgres table** with CRUD, JSON batch `import`, MFA step-up, and catalog semantic audit — **not wired to the frontend**. `POST …/:id/convert` is **P7-deferred** (`501 PRS_CONVERSION_DEFERRED_P7` + `raceSafetyGate: PENDING_SUPERVISOR_VERIFICATION`; unsafe direct `organization.create` removed P3-011). **`ProspectConversionSagaService`** implements contract steps 1–4 (PRS-AF-004 duplicate-check consumer, routing, field-mapping hooks, advisory-lock create guard, `ProspectConversionAttempt` idempotency) — HTTP convert remains disabled until Supervisor verifies concurrency integration.

Owner observations **OWNER-OBS-01..04** are **reproduced and explained** in [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md) — see **Owner observation traceability** table (OBS-01→F-002; OBS-02→F-003; OBS-03→F-004; OBS-04→F-005 with F-001 root cause).

## Product surface

| Item | Evidence |
|------|----------|
| Nav label (9 locales) | `master.nav.prospects` — e.g. DE “Akquise Center”, EN “Acquisition center” |
| Route | Master SPA `?view=prospects` ([`master-nav-url.ts`](../../frontend/src/master/navigation/master-nav-url.ts)) |
| View component | [`ProspectsView.tsx`](../../frontend/src/master/components/ProspectsView.tsx) — table/map + [`ProspectQuickViewDrawer.tsx`](../../frontend/src/master/components/ProspectQuickViewDrawer.tsx) (`detailMode=drawer`); full-page [`ProspectDetailView.tsx`](../../frontend/src/master/components/ProspectDetailView.tsx) when `prospectId` without drawer |
| Detail deep link | `?view=prospects&prospectId={uuid}` — [`prospects-url.ts`](../../frontend/src/master/components/prospects-url.ts); preserved in [`master-nav-url.ts`](../../frontend/src/master/navigation/master-nav-url.ts) |
| Page title (UI) | `master.prospects.list.title` (nine locales; PRS-U-P5-006) — nav label remains `master.nav.prospects` |
| Dashboard KPI | [`platform-dashboard.service.ts`](../../backend/src/modules/platform-admin/platform-dashboard.service.ts) counts **non-archived** prospects (`archivedAt: null`) — **can be non-zero while UI list stays empty** |

## Backend surface

| Item | Evidence |
|------|----------|
| Module | [`prospects.module.ts`](../../backend/src/modules/prospects/prospects.module.ts) registered in [`app.module.ts`](../../backend/src/app.module.ts) |
| Controller | `GET/POST/PATCH/DELETE /api/v1/admin/prospects`, `GET .../csv/template` (P4-001), `GET .../export/research` (P4-006), `POST .../import/preview`, `POST .../import/confirm`, `GET .../import/batches` (P4-007), `POST .../import`, `POST .../:id/convert`, `GET .../:id/activity`, `GET/POST/PATCH/DELETE .../:id/contacts` (+ `/:contactId`), `GET/POST/PATCH/DELETE .../:id/locations` (+ `/:locationId`), `GET/POST .../:id/research-snapshots` (+ `/:snapshotId`, `…/admit`, `…/reject`), AI research review/apply (`GET/POST …/ai/jobs*`, P6-004), **`POST …/:id/ai/research`** (P6-011 flow G outreach draft admission), **`POST …/ai/research/batch`** (P6-010 flow H admission) |
| Guards | `MasterProspectsPermissionGuard` + `MasterAdminMfaGuard` (per-mutation step-up `PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION` → `MASTER_PLATFORM_SETTINGS` on POST/PATCH/DELETE/import/convert; reads no step-up metadata). Delegate MFA **not** wired (deferred — see P3-006 evidence). |
| Persistence | [`Prospect` model](../../backend/prisma/schema.prisma) — legacy flat CRM columns **retained**; M1 (P3-001) `ProspectResearchSnapshot` + typed projections; **M2 backfill (P3-002)**; **DTO layer (P3-003)**. **P3-004** admin CRUD; **P3-004-F2** soft-archive. **P3-008** contacts/locations sub-resources. **P3-009** append-only research snapshot storage + admit/supersede lifecycle (typed projections still authoritative for queries; `row_payload` immutable). |
| Seed | [`seed.ts`](../../backend/prisma/seed.ts) — master admin data **empty** for prospects |
| Activity | `GET …/:id/activity` — paginated `MASTER_PROSPECT_CATALOG_MUTATION` rows from `activity_log` (P3-007); not CRM notes |
| Tests | Catalog semantic audit HTTP (`prospects-catalog-admin-audit.http-security.spec.ts`); research CSV template + parse + export + import batches (`prospects-csv-template.http-security.spec.ts`, `prospects-export-research.http-security.spec.ts`, `prospects-import-batches.http-security.spec.ts`, `prospects-research-csv-template.service.spec.ts`, `prospects-research-csv-parse.service.spec.ts`, `prospects-research-csv-export.service.spec.ts`, `prospects-research-csv-import-confirm.service.spec.ts`); convert deferral stub (`prospects-convert-deferred.spec.ts`); activity timeline (`prospects-activity-log.http-security.spec.ts`); optional disposable PG integration (`prospects-*.postgres.integration.spec.ts`, incl. P4-008 research CSV round-trip, opt-in `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1`, loopback `prs_p3_*` DB) |

## Contract drift (high level)

| Dimension | Frontend (`ProspectsView`) | Backend (`Prospect` / API) |
|-----------|---------------------------|---------------------------|
| Data source | `api.prospects.listPaginated` on mount/filter/page (P5-001) | Postgres via REST |
| Status values | 8 UI labels (`New`, `Enriched`, …) | Enum `NEW`, `CONTACTED`, `QUALIFIED`, `NEGOTIATION`, `CONVERTED`, `LOST` |
| Business type | Free-text select (“Taxi Company”, …) | Enum `RENTAL`, `FLEET`, `TAXI`, `LOGISTICS`, `OTHER` |
| Import | Preview UI + template download (U-P5-005); confirm UI pending | JSON + research CSV HTTP (P4); **preview wired**; confirm still API-only |
| AI enrichment | Disabled CTA (Option C — external research CSV) | Budget ledger (P6-001) + BullMQ research job skeleton (P6-002); **no** Mistral / live LLM calls |
| Conversion | Toast + local status | `501` deferral stub (P7 saga); no org mutation |
| Pagination | Server `page`/`limit` + UI controls (P5-001) | `listAdmin` paginated envelope |
| API client | `listPaginated` + `getDetailResult` + `importResearchCsvPreview` + template download (U-P5-005) | [`api.prospects`](../../frontend/src/lib/api.ts) |

## Acquisition lifecycle (as implemented)

| Capability | Frontend | Backend |
|------------|----------|---------|
| Lifecycle stages | Rich UI labels | Expanded `ProspectStatus` + FSM `POST …/lifecycle/transition` + history (PRS-U-P6-007); PATCH cannot set `status` |
| Lead scoring | `ProspectLeadScore` + `POST …/lead-score/recalculate` (PRS-U-P6-006) | UI surfacing later |
| Activities / notes | In-memory arrays | Single `notes` text; `lastContactedAt` |
| Tasks / reminders | `nextAction` string (UI only) | None |
| Assignment | `assignedTo` (UI only) | None |
| Suppression / lost reasons | UI “Not Interested” | `LOST` status only |
| Duplicate prevention | In-UI research CSV **preview** (P5-005); confirm deferred | `POST …/import/preview` (P4-003); `POST …/import/confirm` transactional admit + per-row report (P4-005); `ProspectsEntityResolutionService` + Prisma candidate slice queries |
| Conversion | UI toast points to Organizations | P7-deferred stub (PRS-OD-007 / PRS-U-P7-001) |

## P0 verdict

**Not ready** as canonical acquisition authority. P1 must **either** wire frontend to backend **or** explicitly demote UI mock and rebuild against target contracts.

**Owner strategic decisions:** **20/20 APPROVED** (2026-12-11) — see [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md). Open **parameters**, legal gates, and P2 implementation remain **not granted**.