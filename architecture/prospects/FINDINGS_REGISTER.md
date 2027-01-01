# PRS — findings register (P0)

## Finding classes (mutually exclusive buckets)

| Class | IDs | Count | Meaning |
|-------|-----|------:|---------|
| **NEGATIVE** (verified defect/gap) | PRS-F-001 … PRS-F-023 | **23** | Reproduced or proven by repository evidence |
| **POSITIVE_SECURITY** | PRS-F-024 | **1** | Verified control behaving as intended |
| **HYPOTHESIS** | PRS-F-025 | **1** | Plausible; not proven |
| **UNVERIFIED** | PRS-F-026 | **1** | Blocked verification; see [DEFERRED_VERIFICATION_REGISTER.md](evidence/DEFERRED_VERIFICATION_REGISTER.md) |

**Reconciliation note (P0 final seal):** An earlier terminal report incorrectly cited **26** negative findings (`5+8+9+4`). The register has always listed **23** negative IDs (F-001–F-023). The erroneous **HIGH=8** and **MEDIUM=9** totals double-counted severities; correct negative breakdown is **CRITICAL=5, HIGH=6, MEDIUM=8, LOW=4**.

### Negative findings by severity

| Severity | Count | IDs |
|----------|------:|-----|
| CRITICAL | 5 | F-001, F-002, F-005, F-006, F-007 |
| HIGH | 6 | F-003, F-004, F-008, F-009, F-010, F-011 |
| MEDIUM | 8 | F-012, F-013, F-014, F-015, F-016, F-017, F-018, F-019 |
| LOW | 4 | F-020, F-021, F-022, F-023 |

## Owner observation traceability

| Observation | Primary findings | Related |
|-------------|------------------|---------|
| OWNER-OBS-01 (`prospects_batch_13.csv`) | **PRS-F-002** | PRS-F-008, PRS-F-020 |
| OWNER-OBS-02 (empty CSV template) | **PRS-F-003** | PRS-F-009; PRS-OD-002 |
| OWNER-OBS-03 (AI enrichment unknown) | **PRS-F-004** | PRS-OD-004 |
| OWNER-OBS-04 (no visible prospects) | **PRS-F-005** | **PRS-F-001** (root cause), PRS-F-015 |

---

### PRS-F-001 · NEGATIVE · CRITICAL · UI/Integration

| Field | Value |
|-------|-------|
| Category | Frontend–backend disconnect |
| Current behavior | `ProspectsView` initializes `useState<Prospect[]>([])` and never calls `api.prospects`. |
| Expected behavior | List loads tenant/platform-scoped prospects from `/admin/prospects`. |
| Root cause | UI built as interactive prototype without API integration. |
| Reproduction | Open Master `?view=prospects` — table empty regardless of DB contents. |
| Evidence | `ProspectsView.tsx` L80; `api.ts` L8069+ unused by view |
| Contracts | REST list + pagination DTO |
| Business impact | Owners cannot see or manage real pipeline data. |
| Security / integrity | Misleading UX; operators may think system has no leads. |
| Remediation | P1: wire list/detail/mutations to API; loading/error states. |
| Dependencies | MFA/session, pagination mapping |
| Owner decision | PRS-OD-001 integration strategy |
| Regression | Frontend integration tests + MA Playwright |

---

### PRS-F-002 · NEGATIVE · CRITICAL · OWNER-OBS-01 / CSV UI

| Field | Value |
|-------|-------|
| Category | Import UX |
| Current behavior | Click/drop upload sets `importFile` to literal string `prospects_batch_13.csv` — no `<input type="file">`, no `FileReader`. |
| Expected behavior | User-selected file name and content drive preview/import. |
| Root cause | Hardcoded demo handler in import modal. |
| Reproduction | Import CSV → click dropzone → filename always `prospects_batch_13.csv`. |
| Evidence | `ProspectsView.tsx` L525–526 |
| Contracts | CSV import contract (undefined) |
| Business impact | Breaks trust in import workflow. |
| Security / integrity | Users may import wrong mental model of data provenance. |
| Remediation | Real file picker + parsing pipeline; remove hardcoded name. |
| Owner decision | PRS-OD-002 template + import contract |
| Regression | UI test: file selection changes displayed name |

---

### PRS-F-003 · NEGATIVE · HIGH · OWNER-OBS-02

| Field | Value |
|-------|-------|
| Category | CSV template |
| Current behavior | No “download template” action; no backend template endpoint; no static asset. |
| Expected behavior | Always-empty downloadable CSV template for external research. |
| Root cause | Feature not implemented. |
| Evidence | Full-repo grep; `IMPLEMENTATION_INVENTORY.md` |
| Remediation | P1: versioned template generator endpoint or static asset + download button. |
| Owner decision | PRS-OD-002 template + import contract |
| Regression | Snapshot of template headers + encoding |

