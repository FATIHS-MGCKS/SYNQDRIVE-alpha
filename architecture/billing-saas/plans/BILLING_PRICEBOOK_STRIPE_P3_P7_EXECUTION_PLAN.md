# Billing Pricebook & Stripe — P3–P7 execution plan (candidate)

| Field | Value |
|-------|-------|
| Status | `CANDIDATE` — **not admitted** until Owner pins immutable plan SHA |
| Repository | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| Plan branch (this document) | `cursor/billing-p3-p7-execution-plan-6fb7` |
| Plan document path | `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` |
| Candidate / admitted SHA | **External only:** [`BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](BILLING_P3_P7_PLAN_ADMISSION_RECORD.md) (no self-referential commit hash in this file) |
| P2 merge baseline | `64b37875321c80af6bdd4f08f7491b64c741c1ba` (PR #2566) |
| Coordinator governance | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) — merged PR #2569 (`377412a4c0b697b7a390a82b11728d395411f24b`) |
| Canonical contracts | [`architecture/billing-saas/contracts/`](../contracts/) — **no competing authorities** |
| Production rollout | **BLOCKED** through P7; P7 stops at `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` |

This document is an **execution contract proposal** for the Cursor Projects Coordinator. It **does not** authorize implementation, merge, deploy, production access, or Stripe LIVE mutation until Owner admission updates `Status` to `ADMITTED` with a pinned 40-character SHA.

---

## 1. Plan admission record (Coordinator §2.1)

| Field | Content |
|-------|---------|
| **Repository** | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| **Plan branch** | `cursor/billing-p3-p7-execution-plan-6fb7` (until Owner admits SHA; implementation uses phase branches below) |
| **Plan document path** | `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` |
| **Approved immutable plan commit SHA** | `PENDING_OWNER_ADMISSION` — Owner pins SHA in [`BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](BILLING_P3_P7_PLAN_ADMISSION_RECORD.md); Coordinator reads plan only from that SHA |
| **Objective and scope** | Complete remaining Master Billing Pricebook + Stripe integration phases **P3–P7** per merged P1 contracts and P2 implementation, with full mandatory acceptance coverage |
| **Explicit non-goals** | P1/P2 re-litigation; IAM expansion; implicit subscription migration; production deploy; worker LIVE activation; DLQ replay; Stripe LIVE; scope outside billing-saas contracts; new competing architecture |
| **Phase dependencies** | Linear: **P3 → P4 → P5 → P6 → P7** (no dependent phase starts until predecessor **exit conditions** certified on `main`) |
| **Applicable architecture authorities** | Billing (SynqDrive SaaS) `AUDIT_IN_PROGRESS`; Master Admin FEUX; platform master plan; DSRG; compliance standard; i18n (9 locales) |
| **Acceptance criteria** | Per-phase sections + full [`MANDATORY_ACCEPTANCE_MATRIX.md`](../contracts/MANDATORY_ACCEPTANCE_MATRIX.md) rows for phases P3–P7 |
| **Mandatory verification gates** | `pricebook-publish-postgres-ci.yml`, `production-database-guard`, `fsd-p5a`, `vo5b`, module registry validator, phase Playwright/Stripe sandbox as listed per phase |
| **Owner decisions** | OWN-01…OWN-12, OD-SCHED-01 — see §2 |
| **Merge authorization** | **Proposed** per-phase matrix §11 — default **DENIED** until Owner admission sets `PENDING_OWNER_APPROVAL` → `AUTHORIZED` per PR class |
| **Production authorization boundaries** | **DENIED** for all phases; separate Owner deploy instruction required for any production mutation |

---

## 2. Preserved owner decisions and baselines

### 2.1 P2 merged baseline (immutable prerequisite)

