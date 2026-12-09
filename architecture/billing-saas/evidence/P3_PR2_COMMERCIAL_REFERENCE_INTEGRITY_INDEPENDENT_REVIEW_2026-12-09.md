# P3-PR2 — Independent review (commercial reference integrity)

| Field | Value |
|-------|-------|
| Reviewer role | Independent (not implementer) |
| Review date | 2026-12-09 |
| Verdict | **PASS** |
| Head SHA | `6e0c7d832b781312ab8917e7cb40142fc03d0dc1` |
| Branch | `cursor/billing-p3-restrict-fk-guards-42a5` |
| Base | `main` (diff `main...6e0c7d832`) |
| Implementer evidence | `architecture/billing-saas/evidence/P3_PR2_COMMERCIAL_REFERENCE_INTEGRITY_2026-12-09.md` |

## Scope under review

Per P3-PR2 / user assignment:

1. RESTRICT commercial FKs per `architecture/billing-saas/contracts/COMMERCIAL_REFERENCE_INTEGRITY.md`
2. `billing_price_version_guard_references` table, backfill, release triggers
3. Publish outbox writer creates `OUTBOX_PARENT` guard in the same transaction
4. Out of scope: HTTP DELETE, `cancelled_at`
5. Tests: `pricebook-p3-commercial-reference.postgres.integration` + `pricebook-p3-guard-reference.schema`

## Diff summary (11 files, +784 / −31)

| Area | Artifact |
|------|----------|
| Migration | `backend/prisma/migrations/20261209120000_billing_pricebook_p3_commercial_reference_integrity/migration.sql` |
| Prisma | `BillingPriceVersionGuardReference`, `onDelete: Restrict` on commercial relations |
| Writer | `pricebook-version-guard-reference.ts` + publish path in `pricebook-mutation-authority.service.ts` |
| Diagnostics | Reference preflight count → `billing_price_version_guard_references` |
| Tests | New PG integration + schema spec; wired into `test:billing:pricebook-publish:postgres` |
| Ops | `production-database-guard-bundle.manifest.sha256` regen for `package.json` |
| Governance | Change record + progress ledger (implementer) |

## Contract alignment (`COMMERCIAL_REFERENCE_INTEGRITY.md`)

### RESTRICT FK inventory (§ DB-enforced deletion protection, items 1–3)

| Path | Contract | Migration |
|------|----------|-----------|
| `billing_subscriptions.price_version_id` | RESTRICT | ✓ |
| `billing_subscription_items.price_version_id` | RESTRICT | ✓ |
| `billing_subscription_items.price_tier_id` | RESTRICT | ✓ |
| `billing_usage_snapshots.price_version_id` | RESTRICT | ✓ |
| `billing_usage_snapshots.price_tier_id` | RESTRICT | ✓ |
| `billing_organization_price_overrides.price_version_id` | RESTRICT | ✓ |
| `billing_stripe_catalog_mappings.price_version_id` | RESTRICT | ✓ |
| `billing_price_tiers.price_version_id` | CASCADE (draft-owned only) | ✓ unchanged in Prisma (`onDelete: Cascade`) |

### Normalized durable references (§ items 4–5, JSON / outbox / command)

| Requirement | Status |
|-------------|--------|
| `billing_price_version_guard_references` with `ON DELETE RESTRICT` to version | ✓ |
| CHECK / uniqueness on `source_kind` + parent ids | ✓ |
| Backfill unresolved outbox parent, delivery, command rows (Q07 semantics) | ✓ three `INSERT … ON CONFLICT DO NOTHING` blocks |
| Release on authoritative terminal states | ✓ outbox → `PUBLISHED`; delivery → `DELIVERED`; command → `COMPLETED` |
| `OUTBOX_PARENT` insert in publish transaction | ✓ `insertOutboxParentPriceVersionGuardReference` after outbox `RETURNING id` |
| Dedicated tier `BEFORE DELETE` trigger in P3 migration | — **not added**; P2 `billing_guard_published_price_tier_v3` + RESTRICT tier FKs remain the enforcement surface |
| Version `BEFORE DELETE` guard (draft-only semantics) | ✓ `billing_guard_draft_price_version_delete_v1`; ever-published delete still blocked by P2 `billing_guard_published_price_version_v3` (trigger ordering: draft runs first, then P2 raises on `published_at`) |

### Out-of-scope checks

| Check | Result |
|-------|--------|
| HTTP `@Delete` on `admin/billing/price-versions/:versionId` | ✓ absent at head SHA (`billing.controller.ts`) |
| `cancelled_at` in P3-PR2 migration / schema delta | ✓ absent |
| P3-PR2 change record states P3-PR3 / P4 non-effects | ✓ consistent with diff |

## Execution plan row (P3-PR2)

| Plan deliverable (`BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN` §4) | Assessment |
|----------------------------------------------------------------------|------------|
| RESTRICT FKs | **Met** — migration + Prisma |
| Normalized durable refs | **Met** — table, backfill, release triggers |
| Delete guard triggers | **Met** — draft delete guard + existing P2 publish/window/tier/book guards |
| Reference inventory tests (G04 SQL matrix) | **Met** — new disposable PG suite for `REF-*` |
| `HIST-TIER` / `HIST-PARENT` “with P2 regressions” | **Met via CI bundle** — `test:billing:pricebook-publish:postgres` still includes `pricebook-p2-atomicity.postgres.integration` (`P2_HISTORY` tier/book/delete rejection) |

