# SF1 joint certification — CAT-01 / CAT-02 (`CBE-GATE-SF1`)

| Field | Value |
|-------|-------|
| **Workstream** | SUB-P2-PR-005 (PH-A-SF1) |
| **Gate** | `CBE-GATE-SF1` |
| **Certifies** | Shared foundation completion per `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md` |
| **Repository baseline** | `main` @ `a60b49312275ecbcd9380b3ad9fd5199759b5723` (includes STI-P2-PR-003) |
| **Production deploy** | **Not required** for repository-level SF1 |

## Producer predicates (merged)

| PR | Merge | Role |
|----|-------|------|
| SUB-P2-PR-001 | [#2857](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2857) @ `dbd2e8a33` | Sealed `contracts/cbe/*` |
| SUB-P2-PR-002 | [#2860](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2860) @ `6a332e233` | Lifecycle ingress |
| SUB-P2-PR-003 | [#2861](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2861) @ `c580824c8` | Legacy create bypass retired |
| SUB-P2-PR-004 | [#2863](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2863) @ `5c5cb1e76` | UUID outbox producer (`BILLING_OUTBOX_UUID_AGGREGATE_ID`) |
| STI-P2-PR-003 | [#2871](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2871) @ `a60b49312275ecbcd9380b3ad9fd5199759b5723` | Webhook lifecycle adapter → SUB ingress |

### STI peer attestation

- **SUB coordinator sign-off:** PASS on STI-P2-PR-003 exact HEAD `8bdeb604ebd0f2f9a3c201b536456fe02b58e14a` (Project store `docs/SUB_COORDINATOR_STI_P2_PR_003_SIGNOFF_2026-12-21.md`).
- **Merged STI evidence:** [`CHANGE_RECORD_STI_P2_PR_003_SF1_SYNC_2026-12-21.md`](../../../CHANGE_RECORD_STI_P2_PR_003_SF1_SYNC_2026-12-21.md).

## Contract acceptance tests (T1)

Source definitions: `SUB_P2_TEST_AND_ACCEPTANCE_MATRIX.md` / `CBE_P3_SHARED_CONTRACT_SCHEMAS.md`.

| ID | Assertion | Automated evidence |
|----|-----------|-------------------|
| **CAT-01** | Outbox payload rejects `aggregateId` matching `^sub_` | `backend/src/modules/billing/sf1-cbe-gate-cat-certification.spec.ts` (AJV + domain guard + CBE builder); `contracts/cbe/__tests__/cbe-schemas.contract.spec.ts`; `domain/billing-outbox.spec.ts`; `events/subscription-changed.publisher.spec.ts` |
| **CAT-02** | Duplicate lifecycle webhook `idempotencyKey` → `DUPLICATE` | `sf1-cbe-gate-cat-certification.spec.ts` (stable WEBHOOK idempotency); `domain/stripe-webhook-lifecycle.spec.ts`; `subscription-lifecycle.service.spec.ts` (`DUPLICATE` for WEBHOOK + LIFECYCLE commands) |

### CI command (local / PR)

```bash
cd backend && npm test -- sf1-cbe-gate-cat-certification.spec.ts cbe-schemas.contract.spec.ts billing-outbox.spec.ts subscription-changed.publisher.spec.ts stripe-webhook-lifecycle.spec.ts subscription-lifecycle.service.spec.ts
```

## SF1 criteria mapping

| Criterion | Status | Evidence |
|-----------|--------|----------|
| SF1-1 Sealed lifecycle + outbox schemas | **PASS** | PR-001 + CAT-01 green |
| SF1-2 Ownership tables in SUB/STI plans | **PASS** | `SUB_P2_SF1_FOUNDATION_EXECUTION_PLAN.md`, STI shared foundation plan |
| SF1-3 Webhook adapter → ingress (no direct subscription Prisma writes on adapter path) | **PASS** | STI-P2-PR-003 + ingress PR-002 on `main` |
| SF1-4 Outbox UUID `aggregateId` flag path documented | **PASS** | PR-004 change record + `BILLING_OUTBOX_UUID_AGGREGATE_ID` |

## Gate outcome

**`CBE-GATE-SF1`:** **CERTIFIED** at repository level when SUB-P2-PR-005 merges with CAT-01/02 specs green on exact-head CI.

**Unblocks:** SUB-P2-PR-010+ and STI-P2 financial slices that `requiresGate: CBE-GATE-SF1`.

**Explicit non-claims:** Stripe Test Mode (T3), production deploy, financial activation (CAT-03+).

## Rollback

Revoke this attestation via ledger append-only reversal row; block consumer PR merges until SF1 re-certified.