| Artifact | Reference |
|----------|-----------|
| P2 merge SHA | `64b37875321c80af6bdd4f08f7491b64c741c1ba` |
| Evidence | [`P2_INTEGRITY_SEAL_B_2026-12-08.md`](../evidence/P2_INTEGRITY_SEAL_B_2026-12-08.md), [`P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](../evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md) |
| Disposable PG gate | 94 Jest cases (70 PostgreSQL + 24 contract) on baseline HEAD — count may **grow** with phase suites; **PR2543 7/7 and all non-boundary P2 cases must not regress** |
| P2 boundary spec | `pricebook-p2-phase-boundaries.contract.spec.ts` may be **rewritten only** in the owning phase PR (P3: counter/`cancelled_at`/delete route semantics; P5: worker registration semantics); independent reviewer must attest no unrelated P2 weakening |
| PR2543 | 7/7 permanent — **never weaken** |
| P2 protections | Session lock-before-BEGIN, payload-v2 publish facts, `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` default **off**, never-published lifecycle (D01–D03), tier gap invariant — **must not regress** |

### 2.2 P1R production-risk baseline (rollout gate)

| Classification | Binding effect |
|----------------|----------------|
| `EXPOSURE_FOUND` | [`P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md`](../evidence/P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md) |
| Confirmed exposures | Flat Stripe mapping for multi-tier version (1); lifecycle DLQ (3); primary sync DLQ (3) |
| UNKNOWN retained | Historical immutability completeness; per-replica worker activation |
| P7 requirement | Execute **disposable-PostgreSQL** P1R canonical SQL + anomaly fixtures (G07) on migrated schema; publish production **delta checklist** for Owner. Production read-only P1R reassessment runs only after explicit Owner authorization (`OD-P1R-REPLAY`) — **not** a P7 PR merge exit condition |

### 2.3 Owner decisions (incorporated — do not re-decide without Owner)

| ID | Binding source |
|----|----------------|
| OWN-01…12 | [`P1_TARGET_ARCHITECTURE_CONTRACT.md`](../contracts/P1_TARGET_ARCHITECTURE_CONTRACT.md) |
| OD-SCHED-01 | Single future published version per price book |
| F09/G08 | [`CONTRACT_PHASE_DEPENDENCIES.md`](../contracts/CONTRACT_PHASE_DEPENDENCIES.md) |

### 2.4 Canonical IAM (OWN-04) — binding for all phases

Per [`P1_TARGET_ARCHITECTURE_CONTRACT.md`](../contracts/P1_TARGET_ARCHITECTURE_CONTRACT.md) §7. **No privilege expansion.** Delegates must **not** receive pricebook write via implicit JWT claims.

| Command / surface | Roles | MFA step-up | Per-PR HTTP security |
|-------------------|-------|-------------|----------------------|
| Pricebook CRUD, publish, archive, **`CancelScheduledPriceVersion`**, **`DeleteDraftPriceVersion`** | **`MASTER_ADMIN` only** | **`MASTER_BILLING`** | Required — include **active `master-billing` delegate denied** on pricebook routes (P3-PR3 cancel; P4-PR3 delete) |
| Stripe catalog mapping / sync / **`DeactivateStripeCatalogMapping`** | `MASTER_ADMIN` **or** authorized active `master-billing` grant | **`MASTER_BILLING`** | Required (P5-PR3) |
| Subscription price assign / schedule | `MASTER_ADMIN` **or** authorized active `master-billing` grant | **`MASTER_SUBSCRIPTION`** | Required (P4) |

Incremental route tests (cancel/delete delegate denial) complement the full **IAM-MFA** matrix at P7 (S-4/OWN-04). They do **not** replace it.

### 2.5 Additional owner decisions required (before or during execution)

| ID | Topic | When needed |
|----|-------|-------------|
| **OD-PLAN-ADMIT** | Pin this plan’s immutable SHA + per-phase autonomous merge matrix | Before Coordinator executes P3 |
| **OD-P3-CUTOVER** | Authorized maintenance window / full old-mutator outage for counter migration | Before P3 production cutover (dev merge does not require) |
| **OD-P5-STRIPE-TEST** | Stripe TEST secret availability for sandbox certification | P5 CI/sandbox |
| **OD-P1R-REPLAY** | Authorize production read-only P1R delta (optional; never implied by P7 merge) | Before production release gate only |
| **OD-RELEASE-AUTH** | Production deploy + migration + worker activation | After P7 `RELEASE_READY_*` only |

---

## 3. Phase dependency graph

```mermaid
flowchart LR
  P2m[P2 merged 64b37875]
  P3[P3 Draft lifecycle]
  P4[P4 Subscription assign]
  P5[P5 Stripe parity]
  P6[P6 Frontend i18n]
  P7[P7 Certification]
  RR[RELEASE_READY_AWAITING_OWNER_AUTHORIZATION]
  P2m --> P3 --> P4 --> P5 --> P6 --> P7 --> RR
```

**Parallelism (prep only — does not satisfy exit):**

| Parallel track A | Parallel track B | Constraint |
|----------------|------------------|------------|
| P3-PR2 (FK/guards SQL) **prep branch** (no merge PR) | P3-PR1 counter on merge branch | PR2 may open for merge only after P3-PR1 exit + rebase onto `main` |
| P5 parity unit tests (mocked Stripe) on feature branch | P4 work on `main` | P5 PRs merge only after P4 phase exit certified |
| P6 i18n key scaffolding on feature branch | P5 backend on `main` | P6 merge after P5 API stable |

No dependent phase **starts merge sequencing** until predecessor **phase exit** is certified on `origin/main`.

---

## 4. Proposed PR decomposition (bounded)

| Phase | PR id | Branch prefix | Deliverable summary | Max scope |
|-------|-------|---------------|---------------------|-----------|
| P3 | P3-PR1 | `cursor/billing-p3-counter-allocator-*` | Counter table migration; init `MAX+1`; allocator in authority; no MAX+1 fallback | Migrations + PG only |
| P3 | P3-PR2 | `cursor/billing-p3-restrict-fk-guards-*` | RESTRICT FKs; normalized durable refs; delete guard triggers; reference inventory tests | G04 SQL matrix |
| P3 | P3-PR3 | `cursor/billing-p3-scheduled-cancel-*` | `cancelled_at`; `CancelScheduledPriceVersion`; predecessor restoration | WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES |
| P3 | P3-PR4 | `cursor/billing-p3-delete-admission-*` | `DeleteDraftPriceVersion` service + admission; **no HTTP route registered** (typed `PRICE_VERSION_DELETE_NOT_ENABLED` if probed via future stub); SQL/service RC-15 | Service+SQL only; no API DELETE |
| P4 | P4-PR1 | `cursor/billing-p4-assignable-*` | `assertPriceVersionAssignable`; RC-14; assignment API | PG + HTTP |
| P4 | P4-PR2 | `cursor/billing-p4-assign-outbox-*` | Transactional assignment outbox; S-6; schedule revalidation | PG integration |
| P4 | P4-PR3 | `cursor/billing-p4-safe-delete-enable-*` | Register HTTP DELETE after runtime attestation (RESTRICT FKs + guard triggers + normalized refs present); completes RC-7/RC-15/OWN-01 API evidence | OWN-01 activation |
| P5 | P5-PR1 | `cursor/billing-p5-mapping-identity-*` | Account-aware mapping identity migration; F08 targets | Schema + validators |
| P5 | P5-PR2 | `cursor/billing-p5-stripe-parity-*` | VOLUME/GRADUATED parity; charge capabilities; preview harness | Sandbox + CI |
| P5 | P5-PR3 | `cursor/billing-p5-protocol-v2-worker-*` | Protocol-v2 consumer via existing `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` (default off); idempotency; deactivation rules | No prod activation |
| P6 | P6-PR1 | `cursor/billing-p6-savedraft-ui-*` | Composite SaveDraft UI; revision/428 handling; capability negotiation | Master Admin FEUX |
| P6 | P6-PR2 | `cursor/billing-p6-tier-editor-*` | Tier editor; dirty state; duplication/deletion UX | RC-1–4 |
| P6 | P6-PR3 | `cursor/billing-p6-scheduling-stripe-*` | Schedule/cancel UX; Stripe tab; TEST/LIVE admission | S-2,S-3; OWN-06 |
| P6 | P6-PR4 | `cursor/billing-p6-i18n-playwright-*` | Nine locales; Playwright desktop Chromium, mobile Chromium, iPhone WebKit (+ optional tablet); a11y | OWN-12 |
| P7 | P7-PR1 | `cursor/billing-p7-legacy-removal-*` | Remove legacy PATCH/PUT adapters; traceability validator | LEGACY-REMOVED-P7 |
| P7 | P7-PR2 | `cursor/billing-p7-integrated-cert-*` | Full matrix evidence; IAM/MFA; release bundle attestation | Stops at RELEASE_READY |

---

## 5. Coordinator execution model

### 5.1 Resumable execution state (persist in phase evidence JSON)

```json
{
  "workstream": "BILLING-PRICEBOOK-P3-P7",
  "admittedPlanSha": "<40-char or null>",
  "p2MergeSha": "64b37875321c80af6bdd4f08f7491b64c741c1ba",
  "completedPhases": [],
  "activePhase": null,
  "openPrs": [],
  "lastVerifiedHeads": {},
  "blockers": [],
  "mandatoryGatesLastPass": {}
}
```

### 5.2 Per-PR Coordinator workflow

1. Read admitted plan SHA + full `AGENTS.md` + Coordinator doc + billing contracts for active phase.
2. Delegate implementation / tests / **independent** review (distinct subagent).
3. Per PR: `validate-module-registry.sh`; SynqDrive Code Changes/Architektur when applicable; PROGRESS_LEDGER append on phase merge.
4. Exact-HEAD CI on PR; merge only if §11 authorizes and gates green.
5. On merge: fetch `origin/main`, update execution state, start next **approved** PR/phase.

### 5.3 Independent review (mandatory)

| Phase class | Reviewer |
|-------------|----------|
| Each implementation PR | Distinct agent — no implementer self-review |
| Plan (this document) | Distinct planning reviewer — see companion evidence file |

---

## 6. Phase P3 — Draft lifecycle

### Objective

Monotonic counter-based version allocation; full commercial reference integrity (RESTRICT + durable refs + DB guards); scheduled publication cancellation with immutable `cancelled_at`; **safe delete admission implemented but HTTP DELETE disabled** until P4 completes G04+RC-14 writer certification.

### Canonical authority references

- [`DRAFT_DELETION_AND_VERSION_ALLOCATION.md`](../contracts/DRAFT_DELETION_AND_VERSION_ALLOCATION.md)
- [`COMMERCIAL_REFERENCE_INTEGRITY.md`](../contracts/COMMERCIAL_REFERENCE_INTEGRITY.md)
- [`EFFECTIVE_WINDOW_AND_SCHEDULING.md`](../contracts/EFFECTIVE_WINDOW_AND_SCHEDULING.md)
- [`DATABASE_HISTORICAL_INTEGRITY.md`](../contracts/DATABASE_HISTORICAL_INTEGRITY.md)
- [`IMPLEMENTATION_PHASES_P2_P7.md`](../contracts/IMPLEMENTATION_PHASES_P2_P7.md) §P3

### Preconditions

- P2 merged @ `64b37875321c80af6bdd4f08f7491b64c741c1ba`
- `pricebook-publish-postgres-ci` 94/94 green on `main`
- Admitted plan SHA pinned by Owner

### Dependencies

- **P2** SaveDraft authority, publish integrity, outbox payload-v2 facts (consumer still off)

### Explicit non-goals

- Enabling production DELETE route (P4)
- Subscription assignment / RC-14 closure (P4)
- Stripe consumer activation (P5)
- Frontend SaveDraft UI (P6)
- Production counter cutover without OD-P3-CUTOVER

### Bounded PR decomposition

P3-PR1 … P3-PR4 (§4)

### Affected modules

- **Core / Billing (SynqDrive SaaS)** — `pricebook-mutation-authority`, billing migrations, billing controller routes

### Acceptance criteria

**P3 proves at service + SQL level.** API-level RC-7 / RC-15 / OWN-01 / CONC-DELETE-REFERENCE complete at **P4-PR3** (see §7).

| Case / row | Authority | Gate |
|------------|-----------|------|
| RC-10 | RC-10 | PG CI |
| RC-15 (SQL/service) | RC-15/G04 | PG CI — REF-SUB through REF-COMMAND detailed rows |
| OWN-02 | OWN-02/F09 | VERSION-NON-REUSE, COUNTER-NEW-BOOK |
| F04 | F04 | HIST-TIER, HIST-PARENT, trigger/FK matrix |
| F07 | F07/G02 | WINDOW-BOUNDARIES + PR2543 7/7 preserved |
| G02 | G02/OD-SCHED-01 | WINDOW-SINGLE-FUTURE, WINDOW-IMMEDIATE-WITH-FUTURE |
| WINDOW-CANCEL, WINDOW-CANCEL-MARKER | G02/G07 | PG CI — `SCHEDULED_PRICE_CANCELLATION_UNSAFE` (409); no external mapping deactivation |
| CONC-PUBLISH-DELETE, CONC-DELETE-REFERENCE (SQL) | F04/G04 | PG CI |
| ROLLBACK-DUPLICATE (counter step) | F02/OWN-11 | PG CI |
| COUNTER-CUTOVER | G08 | P3: disposable PG CI `PASS`; production leg = **release checklist only** (§15.1) |
| F09 (static) | F09 | contract validator — phase deps unchanged |
| Archive admission = delete admission | F09/OWN-01 | `ArchiveDraftVersion` full matrix, not `usageCount` |

### Mandatory verification gates

- `pricebook-publish-postgres-ci.yml` (expanded P3 suites)
- `production-database-guard`
- `validate-module-registry.sh`
- Bounded typecheck CI

### Database migrations

1. `billing_price_book_version_counters` + backfill `next = MAX(version_number)+1`; **forward-only** (no re-enable MAX+1 allocators)
2. RESTRICT FK migration for all commercial version/tier references (inventory in COMMERCIAL_REFERENCE_INTEGRITY)
3. Normalized command/outbox/delivery guard references + **backfill** for unresolved rows (including P2 payload-v2 publish events)
4. Delete guard functions/triggers; `cancelled_at` + cancellation invariant extension
5. Writer changes: every command/outbox/delivery writer creates normalized RESTRICT ref in same tx; terminal resolution releases it

### Security and regression cases

- **Allocator writers:** replace both `MAX+1` sites in `pricebook-mutation-authority.service.ts` (CreateDraft, Duplicate); `CreatePriceBook` inserts counter `next_version_number=1` atomically
- **Delete path:** pricebook lock → version `FOR UPDATE` → reference admission → DELETE; audit `PRICE_VERSION_DRAFT_DELETED` with before-snapshot; uses P2 750 ms authority envelope
- **HTTP DELETE:** route **not registered** in P3; contract test asserts no `@Delete` price-version handler (boundary spec update in P3-PR4 only)
- Direct SQL DELETE/UPDATE on referenced drafts → reject
- Counter: missing row → `PRICE_VERSION_COUNTER_NOT_INITIALIZED` (no on-demand row creation)
- **`CancelScheduledPriceVersion` (P3-PR3):** `MASTER_ADMIN` only + `MASTER_BILLING` MFA; HTTP spec asserts **delegate with `master-billing` grant denied** (403) — extend `pricebook-p2-iam-mfa.http-security` pattern
- **`DeleteDraftPriceVersion` (P4-PR3 when route enabled):** `MASTER_ADMIN` only + `MASTER_BILLING` MFA; same delegate-denial tests
- **Preserve P2** never-published lifecycle + tier gap tests

### Independent review requirements

- Reviewer verifies DELETE route **disabled** and no RESTRICT migration partial deploy
- Reviewer confirms counter cutover doc matches CONTRACT_PHASE_DEPENDENCIES

### Architecture governance requirements

- Update `architecture/billing-saas/*` change record + evidence per substantive PR
- Append `PROGRESS_LEDGER.md` row per merged phase PR
- `ARCHITECTURE_GOVERNANCE` block each PR

### Merge authorization field

`P3-*`: **PENDING_OWNER_APPROVAL** (proposed autonomous merge after CI + independent PASS)

### Phase exit conditions

- All **P3-tier** matrix rows in §17 appendix **PASS** at service/SQL level on `main` with recorded SHAs
- P3-PR4 merged with **no HTTP DELETE route** registered
- Counter allocator active in code; **production cutover** not claimed without OD-P3-CUTOVER + COUNTER-CUTOVER release rehearsal

---

## 7. Phase P4 — Subscription assignment

### Objective

Canonical assignable price-version authority; subscription and item assignment with transactional outbox; scheduled execution revalidation; **enable safe DELETE** only after G04 and RC-14 writer admission certified.

### Canonical authority references

- [`SUBSCRIPTION_PRICE_ASSIGNMENT.md`](../contracts/SUBSCRIPTION_PRICE_ASSIGNMENT.md)
- [`COMMERCIAL_REFERENCE_INTEGRITY.md`](../contracts/COMMERCIAL_REFERENCE_INTEGRITY.md)

### Preconditions

- P3 exit certified on `main`

### Dependencies

- P3 DB guards and reference normalization

### Explicit non-goals

- Stripe catalog sync (P5)
- Changing existing subscription prices without explicit assignment command (OWN-10)

### Bounded PR decomposition

P4-PR1 … P4-PR3 (§4)

### Affected modules

- Billing SaaS; touches subscription tables (Core); **no Rental business-logic coupling**

### Acceptance criteria

| Case / row | Authority | Gate |
|------------|-----------|------|
| RC-14 | RC-14 | PG + HTTP — `assertPriceVersionAssignable` on every assignment path (immediate, scheduled execution, plan/fleet) |
| S-6 | S-6 | PG — schedule/execute outbox; `SCHEDULED_ASSIGNMENT_STALE` → command FAILED, no silent skip |
| OWN-10 | OWN-10 | Publish does not migrate subscription items |
| ROLLBACK-AUDIT-OUTBOX | F03 | PG |
| CONC-DELETE-REFERENCE | RC-15/G04 | PG with concurrent writers |
| RC-7, RC-15, OWN-01 (API) | RC-7/RC-15/OWN-01 | **P4-PR3** — HTTP DELETE enabled + Playwright/API negative matrix |
| IAM (assign/schedule only) | OWN-04 | `MASTER_ADMIN` or authorized `master-billing` + **`MASTER_SUBSCRIPTION`** MFA on assign/schedule routes only — pricebook remains §2.4 |

### Mandatory verification gates

- P3 gates + VO-5B (registry/billing PostgreSQL)
- New P4 disposable PG suite in pricebook CI workflow

### Database migrations

- As needed for assignment outbox normalization (additive only); no FK weakening

### Security and regression cases

- Each new/modified route ships HTTP security spec in same PR (IAM/MFA pattern from P2)
- **P4-PR3 runtime attestation:** application fails closed at startup if RESTRICT FKs, delete guards, or normalized-ref machinery not present (prevents mixed-replica premature enablement)

### Independent review requirements

- Confirm HTTP DELETE registered **only** in P4-PR3 after G04+RC-14 + attestation gate

### Architecture governance requirements

- Same as P3

### Merge authorization field

`P4-*`: **PENDING_OWNER_APPROVAL**

### Phase exit conditions

- RC-14 closed; safe delete route **enabled** with full admission
- Assignment outbox proven in PG integration tests

---

## 8. Phase P5 — Stripe

### Objective

Full VOLUME and GRADUATED parity; account-aware mapping; TEST/LIVE alignment; protocol-v2 consumer; idempotency; safe deactivation; **worker production activation blocked** until separate authorization.

### Canonical authority references

- [`STRIPE_PRICE_PARITY.md`](../contracts/STRIPE_PRICE_PARITY.md)
- [`STRIPE_SYNCHRONIZATION_LIFECYCLE.md`](../contracts/STRIPE_SYNCHRONIZATION_LIFECYCLE.md)
- [`STRIPE_HISTORICAL_MAPPING_AND_READINESS.md`](../contracts/STRIPE_HISTORICAL_MAPPING_AND_READINESS.md)

### Preconditions

- P4 exit on `main`
- P2 payload-v2 publish facts present
- Legacy v1 consumers drained in **certification** environments (WORKER-PROTOCOL tests)

### Dependencies

- P4 assignment boundary (no implicit migration)

### Explicit non-goals

- Stripe LIVE mutations
- Production worker enablement
- DLQ replay in production
- Implicit subscription migration on mapping change

### Bounded PR decomposition

P5-PR1 … P5-PR3 (§4)

### Affected modules

- Billing SaaS; Stripe workers; catalog mapping tables

### Acceptance criteria

| Case / row | Authority | Gate |
|------------|-----------|------|
| S-1, S-5, S-8, S-9 | S-* | CI/sandbox |
| S-7 | S-7 | PG publish rollback + worker test (payload-v2 + consumer gate) |
| OWN-03, OWN-06, OWN-07, OWN-09 | OWN-* | CI/sandbox |
| OWN-08 | OWN-08 | Resolver/orchestrator contract — local version/tiers remain authority |
| G05 | G05 | Mode/account/intent replay matrix |
| F05, F06, F08 | F05/F06/F08 | STRIPE-BASE-PARITY through STRIPE-PROVIDER-DRIFT detailed rows |
| WORKER-PROTOCOL | G08/F08 | v1 drained; v2 only after gate; reuse existing env flag |
| Assignment ∩ readiness | P4+P5 | New assignment requires SYNCED + parity + mode/account match |

**P5 specifics:** replace legacy stale ARCHIVED auto-disable scanner behavior; historic mapping backfill — no guessed account (`NONE/UNVERIFIED`); read-model flags `INTERNAL_PUBLISHED`, `CATALOG_SYNC_READY`, `SUBSCRIPTION_STRIPE_ALIGNED`; orchestrator fail-closed skip audited.

### Mandatory verification gates

- Stripe **TEST** only: dedicated `STRIPE_TEST_SECRET_KEY` (or equivalent); CI pre-flight rejects `sk_live_*`, requires `sk_test_*`, verifies account/mode (S-9); **no secret on fork PRs**; missing secret ⇒ sandbox rows **not PASS** (not skipped-green)
- `pricebook-publish-postgres-ci` + production DB guard
- Dedicated P5 workflow or extended billing CI (additive)
- Test that no deploy script / workflow / `.env.example` sets `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED=true`

### Database migrations

- Account-aware `billing_stripe_catalog_mappings` identity uniqueness
- Immutable provider target fields per F08

### Security and regression cases

- Mode/account mismatch → no dispatch
- Referenced mapping deactivation rejected
- Provider drift → fail closed

### Independent review requirements

- Reviewer confirms feature flag default **OFF** and no deploy script arms worker

### Architecture governance requirements

- Same as P3; document sandbox-only certification strategy in evidence

### Merge authorization field

`P5-*`: **PENDING_OWNER_APPROVAL**

### Phase exit conditions

- Sandbox certification strategy executed in CI with recorded SHAs
- Consumer code merged with **production activation gate OFF**
- P1R flat-mapping class of issues addressed in **plan** for P7 (remediation may require separate Owner scope)

---

## 9. Phase P6 — Frontend

### Objective

Master Admin billing UI: composite SaveDraft only; tier editor; dirty-state; duplication/deletion; scheduling/cancel (F07 UX); Stripe status/actions; capability negotiation (including delete-enabled advertisement); FEUX + **nine locales**; Playwright on **desktop Chromium, mobile Chromium, iPhone WebKit** (+ optional tablet).

### Canonical authority references

- [`FRONTEND_AND_I18N_TARGET.md`](../contracts/FRONTEND_AND_I18N_TARGET.md)
- [`SAVE_DRAFT_AND_DUPLICATION.md`](../contracts/SAVE_DRAFT_AND_DUPLICATION.md)
- FEUX: `architecture/frontend-ui-ux/products/master-admin/`

### Preconditions

- P5 API stable on `main` (consumer may remain off)
- P2 SaveDraft backend certified

### Dependencies

- P3–P5 backend behaviors for routes surfaced in UI

### Explicit non-goals

- Rental product surfaces
- Legacy PATCH/PUT UI paths (forbidden — composite only)
- Production deploy bundle (P7)

### Bounded PR decomposition

P6-PR1 … P6-PR4 (§4)

### Affected modules

- Master Admin frontend; platform i18n dictionaries

### Acceptance criteria

| Row | Evidence |
|-----|----------|
| RC-1, RC-2, RC-3, RC-4, RC-5, RC-6, RC-7 | RC-* | Playwright per matrix |
| S-2, S-3 | S-2/S-3 | Playwright TEST runtime; DRAFT mapping disabled |
| OWN-11, OWN-12 | OWN-11/OWN-12 | Composite SaveDraft; `i18n:check` nine locales |
| F07 | F07 | Scheduling UX (supersedes IMPLEMENTATION_PHASES shorthand) |
| UI-A11Y, UI-VIEWPORTS, UI-DIRTY | F10 | Playwright CI |
| I18N-9 | OWN-12/F10 | All nine locales on critical flows |
| LEGACY-REVISION | G08/F02 | Capability matrix — no sequential fallback |

### Mandatory verification gates

- `npm run i18n:check`
- Playwright billing pricebook suite (new or extended)
- FEUX graph validators where touched

### Database migrations

- None expected (frontend phase)

### Security and regression cases

- 428 `DRAFT_REVISION_REQUIRED` UX
- Cross-mode action denial in UI

### Independent review requirements

- FEUX-aligned reviewer for visual/accessibility

### Architecture governance requirements

- FEUX + billing evidence; i18n: all 9 locales for new keys

### Merge authorization field

`P6-*`: **PENDING_OWNER_APPROVAL**

### Phase exit conditions

- Playwright green on PR HEAD recorded in evidence
- No hardcoded user-visible strings

---

## 10. Phase P7 — Final certification

### Objective

Close mandatory acceptance matrix; integrated PG/HTTP/IAM/Playwright; Stripe sandbox verification; remove legacy mutators; migration/compatibility inventory; P1R closure **requirements** documented; release bundle + gateway barrier + worker activation **gates** documented; post-deploy verification + forward-fix strategy.

### Canonical authority references

- [`MANDATORY_ACCEPTANCE_MATRIX.md`](../contracts/MANDATORY_ACCEPTANCE_MATRIX.md) (full)
- [`PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md`](../contracts/PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md)
- DSRG deploy authorization docs

### Preconditions

- P6 exit on `main`

### Dependencies

- P3–P6 all exit conditions met

### Explicit non-goals

- Executing production deploy
- Arming production workers without OD-RELEASE-AUTH
- Claiming `PRODUCTION_VERIFIED` or certification compliance

### Bounded PR decomposition

P7-PR1 … P7-PR2 (§4)

### Affected modules

- Billing backend routes; validators; docs; CI harnesses

### Acceptance criteria

| Row | Evidence |
|-----|----------|
| F10/G06 TRACEABILITY | One record per matrix row |
| LEGACY-REMOVED-P7 | Route probes |
| IAM-MFA | S-4/OWN-04 full matrix |
| EXACT-SHA | Release gate artifact |
| P1R-SCHEMA, P1R-CLASSIFICATION | G07 | Disposable PG migrated schema + fixtures; classification artifact |
| Production delta checklist | — | `PENDING_OWNER_AUTHORIZATION` for production read-only leg |
| CUTOVER-503, G01, G08 | release | Release rehearsal **documented** — not executed in P7 PRs |

### Mandatory verification gates

- Entire critical CI aggregate on release candidate SHA
- Traceability machine validator (new P7 job)

### Database migrations

- Inventory only — no new semantics unless gap found (requires Owner Decision)

### Security and regression cases

- Full IAM/MFA negative matrix
- Full old-mutator outage + gateway barrier test plan

### Independent review requirements

- Security review subagent on legacy removal + IAM matrix

### Architecture governance requirements

- Final billing authority promotion review (registry status change only with Owner + standard gates)
- PROGRESS_LEDGER P7 completion row

### Merge authorization field

`P7-*`: **PENDING_OWNER_APPROVAL**

### Phase exit conditions

**Stop at:** `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`

Deliverables:

1. Signed acceptance matrix (machine + human index)
2. Compatible frontend/backend **release bundle** SHA pair documented
3. Production delta assessment checklist (P1R UNKNOWN/exposure items) — production execution **PENDING_OWNER_AUTHORIZATION**
4. Worker protocol activation checklist (gates only — not executed)
5. Post-deployment verification plan + forward-fix runbook pointer

---

## 11. Proposed merge authorization matrix

| PR class | Autonomous merge | Condition |
|----------|------------------|-----------|
| P3-PR* | **PENDING_OWNER_APPROVAL** | Admitted plan SHA + phase P3 authorized + CI + independent PASS |
| P4-PR* | **PENDING_OWNER_APPROVAL** | P3 exit + same |
| P5-PR* | **PENDING_OWNER_APPROVAL** | P4 exit + same |
| P6-PR* | **PENDING_OWNER_APPROVAL** | P5 exit + same |
| P7-PR* | **PENDING_OWNER_APPROVAL** | P6 exit + same |
| This plan PR | **DENIED** for Coordinator | Owner merge only |
| Governance amendments | **DENIED** | Coordinator §13.1 |

**This planning assignment grants no merge authority.**

---

## 12. Production boundaries (binding)

| Action | Status |
|--------|--------|
| Production SSH / VPS mutation | **DENIED** |
| Production migration | **DENIED** |
| Production deployment | **DENIED** |
| Stripe LIVE API | **DENIED** |
| Production worker activation | **DENIED** |
| Production DLQ replay | **DENIED** |
| Stripe TEST sandbox in CI | **Allowed** with `OD-P5-STRIPE-TEST`; dedicated test secret + `sk_test_*` pre-flight (§8); LIVE keys **rejected** |
| Authorized P1R read-only production assessment | **Separate Owner authorization** only |

---

## 13. Mandatory acceptance coverage

Explicit per-phase row ownership (no wildcards). P7 traceability validator must emit `{caseId, authorityClause, phase, executableOrGovernanceCheck, expected, gate, result, artifactUri, testedCommitSha}` for **every** row below plus all RC/S/OWN/F/G top-level rows assigned to P3–P7 in [`MANDATORY_ACCEPTANCE_MATRIX.md`](../contracts/MANDATORY_ACCEPTANCE_MATRIX.md).

See **§17 appendix** for the authoritative caseId list. Summary (shorthand below is navigational only and never satisfies a row):

| Phase | Primary closure |
|-------|-----------------|
| P3 | COUNTER-*, REF-*, WINDOW-*, F04/F07/F09 (partial), HIST-TIER/PARENT, ROLLBACK-DUPLICATE, RC-10, RC-15 (SQL) |
| P4 | RC-14, S-6, RC-7/RC-15/OWN-01 (API), CONC-DELETE-REFERENCE, ROLLBACK-AUDIT-OUTBOX |
| P5 | STRIPE-*, S-1/5/7/8/9, OWN-03/06/07/08/09, F05/F06/F08, G05, WORKER-PROTOCOL |
| P6 | RC-1…7, S-2/3, OWN-11/12, F07, UI-*, I18N-9, LEGACY-REVISION |
| P7 | TRACEABILITY, EXACT-SHA, LEGACY-REMOVED-P7, IAM-MFA, P1R-SCHEMA/CLASSIFICATION, G06, G08 (release docs) |

---

## 14. P1 contract coverage index

| Contract file | Phases |
|---------------|--------|
| P1_TARGET_ARCHITECTURE | all |
| PRICE_VERSION_LIFECYCLE_AND_COMMANDS | P3,P4,P6 |
| SAVE_DRAFT_AND_DUPLICATION | P2,P6,P7 |
| DRAFT_DELETION_AND_VERSION_ALLOCATION | P3,P4 |
| COMMERCIAL_REFERENCE_INTEGRITY | P3,P4,P5 |
| EFFECTIVE_WINDOW_AND_SCHEDULING | P3,P6 |
| SUBSCRIPTION_PRICE_ASSIGNMENT | P4 |
| STRIPE_* (3 docs) | P5,P6,P7 |
| FRONTEND_AND_I18N_TARGET | P6 |
| TRANSACTION_LOCKING_AND_CONCURRENCY | preserve P2 |
| DATABASE_HISTORICAL_INTEGRITY | P3,P7 |
| IMPLEMENTATION_PHASES_P2_P7 | all |
| CONTRACT_PHASE_DEPENDENCIES | all |
| MANDATORY_ACCEPTANCE_MATRIX | P7 |
| P0_FINDING_RESOLUTION_MATRIX | closure tracking P3–P7 |

---

## 15. Plan immutability after admission

1. Owner records **40-character SHA** in [`BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](BILLING_P3_P7_PLAN_ADMISSION_RECORD.md) — not inside this plan body.
2. Scope changes require new Owner Decision + new admitted plan SHA.
3. Coordinator reads plan from admitted SHA only.
4. Implementation PRs reference `PLAN_SHA` in evidence closeouts (Coordinator §14.1 template).

### 15.1 Development certification vs production release evidence

| Evidence class | When `result=PASS` is valid | Examples |
|----------------|----------------------------|----------|
| **Development CI** | Executable gate green on verified PR/`main` HEAD | PG CI, Playwright, sandbox STRIPE-* with `sk_test_*` |
| **Release rehearsal / production gate** | Owner-authorized rehearsal or deploy record only — **never** from merge alone | `CUTOVER-503`, `G01` full-outage, `COUNTER-CUTOVER` production leg, `EXACT-SHA` deploy, `P1R-CLASSIFICATION` production leg |
| **Checklist** | Documented in P7 artifacts with status `CHECKLIST_PENDING` — **not** `PASS` | Production delta checklist, worker activation checklist |

---

## 16. Companion artifacts

| Artifact | Path |
|----------|------|
| Independent plan review | `architecture/billing-saas/plans/evidence/BILLING_P3_P7_PLAN_INDEPENDENT_REVIEW_2026-12-09.md` |
| Final independent plan review (A03) | `architecture/billing-saas/plans/evidence/BILLING_P3_P7_PLAN_FINAL_INDEPENDENT_REVIEW_2026-12-09.md` |
| Acceptance matrix reconciliation | `architecture/billing-saas/plans/evidence/BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md` |
| Execution state (runtime) | Created by Coordinator on admission — not in git until phase starts |

---

## 17. Appendix — explicit mandatory caseIds by phase

Each row must reach `result=PASS` in phase evidence (or P7 traceability). `release` rows are checklist-only until Owner deploy authorization.

### P3

| caseId | Primary PR | Notes |
|--------|------------|-------|
| VERSION-NON-REUSE, COUNTER-NEW-BOOK, COUNTER-CUTOVER (design) | P3-PR1 | COUNTER-CUTOVER release half = rehearsal doc |
| REF-SUB, REF-ITEM-V, REF-ITEM-T, REF-USAGE-V, REF-USAGE-T, REF-OVERRIDE, REF-MAPPING | P3-PR2 | Direct SQL |
| REF-OUTBOX-PARENT, REF-OUTBOX-DELIVERY, REF-COMMAND | P3-PR2 | Writers + backfill |
| HIST-TIER, HIST-PARENT | P3-PR2 | With P2 regressions |
| WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES | P3-PR3 | |
| CONC-PUBLISH-DELETE, CONC-DELETE-REFERENCE | P3-PR2/PR4 | SQL/service |
| ROLLBACK-DUPLICATE | P3-PR1 | Counter fault |
| RC-10 | P3-PR1 | |
| OWN-02 | P3-PR1 | Via VERSION-NON-REUSE + COUNTER-NEW-BOOK |
| RC-15 | P3-PR2/PR4 | SQL/service only |
| OWN-01 | P3-PR4 | SQL/service only; API leg P4-PR3 |
| F04, F07, F09 (validator) | P3-PR2/PR3 | |
| G02 | P3-PR3 | WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES (+ P2 WINDOW-SINGLE-FUTURE, WINDOW-IMMEDIATE-WITH-FUTURE regression) |

### P4

| caseId | Primary PR |
|--------|------------|
| RC-14 | P4-PR1 |
| S-6, F03, ROLLBACK-AUDIT-OUTBOX | P4-PR2 |
| RC-7, RC-15, OWN-01, CONC-DELETE-REFERENCE | P4-PR3 |
| OWN-10 | P4-PR1 |

### P5

| caseId | Primary PR |
|--------|------------|
| STRIPE-BASE-PARITY, STRIPE-NULL-ZERO, STRIPE-RICH-PARITY, STRIPE-UNSUPPORTED, STRIPE-PROVIDER-DRIFT | P5-PR2 |
| STRIPE-CONT, STRIPE-DIRECT-SUB-REF, STRIPE-STALE-SCANNER, STRIPE-ISO | P5-PR2/PR3 |
| S-1, S-5, S-7, S-8, S-9 | P5-PR2/PR3 |
| OWN-03, OWN-06, OWN-07, OWN-08, OWN-09 | P5-PR2/PR3 |
| F05, F06, F08, G05, WORKER-PROTOCOL | P5-PR3 |

**DeactivateStripeCatalogMapping / Stripe mapping ops:** `MASTER_ADMIN` or authorized `master-billing` + **`MASTER_BILLING`** MFA — HTTP security in P5-PR3.

### P6

| caseId | Primary PR |
|--------|------------|
| RC-1, RC-2, RC-3, RC-4, RC-5, RC-6, RC-7 | P6-PR1…PR3 |
| S-2, S-3 | P6-PR3 |
| OWN-11, OWN-12, F07 | P6-PR1…PR3 |
| UI-A11Y, UI-VIEWPORTS, UI-DIRTY, I18N-9, LEGACY-REVISION | P6-PR4 |

### P7

| caseId | Primary PR |
|--------|------------|
| TRACEABILITY, F10, G06, EXACT-SHA, LEGACY-REMOVED-P7 | P7-PR1/PR2 |
| IAM-MFA, S-4, OWN-04 | P7-PR2 |
| P1R-SCHEMA, P1R-CLASSIFICATION, G07 | P7-PR2 (disposable PG); production leg `CHECKLIST_PENDING` |
| G08 (release), CUTOVER-503, G01, COUNTER-CUTOVER (production leg), WORKER-PROTOCOL (release leg), LEGACY-REVISION (release leg) | P7-PR2 docs — release checklist only (§15.1) |
| PR2543-7 | preserved every phase |

---

## 18. F09 / G04 / G08 — explicit phase ownership (no wildcards)

| Authority | Matrix phase | Owning implementation phases | Mandatory gate | Evidence type |
|-----------|--------------|-------------------------------|----------------|---------------|
| **F09** | P2–P6 | Every phase PR + P7 validator hardening | `contract/static phase dependency validator` (CI) | **Development CI PASS** each merge; P7 TRACEABILITY includes F09 row |
| **G04** | P3/P4 | P3-PR2 (FK/triggers/refs), P4-PR3 (concurrent writers) | All `REF-*` + `CONC-DELETE-REFERENCE` + `STRIPE-DIRECT-SUB-REF` disposable PG | **Development CI PASS** |
| **G08** | P2–P6 / release | P3 `COUNTER-CUTOVER` disposable leg; P2/P5 `WORKER-PROTOCOL`; P6 `LEGACY-REVISION`; release rows | PG/contract CI for dev legs; `release rehearsal gate` for production legs | Dev: **CI PASS**; release: **CHECKLIST** or rehearsal attestation only (§15.1) |

**G04** top-level row closure requires every detailed `REF-*` caseId in §17 plus concurrent delete/reference cases — not a single aggregate test.

**F09** must fail if plan/contract phase dependencies contradict (e.g. DELETE enabled before G04, worker ON before P5 gate).

**G08** `LEGACY-REMOVED-P7` is P7 development CI; `CUTOVER-503` / `G01` / production `COUNTER-CUTOVER` are **never** recorded as executed PASS in P3–P7 merge evidence.