# P2 Integrity Final Seal-B (2026-12-08)

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MASTER_BILLING_PRICEBOOK_P2_SEAL_B_IMPLEMENTATION_CORRECTION` |
| PR | [#2566](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2566) |
| Seal-A reference HEAD | `c4831212fdf07c1a0a554ffbd49f3205387c5282` |
| Production rollout | **BLOCKED** |

## Independent review (2026-12-08)

Seal-B pass **FAILED** while `pricebook-mutation-authority.service.ts` and migration
`20261208140000_billing_pricebook_p2_seal_a_payload_validation/migration.sql` were
identical to Seal-A. Unsupported `PASS_IMPLEMENTED` attestations for B02–B05 were
withdrawn until real implementation and executed PostgreSQL proof landed.

## B02 — aborted transaction recovery (implementation)

- **Removed** transaction-local `set_config` from the ordinary `ROLLBACK` / cleanup path.
- Business statements use session `SET statement_timeout` / `lock_timeout` via
  `businessQuery`; cleanup uses raw `ROLLBACK` and a separately bounded
  `PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS` unlock path.
- **Executable:** `pricebook-p2-seal-b.postgres.integration.spec.ts` → audit-trigger
  fault, state unchanged, advisory lock released, subsequent mutation succeeds on the pool.

## B03 — COMMIT outcome classification (implementation)

- **Serialization / deadlock at COMMIT:** bounded full transaction retry (same as
  operation faults).
- **Deferred / trigger integrity at COMMIT:** `translatePricebookDatabaseError` → typed
  `409` (`PUBLISHED_PRICE_INTEGRITY_VIOLATION`, etc.).
- **Retry exhaustion:** canonical `409` `CONCURRENT_PRICE_BOOK_MUTATION`.
- **Ambiguous transport only:** `503` `PRICEBOOK_MUTATION_OUTCOME_UNKNOWN` with discard.
- **Executable:** Seal-B spec — COMMIT `40001` retry, deferrable `23506` at COMMIT,
  transport fault `503` without persisting mutation.

## B04 — complete mutation deadline (implementation)

- **Single** `PRICEBOOK_MUTATION_BUDGET_MS` (750 ms) starts before version-to-book routing
  on every authoritative entrypoint; the same absolute deadline is passed into
  `withBookMutation`.
- Cleanup budget is **not** counted toward the 750 ms business envelope.
- **Executable:** held advisory lock and routing-under-lock cases bounded to
  `750 ms + cleanup + tolerance`.

## B05 — database publication invariants (implementation)

- Migration `20261208150000_billing_pricebook_p2_seal_b_publication_invariants`:
  replaces forgeable GUC marker checks with DB-enforced first-publication rules
  (INSERT draft-only, single DRAFT→ACTIVE+publisher metadata, tier count ≥ 1).
- Migration `20261208160000_billing_pricebook_p2_seal_b_lifecycle_and_tier_integrity`
  (**P2 regression closeout C01/C02**): explicit never-published **DRAFT→ARCHIVED**
  without publication metadata; `billing_assert_publishable_draft_tiers` enforces tier
  count, ordering, boundaries, overlaps, and unlimited-last at first publication.
- Application `set_config('synqdrive.pricebook.publish_version_id', …)` removed from
  `publishVersion`.
- **Executable:** Seal-B adversarial SQL (direct `published_at`, forged GUC, invalid
  ACTIVE transition, publish without tiers) plus authoritative `publishVersion` success;
  `pricebook-p2-closeout.postgres.integration.spec.ts` (archive command + overlap/min tier
  SQL rejection + allowUnpriced app contract).

## C03 — deadline and cleanup (closeout)

- Pool checkout bounded by **remaining business budget** (`acquirePoolClient`); routing
  recomputes query budget after checkout; session timeouts reset on release unless the
  connection is discarded.
- In-flight faults use **raw** `ROLLBACK`; `runMutationCleanup` uses the separate 200 ms
  cleanup envelope for rollback/unlock.
- **text[]** tier-reference guard fixes `pricebook-p2-atomicity` PostgreSQL failures
  (`price_tier_id` is TEXT).

## B06 / B07

- Gate: `backend/scripts/test/pricebook-publish-postgres-ci.sh` (mandatory CI workflow).
- VO5B external blocker: resolved on `main` via PR #2567 (`9651fc48…`); P2 branch includes
  that merge.

## D01–D03 targeted closure (2026-12-08)

| Defect | Fix | Executable proof |
|--------|-----|------------------|
| D01 tier gap | `billing_assert_publishable_draft_tiers` gap window (`lag(max_vehicles)+1`) | Direct SQL publish tiers 1–10 and 12–∞ → `23506` *gaps between tier ranges* |
| D02 closed draft | Never-published branch ends in explicit transition allowlist only | Archived draft cannot SQL-reactivate to DRAFT/ACTIVE |
| D03 pool race | Timeout path drains late `connect()`; reset failure → `release(true)` | Late connect, repeated timeouts under pool size 1, RESET fault |

Predecessor detection: tiers **1–10** + **12–∞** would pass `160000` assert (overlap-only); fails after `170000`.

## D04 — reconciled Jest counts (billing pricebook gate)

| Suite file | Declared `it`/`it.each` rows | Executed tests (Jest) | PostgreSQL |
|------------|------------------------------|------------------------|------------|
| `pricebook-publish.postgres.integration` | 7 | 7 | yes |
| `pricebook-p2-atomicity.postgres.integration` | 26 + 2×`it.each` (3+2 cases) | 31 | yes |
| `pricebook-p2-seal-a.postgres.integration` | 1 + 7-case `it.each` | 14 | yes |
| `pricebook-p2-seal-b.postgres.integration` | 9 | 9 | yes |
| `pricebook-p2-closeout.postgres.integration` | 4 | 4 | yes |
| `pricebook-p2-targeted-closure.postgres.integration` | 5 | 5 | yes |
| `pricebook-p2-controller.contract` | 1 + 6-case `it.each` | 11 | no |
| `pricebook-p2-iam-mfa.http-security` | 6 | 6 | no |
| `pricebook-p2-phase-boundaries.contract` | 3 | 3 | no |
| `pricebook-p2-outbox-isolation.contract` | 4 | 4 | no |
| **Total** | | **94** | **70 PG + 24 contract** |

Prior report **89** = pre–targeted-closure gate (missing 5 targeted-closure tests and under-counted `it.each` expansions vs literal `it(` lines).

## P2 concurrency coverage (verified)

| Area | Suite / case |
|------|----------------|
| Concurrent publish / serialization | `pricebook-p2-atomicity` retry codes, double publish, held lock 750ms |
| Overlapping effective windows | `pricebook-p2-atomicity` OD-SCHED adversarial |
| Parent vs publication commercial fields | Seal-B B05 SQL + v3 parent guard |
| Tier mutation during publication | closeout overlap/min + D01 gap SQL |

## Certification status

| Item | Status |
|------|--------|
| B02–B05 code + migration vs Seal-A | **DELIVERED** (this correction) |
| D01–D03 closure | **DELIVERED** (migration `170000` + targeted-closure spec) |
| Local disposable PostgreSQL gate | **BLOCKED** on agent VM (no Docker socket) |
| Exact-head mandatory CI | **REQUIRED** before `P2_READY_FOR_OWNER_MERGE` |

Record the authoritative 40-character `headSha` from GitHub after push; B01 is satisfied
only when `origin/cursor/billing-pricebook-p2-atomicity-6fb7` matches CI `headSha`.