**Partial alignment (non-blocking):** Plan §17 maps `REF-OUTBOX-DELIVERY` and `REF-COMMAND` to “Writers + backfill” in P3-PR2. This PR wires **only** the publish `OUTBOX_PARENT` writer; `insertCommandPriceVersionGuardReference` / `insertOutboxDeliveryPriceVersionGuardReference` are defined but not called from application writers. Implementer change record explicitly defers subscription/command assignment writers to **P4**. Integration tests prove **DB + triggers** for command/delivery guards via direct SQL seeding, not end-to-end writer paths. Acceptable for P3-PR2 **given** no `billing_commands` insert paths exist in billing services yet and publish is the active price-version durable-intent writer in this phase.

## Mandatory acceptance matrix (`REF-*`)

| caseId | Matrix expectation | Evidence in branch |
|--------|-------------------|-------------------|
| REF-SUB | direct SQL delete blocked | Integration `REF-SUB` |
| REF-ITEM-V | blocked | Integration `REF-ITEM-V` |
| REF-ITEM-T | tier/version cascade blocked | Integration `REF-ITEM-T` |
| REF-USAGE-V | blocked | Integration `REF-USAGE-V` |
| REF-USAGE-T | blocked | Integration `REF-USAGE-T` |
| REF-OVERRIDE | blocked | Integration `REF-OVERRIDE` |
| REF-MAPPING | blocked | Integration `REF-MAPPING` |
| REF-OUTBOX-PARENT | blocked until terminal release | Publish inserts guard; delete blocked; `PUBLISHED` releases |
| REF-OUTBOX-DELIVERY | blocked until non-replayable | Manual guard insert + `DELIVERED` release (no delivery writer in PR) |
| REF-COMMAND | blocked until non-retryable terminal | Manual guard insert + `COMPLETED` release (no command writer in PR) |
| HIST-TIER | published tier SQL mutate/delete rejected | P2 atomicity regression (same npm script) |
| HIST-PARENT | published book commercial fields rejected | P2 atomicity regression |

## Test execution (reviewer)

| Suite | Result | Notes |
|-------|--------|-------|
| `pricebook-p3-guard-reference.schema` | **PASS** (3/3) | Ran locally: `npx jest pricebook-p3-guard-reference.schema --runInBand` |
| `pricebook-p3-commercial-reference.postgres.integration` | **Not executed** | Requires `PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION=1` + disposable PostgreSQL; Docker unavailable on reviewer VM (`infra:up` failed). **Merge gate** still relies on `test:billing:pricebook-publish:postgres` CI workflow. |

Static review of the integration spec: one-to-one mapping to all `REF-*` rows above; `isRestrictViolation` accepts `23503` / FK messages; publish path uses real `PricebookService.publishVersion`.

## Findings

### F1 (informational) — Command / delivery writers deferred to P4

**Severity:** Low (tracked)  
**Detail:** Helpers exist; only publish outbox calls `insertOutboxParentPriceVersionGuardReference`. New `billing_commands` or delivery rows created without a guard row could theoretically allow version delete until P4 writers land. Mitigated today by lack of production command writers in this module and backfill for existing unresolved rows.  
**Action:** Ensure P4-PR2 (or equivalent) wires `COMMAND` / `OUTBOX_DELIVERY` helpers in the same transaction as durable inserts; add writer-level integration tests when those paths exist.

### F2 (informational) — P3 draft delete guard is narrow

**Severity:** Low  
**Detail:** `billing_guard_draft_price_version_delete_v1` enforces `status = DRAFT` and unpublished rows only; reference enforcement is correctly delegated to RESTRICT FKs (including `billing_price_version_guard_references`). Composes with P2 ever-published delete prohibition.

### F3 (informational) — Phase boundary contract not extended for PR2 migration

**Severity:** Low  
**Detail:** `pricebook-p2-phase-boundaries.contract.spec.ts` still asserts `cancelled_at` absent only on the P3-PR1 counter migration, not on `20261209120000_*`. PR2 migration independently verified absent `cancelled_at` in this review.

### F4 (informational) — DEAD_LETTER / non-retryable FAILED command release

**Severity:** Low  
**Detail:** Release triggers fire only on `PUBLISHED` / `DELIVERED` / `COMPLETED`. Unresolved `DEAD_LETTER` parents and retryable `FAILED` commands remain guarded (intended). Explicit release for non-retryable failed terminal states is not in this migration; confirm against F04 authoritative-resolution design in a later PR if required.

## Critical gaps

**None identified** that would block P3-PR2 merge on scope stated in the assignment and implementer change record. DB enforcement, publish writer co-transaction, and `REF-*` SQL inventory tests are present.

## Verdict rationale

**PASS** — The branch at `6e0c7d832` delivers P3-PR2 core integrity: commercial FK RESTRICT tightening, normalized guard reference storage with backfill and release triggers, publish-path `OUTBOX_PARENT` co-insertion, diagnostic alignment to guard rows, expanded disposable PG + schema specs, and explicit exclusion of HTTP DELETE and `cancelled_at`. Residual writer wiring for command/delivery creation is documented P4 follow-up and does not negate the SQL-level G04 evidence delivered here.

## Recommended follow-ups (not merge blockers)

1. P4: wire `insertCommandPriceVersionGuardReference` / `insertOutboxDeliveryPriceVersionGuardReference` at authoritative writers; extend integration tests beyond raw SQL seeding.
2. CI: confirm `pricebook-p3-commercial-reference.postgres.integration` green on disposable PG workflow before autonomous merge.
3. Optional: extend `pricebook-p2-phase-boundaries.contract.spec.ts` to assert PR2 migration excludes `cancelled_at` and HTTP DELETE.