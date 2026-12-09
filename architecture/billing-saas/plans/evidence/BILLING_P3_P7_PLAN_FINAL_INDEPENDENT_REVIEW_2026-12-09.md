# Final independent plan review (A03) — Billing Pricebook & Stripe P3–P7

| Field | Value |
|-------|-------|
| Reviewed artifact | `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` |
| Plan PR | [#2571](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2571), branch `cursor/billing-p3-p7-execution-plan-6fb7` |
| **Reviewed plan commit SHA** | `c697629daacb040faaab49154f70ed86e821dae8` |
| **Plan content SHA-256** | `a2bd0e7ef5361fc1b79add1b14d063ff10b53120eb6c42c05caa8e9ca0254464` (recorded in [`../BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](../BILLING_P3_P7_PLAN_ADMISSION_RECORD.md); verified with `sha256sum` at that commit) |
| Entry candidate (A01–A02 author) | `5b837e4eb21d4faee6acfd2f9dea859864718e18`, content SHA-256 `8cb7d80b879344499fae263261a493bf01deecf09e2837bbec07f8be16a5d445` (hash re-verified: matched the admission record at entry) |
| Reviewer role | Independent final reviewer. Did not author the plan or the A01–A02 corrections |
| Review date | 2026-12-09 |
| Inputs | Plan; admission record; `MANDATORY_ACCEPTANCE_MATRIX.md` (all 55 top-level + 52 detailed rows); prior review `BILLING_P3_P7_PLAN_INDEPENDENT_REVIEW_2026-12-09.md`; `P1_TARGET_ARCHITECTURE_CONTRACT.md` §1/§7; `PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md` command/role table |
| Code spot-check (read-only) | `billing.controller.ts` (class-level `@RequireMasterAdminMfa(MASTER_BILLING)`, pricebook `@Roles('MASTER_ADMIN')`, Stripe routes `@RequireMasterBilling()`); `master-subscription.controller.ts` (`@RequireMasterBilling()` + `MASTER_SUBSCRIPTION` MFA) |
| Product code changed | None |
| Plan changes by this reviewer | Doc-only mechanical caseId reconciliation in §4, §13 header, §16, §17 (commit `c697629d`), plus the admission record candidate update. See "A03 mechanical fixes" |

## VERDICT: PASS

**Entry state at `5b837e4e`:** HOLD on one mechanical finding (H1 below). The §17 appendix covered several matrix rows only through a range, a wildcard, an authority column, or prose, which conflicts with the matrix rule "no range or wildcard satisfies another row".

**After A03 at `c697629d`:** H1 is closed by doc-only appendix enumeration, with no semantic change to phases, gates, IAM, or boundaries. All 89 in-scope matrix rows are explicitly mapped (see [`BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md`](BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md)). No blocking findings remain.

This verdict covers plan admission readiness only. It does not authorize implementation, merge, deploy, production access, or Stripe LIVE. Admission still requires `OD-PLAN-ADMIT` (Owner pins the 40-character SHA).

---

## Blocking findings

| ID | Finding | Status |
|----|---------|--------|
| H1 | §17 used `RC-1 … RC-7` (range) and `G02 rows (WINDOW-*)` (wildcard). The top-level rows OWN-01 (P3 SQL leg), OWN-02, F03, S-4, OWN-04, F10 and G07 were only implied through authority columns or prose. The release legs of WORKER-PROTOCOL, LEGACY-REVISION and COUNTER-CUTOVER were only implied by the §18 phrase "release rows". §4 P6-PR4 still said "desktop/tablet/mobile", which contradicts UI-VIEWPORTS and §9. | **CLOSED** by A03 mechanical edits (`c697629d`) |

No other blocking findings.

## A03 mechanical fixes (doc-only, `c697629d`)

| Plan location | Change |
|---------------|--------|
| §4 P3-PR3 scope | `WINDOW-CANCEL*` → `WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES` |
| §4 P6-PR4 | Viewports aligned to matrix: desktop Chromium, mobile Chromium, iPhone WebKit (+ optional tablet); a11y |
| §13 | Summary labeled navigational-only; shorthand never satisfies a row |
| §16 | Companion artifacts list this review and the reconciliation |
| §17 P3 | Added explicit `OWN-02` (P3-PR1), `OWN-01` SQL/service (P3-PR4), and `G02` with named WINDOW caseIds |
| §17 P4 | Added `F03` to the P4-PR2 row |
| §17 P6 | `RC-1 … RC-7` enumerated individually |
| §17 P7 | Added `F10`, `S-4`, `OWN-04`, `G07`, and explicit release legs `COUNTER-CUTOVER` (production), `WORKER-PROTOCOL`, `LEGACY-REVISION` as release-checklist only |

The admission record now carries candidate `c697629d…` with content SHA-256 `a2bd0e7e…`. The superseded `5b837e4e…` / `8cb7d80b…` pair is kept in an append-only candidate-history table.

---

## Verification results

### A01 — Canonical IAM (OWN-04): **PASS**

| Requirement | Plan location | Matches P1 §7 / code |
|-------------|---------------|----------------------|
| `CancelScheduledPriceVersion`: `MASTER_ADMIN` only + `MASTER_BILLING` MFA | §2.4; §6 security (P3-PR3) | Yes. P1 §7 pricebook surface; lifecycle table marks pricebook commands `MASTER_ADMIN`; delegate limited to "Stripe + subscription ops only" |
| `DeleteDraftPriceVersion`: `MASTER_ADMIN` only + `MASTER_BILLING` MFA | §2.4; §6 security (P4-PR3) | Yes. P1 §7 "delete draft"; lifecycle table L24 |
| Delegate-denial tests (active `master-billing` grant → 403) on cancel and delete | §2.4; §6 bullets (P3-PR3, P4-PR3) | Yes. Extends the `pricebook-p2-iam-mfa.http-security` pattern |
| Stripe catalog mapping / sync / `DeactivateStripeCatalogMapping`: `MASTER_ADMIN` or `master-billing` + `MASTER_BILLING` MFA | §2.4; §17 P5 note (P5-PR3) | Yes. P1 §7 row 2; code `@RequireMasterBilling()` under the class `MASTER_BILLING` MFA |
| Subscription assign / schedule: `MASTER_ADMIN` or `master-billing` + `MASTER_SUBSCRIPTION` MFA | §2.4; §7 IAM row | Yes. P1 §7 row 3; `master-subscription.controller.ts` |
| Incremental tests do not replace the P7 IAM-MFA matrix | §2.4 closing sentence; §17 P7 | Yes |
| The superseded "P4: still MASTER_ADMIN only" text is gone | Grep of plan | Yes |

Note: P1 §7 does not list `CancelScheduledPriceVersion` or `DeactivateStripeCatalogMapping` by name. The plan binds each to the surface it belongs to (pricebook mutation and Stripe catalog, respectively). This is the narrowest reading consistent with OWN-04 "no IAM expansion", so it is not a finding. The Owner implicitly confirms it at `OD-PLAN-ADMIT`.

### A02 — No self-referential SHA; external admission record: **PASS**

- The plan header and §1 point to the admission record. The plan contains no 40-character hash of itself; the only 40-character hashes are the P2 baseline `64b37875…` and the coordinator merge `377412a4…`. The old `__FILLED_ON_COMMIT__` placeholder is absent.
- The admission record holds the candidate commit SHA, the plan content SHA-256, the P2 baseline, `Owner admitted plan SHA = PENDING`, and the Owner checklist.
- Verified the hash at entry: `git show 5b837e4e:<plan> | sha256sum` = `8cb7d80b…a5d445`, which matched the record. After A03, `sha256sum` at `c697629d` = `a2bd0e7e…254464`, now recorded.

### B1–B6 closure (prior review): **PASS**

| Finding | Status | Evidence in plan |
|---------|--------|------------------|
| B1 matrix coverage / wildcards | **CLOSED** (completed by A03 H1) | §6–§10 tables, §17 appendix, §18, reconciliation 89/89 |
| B2 IAM contradiction and new-route IAM | **CLOSED** | §2.4, §6 security bullets, §7 IAM row and "each new/modified route ships HTTP security spec" |
| B3 reference-integrity writers / backfill / archive / lock order / allocator sites / typed errors | **CLOSED** (residual R3) | §6 migrations 1–5; security bullets (both MAX+1 sites, `CreatePriceBook` counter=1, `PRICE_VERSION_COUNTER_NOT_INITIALIZED`, lock order, `PRICE_VERSION_DRAFT_DELETED`); `SCHEDULED_PRICE_CANCELLATION_UNSAFE`; archive = delete admission |
| B4 DELETE-disabled mechanism and phase accounting | **CLOSED** (residuals R1, R2) | §4 P3-PR4 "no HTTP route registered"; §6 "P3 proves at service + SQL level"; §7 API leg + P4-PR3 fail-closed runtime attestation; §2.1 boundary-spec rewrite rule |
| B5 P1R production delta vs production-DENIED | **CLOSED** | §2.2, §2.5 `OD-P1R-REPLAY`, §10 acceptance + deliverable 3 `PENDING_OWNER_AUTHORIZATION`, §12 |
| B6 Stripe TEST fail-closed guard | **CLOSED** | §8 gates (dedicated test secret, `sk_test_*` required, `sk_live_*` rejected, account/mode check, no fork secrets, missing secret ⇒ not PASS); §12 |

### Exact caseId reconciliation: **PASS**

All 89 in-scope rows are mapped individually in §17/§18 (44 top-level + 45 detailed), with 0 gaps and no wildcard-only coverage. The 18 P2-only rows are listed as out of scope and covered by the preserved regression baseline. The full table is in [`BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md`](BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md).

One deliberate phase shift is recorded there: the RC-7 / OWN-01 / RC-15 API legs move from matrix phase P3 to P4-PR3, because HTTP DELETE stays unregistered until P4. This was sanctioned by prior review B4(c) and is not a gap.

### F09 / G04 / G08 ownership and gates: **PASS**

- §18 assigns explicit owning phases, gates and evidence types for each.
- F09 is development CI on every phase PR and must fail on contradictory phase dependencies (DELETE before G04, worker ON before the P5 gate).
- G04 closes only through every named `REF-*` row plus CONC-DELETE-REFERENCE and STRIPE-DIRECT-SUB-REF, not through an aggregate test.
- G08 development legs (COUNTER-CUTOVER disposable, WORKER-PROTOCOL, LEGACY-REVISION, LEGACY-REMOVED-P7) are CI. The release legs are explicitly checklist or rehearsal-attestation only.
- Release items are not counted as executed PASS. §15.1 "Checklist … `CHECKLIST_PENDING` — not `PASS`"; §17 header "`release` rows are checklist-only"; §18 "`CUTOVER-503` / `G01` / production `COUNTER-CUTOVER` are never recorded as executed PASS in P3–P7 merge evidence"; §10 "Release rehearsal documented — not executed in P7 PRs".

### Development certification vs release evidence (§15.1): **PASS**

There are three classes: development CI, release rehearsal / production gate, and checklist. Each class defines when `PASS` is valid, and none allows merge to imply release.

### 16-PR decomposition: **PASS (preserved)**

§4 lists P3 ×4, P4 ×3, P5 ×3, P6 ×4, P7 ×2 = 16. A03 changed only the scope-column wording of P3-PR3 and P6-PR4.

### P3 DELETE disabled, P5 consumer OFF, production boundaries: **PASS**

- **P3 DELETE:** §4 P3-PR4 "no HTTP route registered"; §6 non-goal plus contract test asserting no `@Delete` price-version handler; §6 exit "P3-PR4 merged with no HTTP DELETE route registered". Enablement is only at P4-PR3, behind the fail-closed startup attestation.
- **P5 consumer:** reuses the existing `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED`, default OFF. There is a test that no deploy script, workflow or `.env.example` sets it to `true`, and an independent-review check of the flag default.
- **Production:** §12 DENIES SSH/VPS mutation, migration, deploy, Stripe LIVE, worker activation and DLQ replay. P7 stops at `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`. §11 merge matrix is `PENDING_OWNER_APPROVAL` per class; the plan PR is Owner-merge only.

---

## Non-blocking residuals (recommend fixing at first implementation PR or next Owner amendment)

| ID | Residual | Recommended handling |
|----|----------|----------------------|
| R1 | Prior review B4(b) asked for a test that no HTTP, job or queue path reaches the delete service. §6 asserts only the absence of an `@Delete` handler. | P3-PR4 contract test also asserts that no scheduler, queue or processor references `DeleteDraftPriceVersion`. |
| R2 | §4 P3-PR4 parenthetical "(typed `PRICE_VERSION_DELETE_NOT_ENABLED` if probed via future stub)" leaves residual ambiguity next to the binding "no HTTP route registered". | §6 governs: route not registered, and no stub. Remove the parenthetical at the next amendment. |
| R3 | Forward-only semantics are stated per migration only for the counter (§6 migration 1). FK tightening, `cancelled_at`, and guard-trigger changes rely on CONTRACT_PHASE_DEPENDENCIES and §12. | P3-PR2/PR3 evidence states "rollback = close admission + forward fix" for each. |
| R4 | §7 lists "Playwright/API negative matrix" for P4-PR3, but the frontend arrives in P6. | P4-PR3 evidence is HTTP/API. The Playwright dialog leg of RC-7 is P6. |
| R5 | The P7 TRACEABILITY validator must distinguish `CHECKLIST_PENDING` release rows from missing or waived rows. Otherwise F10 ("every row has evidence/result/SHA") either blocks `RELEASE_READY_*` or tempts a false PASS. | P7-PR1 validator design: release-class rows require a checklist artifact URI plus `CHECKLIST_PENDING`; never `PASS`; never treated as missing. |
| R6 | There is no `PROGRESS_LEDGER.md` row for plan PR #2571. | Append a ledger row (status `PLAN_CANDIDATE`, link to the admission record) before Owner merge, per AGENTS.md same-PR documentation. |

## Re-review statement

No further independent plan review is required for admission, provided the plan content SHA-256 at the Owner-admitted SHA equals `a2bd0e7ef5361fc1b79add1b14d063ff10b53120eb6c42c05caa8e9ca0254464`. Any later change to the plan body changes the hash and requires a new candidate entry in the admission record plus a delta review.