---

### PRS-F-004 · NEGATIVE · HIGH · OWNER-OBS-03 / AI

| Field | Value |
|-------|-------|
| Category | AI enrichment |
| Current behavior | **P5-004:** in-app AI CTA disabled with honest copy; prior `setTimeout` stub removed. No enrichment API. |
| Expected behavior | Documented enrichment pipeline or removal. |
| Root cause | UI placeholder. |
| Evidence | `ProspectsView.tsx` L181–187; `AI_ENRICHMENT_AUDIT.md` |
| Remediation | See AI audit recommendation (Option B/C). |
| Owner decision | PRS-OD-004 AI disposition |
| Regression | If retained: contract tests with mocked provider |

---

### PRS-F-005 · NEGATIVE · CRITICAL · OWNER-OBS-04

| Field | Value |
|-------|-------|
| Category | Visibility |
| Current behavior | No records visible — same root as PRS-F-001. Dashboard may still show `totalProspects > 0`. |
| Expected behavior | Overview lists DB records with filters. |
| Root cause | No data fetch; seed empty. |
| Reproduction | Empty table; optional KPI mismatch on dashboard. |
| Evidence | PRS-F-001 + `platform-dashboard.service.ts` L602 |
| Remediation | PRS-F-001 fix + empty state UX |
| Regression | E2E with synthetic DB rows |

---

### PRS-F-006 · NEGATIVE · CRITICAL · Data contract

| Field | Value |
|-------|-------|
| Category | Status enum mismatch |
| Current behavior | UI statuses (`Enriched`, `Ready to Contact`, …) ∉ `ProspectStatus` enum. |
| Expected behavior | Single canonical status model across UI/API/DB. |
| Root cause | Independent UI prototype typing. |
| Evidence | `ProspectsView.tsx` L31; `schema.prisma` `ProspectStatus` |
| Data-loss risk | Mapping errors on integration. |
| Remediation | Align enums or mapping layer with explicit migration. |
| Owner decision | PRS-OD-005 lifecycle vocabulary |
| Regression | Contract test UI↔API |

---

### PRS-F-007 · NEGATIVE · CRITICAL · Data contract

| Field | Value |
|-------|-------|
| Category | Business type mismatch |
| Current behavior | UI uses strings like “Taxi Company”; DB requires `BusinessType` enum. |
| Expected behavior | Valid enum values on create/import. |
| Evidence | `ProspectsView.tsx` add form; `schema.prisma` `BusinessType` |
| Remediation | Mapping table + validation on import. |
| Owner decision | PRS-OD-003 field mapping |
| Regression | Import validation tests |

---

### PRS-F-008 · NEGATIVE · HIGH · Import

| Field | Value |
|-------|-------|
| Category | CSV vs JSON |
| Current behavior | Backend `POST /admin/prospects/import` accepts JSON array only — no CSV parser, delimiter, or encoding handling. |
| Expected behavior | Documented CSV round-trip per Owner research workflow. |
| Evidence | `prospects.controller.ts` L96–107 |
| Remediation | P1 CSV ingestion service + preview API. |
| Regression | Synthetic CSV round-trip integration test |

---

### PRS-F-009 · NEGATIVE · HIGH · Data model

| Field | Value |
|-------|-------|
| Category | Historical research mapping |
| Current behavior | 27 business fields + 8 spreadsheet helpers — most have **no** DB column. |
| Expected behavior | Represent research without semantic loss or explicit loss register. |
| Evidence | `FIELD_MAPPING_MATRIX.md` |
| Remediation | Schema extension or JSON `researchPayload` with version. |
| Owner decision | PRS-OD-003 |
| Regression | Field matrix conformance tests |

---

### PRS-F-010 · NEGATIVE · HIGH · Navigation

| Field | Value |
|-------|-------|
| Category | Detail routes |
| Current behavior | **P5-002 + P5-003 (2026-12-27):** `?view=prospects&prospectId={uuid}` loads `ProspectDetailView` or `ProspectQuickViewDrawer` (`detailMode=drawer`) via `GET /admin/prospects/:id`; list row opens drawer URL by default. |
| Expected behavior | Master Admin deep-linkable detail (per MA patterns). |
| Evidence | [`prospects-url.ts`](../../frontend/src/master/components/prospects-url.ts); [`ProspectDetailView.tsx`](../../frontend/src/master/components/ProspectDetailView.tsx); [`ProspectQuickViewDrawer.tsx`](../../frontend/src/master/components/ProspectQuickViewDrawer.tsx) |
| Remediation | **Partial — P5-002/003 + P5-009**; Playwright smoke (`master-prospects-smoke.spec.ts`) covers list, deep link, drawer, invalid id; production MFA path still DV-005. |
| Owner decision | PRS-OD-006 navigation pattern |

---

### PRS-F-011 · NEGATIVE · HIGH · Conversion

| Field | Value |
|-------|-------|
| Category | Acquisition → Organization |
| Current behavior | **P3-011:** unsafe `prisma.organization.create` **removed**. **P7-001:** `ProspectConversionSagaService` steps 1–4 + `ProspectConversionAttempt`; convert HTTP still `501` `PRS_CONVERSION_DEFERRED_P7` pending Supervisor race gate. |
| Expected behavior | Conversion via **Organizations & Tenancy** authority APIs. |
| Evidence | `ProspectConversionSagaService`; [`P7_U001_IMPLEMENTATION_EVIDENCE.md`](evidence/P7_U001_IMPLEMENTATION_EVIDENCE.md); [`P3_U011_IMPLEMENTATION_EVIDENCE.md`](evidence/P3_U011_IMPLEMENTATION_EVIDENCE.md) |
| Remediation | **Partial:** saga skeleton + PRS-AF-004 consumer + advisory-lock create guard. **Remainder:** steps 5–8; enable convert HTTP after Supervisor verification. |
| Dependencies | Organizations, Platform product catalog, Billing |
| Owner decision | PRS-OD-007 conversion contract |
| Regression | `prospects-convert-deferred.spec.ts` — convert does not call `organization.create`; P7 saga integration tests remain future work |

---

### PRS-F-012 · NEGATIVE · MEDIUM · API client

| Field | Value |
|-------|-------|
| Category | Frontend API |
| Current behavior | `api.prospects` lacks `import` method; `list` typed as `any[]` but API returns paginated object. |
| Evidence | `api.ts` L8069–8075; `prospects.service.ts` `findAll` |
| Remediation | Typed client + pagination helpers |
| Dependencies | PRS-F-001 |
| Owner decision | PRS-OD-001 |
| Regression | API client unit tests |

---

### PRS-F-013 · NEGATIVE · MEDIUM · Import semantics

| Field | Value |
|-------|-------|
| Category | Idempotency |
| Current behavior | `createMany` with no `skipDuplicates`, no transaction wrapper, no per-row error report. |
| Evidence | `prospects.service.ts` L57–59 |
| Remediation | Idempotency keys, batch transaction policy |
| Dependencies | PRS-F-008 |
| Owner decision | PRS-OD-002 |
| Regression | Import integration tests with duplicate rows |

---

### PRS-F-014 · NEGATIVE · MEDIUM · i18n

| Field | Value |
|-------|-------|
| Category | Localization |
| Current behavior | **REMEDIATED (PRS-U-P5-006)** — primary MA prospects list/detail/drawer/add-modal chrome uses `master.prospects.*` across nine locales; enum labels via `prospects-i18n.ts`. |
| Evidence | `ProspectsView.tsx`, `ProspectDetailView.tsx`, `ProspectQuickViewDrawer.tsx`, `frontend/src/i18n/translations/master.prospects.*.ts`, [P5_U006_IMPLEMENTATION_EVIDENCE.md](evidence/P5_U006_IMPLEMENTATION_EVIDENCE.md) |
| Remediation | 9-locale keys per i18n rule — **done** for surfaces in scope; map chrome only (legend localized); geocode copy deferred U-P5-007 |
| Dependencies | PRS-OD-001 |
| Regression | `npm run i18n:check` + Prospects string coverage |

---

### PRS-F-015 · NEGATIVE · MEDIUM · UX

| Field | Value |
|-------|-------|
| Category | Empty state |
| Current behavior | `EmptyState` imported but unused — blank table with no guidance. |
| Remediation | Render `EmptyState` when `filtered.length === 0` |
| Dependencies | PRS-F-005 |
| Regression | Visual regression / Playwright empty state |
| Evidence | `ProspectsView.tsx` L6, L256+ |

---

### PRS-F-016 · NEGATIVE · MEDIUM · Map view

| Field | Value |
|-------|-------|
| Category | Geospatial |
| Current behavior | **Remediated (P5-007):** map pins use API `primaryLatitude`/`primaryLongitude` from `ProspectLocation`; no fabricated coords. Async geocode pipeline remains **U-P5-008**. |
| Evidence | `ProspectsGeographicMap.tsx`, `ProspectsView.tsx`, `ProspectListItemDto` |
| DB | Coords on `ProspectLocation` (not flat `Prospect`) |
| Remediation | **Done** for map display; geocode on address change deferred U-P5-008 |
| Owner decision | PRS-OD-003 |
| Regression | Map pins match geocoded fixtures |

---

### PRS-F-017 · NEGATIVE · MEDIUM · Notes model

| Field | Value |
|-------|-------|
| Category | CRM |
| Current behavior | UI structured notes; DB single `notes` string on prospect. |
| Remediation | Notes table or append-only activity JSON |
| Owner decision | PRS-OD-003 |
| Regression | Multi-note persistence test |
| Evidence | schema vs `ProspectNote` interface |

---

### PRS-F-018 · NEGATIVE · MEDIUM · Activity

| Field | Value |
|-------|-------|
| Category | Audit/history |
| Current behavior | `getActivityLog` returns `lastContactedAt` + `notes` only — not full activity stream. |
| Remediation | Activity feed API or integration with activity-log |
| Regression | API contract test for activity timeline |
| Evidence | `prospects.controller.ts` L125–129 |

---

### PRS-F-019 · NEGATIVE · MEDIUM · Controller routing

| Field | Value |
|-------|-------|
| Category | Nest routing |
| Current behavior | `POST import` registered after `GET :id` — `GET /prospects/import` would bind to `:id` (edge). |
| Evidence | `prospects.controller.ts` route order |
| Remediation | Register static paths before param routes |
| Regression | Nest route registration test |

---

### PRS-F-020 · NEGATIVE · LOW · Mock import data

| Field | Value |
|-------|-------|
| Category | Demo content |
| Current behavior | `handleImport` injects fictional Dortmund/Essen companies. |
| Remediation | Remove demo inject; use API import results |
| Dependencies | PRS-F-001, PRS-F-008 |
| Regression | Import E2E shows only CSV rows |
| Evidence | `ProspectsView.tsx` L174–177 |

---

### PRS-F-021 · NEGATIVE · LOW · Identity fiction

| Field | Value |
|-------|-------|
| Category | UX |
| Current behavior | Notes attributed to hardcoded `"Marcus Weber"`. |
| Remediation | Use authenticated user display name from session |
| Regression | Note author matches session user |
| Evidence | `ProspectsView.tsx` L139, L157 |

---

### PRS-F-022 · NEGATIVE · LOW · Priority enum

| Field | Value |
|-------|-------|
| Category | Data contract |
| Current behavior | UI omits `URGENT` present in `ProspectPriority` enum. |
| Remediation | Expose full `ProspectPriority` enum in UI |
| Regression | Contract test all enum values selectable |
| Evidence | schema vs UI select options |

---

### PRS-F-023 · NEGATIVE · LOW · Registry

| Field | Value |
|-------|-------|
| Category | Governance |
| Current behavior | Registry `NOT_STARTED` despite implementation. |
| Remediation | **Addressed in P0 PR** → `AUDIT_IN_PROGRESS` |

---

### PRS-F-024 · POSITIVE_SECURITY · Authorization

| Field | Value |
|-------|-------|
| Category | Authorization |
| Current behavior | Prospect admin routes require `MASTER_ADMIN` + MFA step-up. |
| Evidence | `prospects.controller.ts` guards; audit spec PASS |

---

### PRS-F-025 · HYPOTHESIS · Production data · Deferred PRS-DV-004

| Field | Value |
|-------|-------|
| Category | Runtime |
| Statement | Production may contain prospect rows invisible in UI. |
| Blocker | Production read-only audit **NOT_EXECUTED** (no VPS inspect this run). |

---

### PRS-F-026 · UNVERIFIED · CSV round-trip DB · Deferred PRS-DV-002

| Field | Value |
|-------|-------|
| Category | Test |
| Statement | Full CSV→API→DB round-trip in disposable Postgres. |
| Blocker | Engineering verification **in progress** via **PRS-U-P4-008** (`prospects-research-csv-roundtrip.postgres.integration.spec.ts`); remains UNVERIFIED until opt-in CI pass + independent review. |
| Partial evidence | Backend audit jest 4/4; contract analysis in `CSV_CONTRACT_AUDIT.md`; P4-008 round-trip harness (opt-in `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1`) |

---

## Areas with no additional findings

- Dedicated prospect feature flags: **none found**
- Prospect-specific background workers: **none found**
- Committed real prospect CSV assets: **none found**
- Backend AI enrichment providers: **none found**