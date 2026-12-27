# SUB-P2 — Migration and rollback plan

Expand/contract per implementation PR. Schema inspection baseline: `backend/prisma/schema.prisma` at planning SHA `1412e288a5f5e658780f3894d8add3f57dd52f78` (verify at implement time).

## Rollback principles (binding)

- Rollback must **not** restore unauthorized productive access via legacy entitlement resolver (OPD-04).
- Rollback must **not** emit `aggregateId` matching `^sub_` or duplicate Stripe financial operations.
- When legacy behavior would violate commercial/access integrity: enter **fail-safe degraded mode** (commercial block + read-only mirrors) documented per PR.

## Migration candidates

| Slice | Existing | Target | Owner PR | Expand/contract | Backfill | Rollback |
|-------|----------|--------|----------|-----------------|----------|----------|
| Lifecycle commands + idempotency | `BillingCommand` | validated ingress + idempotency keys | PR-002, PR-003 | expand nullable → enforce | replay-safe keys | disable ingress flag |
| Outbox `aggregateId` | may use Stripe sub id in payload | UUID `billingSubscriptionId` only | PR-004 | **verify column need** — prefer in-payload fix + validation before new UUID column | script if column added | disable publisher flag; STI listener must reject non-UUID aggregateId (no sub_* replay) |
| Outbox sequence/version | partial | monotonic seq + schema version | PR-004 | expand | none | revert publisher |
| Inconsistent org product/sub states | live drift | reconciliation job + guard | PR-012, PR-013 | read-only report then fix | cohort backfill | halt job |
| Entitlement bridge | resolver-only | bridge + shadow compare | PR-010–013 | flag per org | shadow metrics | flip flag to legacy **with commercial block** if bridge unsafe |
| Grace anchor + scheduling | implicit | persisted anchor, calendar days | PR-020, PR-021 | new columns/tables | anchor from first failure event | freeze reminders; no anchor reset |
| Notification idempotency | partial | idempotent reminder rows | PR-021 | expand | none | disable notifier |
| Free license scope/audit | admin actions | OPD-02 fail-closed delegation + audit | PR-022 | expand audit | none | revoke grants via admin |
| Discount lifecycle | query-time expiry risk | persisted lifecycle + commercial block | PR-029–031 | expand audit columns | reconcile expired | disable discount emitter; block charges if OPD-03 |
| Commercial condition history | sparse | append-only history | PR-031 | new table | optional backfill | read-only history preserved |
| Pricebook assignments | existing services | governed resolver path | PR-033 | compatible | none | revert resolver flag |

Where **no migration** is required, PR specification states **N/A** with rationale (e.g. pure HTTP guard in PR-015).

## OPD-01 — Standard grace period (14 calendar days)

Implemented in **SUB-P2-PR-020** (ingress + anchor), **PR-021** (notifications), with **STI-P2-PR-016** settlement evidence.

| Day | Behavior |
|-----|----------|
| 0 | Payment failure → notify tenant; start grace anchor |
| 3 | Reminder (idempotent) |
| 7 | Reminder (idempotent) |
| 12 | Final warning (idempotent) |
| 14 | Productive suspension (standard) |

Semantics: **calendar days**; grace anchor **cannot reset** on repeated failures; authorized exceptions auditable; missed job recovery; settlement-driven reactivation via STI; independent suspension precedence; continued Billing UI access; **no deletion**; STI Smart Retry boundary respected; full audit history.

## OPD-02 — Free licenses and delegation

**PR-022** (governance mechanics), **PR-022** (persistence/audit combined). Fail-closed numerical delegation limits until Owner sets thresholds — **does not block** mechanic implementation.

Employee authorization, Owner approval for indefinite grants, step-up MFA, mandatory justification, org+product scope, expiration/revocation, admin suspension precedence, no auto-conversion to paid, distinct from trials/test/100% discounts.

## Discount financial safety (OPD-03)

SUB owns commercial intent, charge eligibility, commercial block on projection failure (`failSafeBlockCharges`). STI owns provider enforcement (**STI-P2-PR-010**). UI warning alone ≠ financial protection. Unapproved stacking **fail-closed**.

## Production

Deploy rollback requires separate Owner deploy authorization; not part of planning PR.

## SUB-P2-PR-053 — Migration rehearsal execution (repository evidence)

**Executed:** 2026-12-27 (Europe/Berlin)  
**Baseline:** `main` @ `373045dbad1486ec978265749cb550dda4aa3bd6`  
**Evidence pack:** [`evidence/RELEASE_READINESS_PACK.md`](evidence/RELEASE_READINESS_PACK.md) §7

| Rehearsal constraint | Honored |
|---------------------|---------|
| No production VPS deploy | Yes — `PRODUCTION_ADMISSION_REQUIRED` |
| No live / Stripe Test Mode execution | Yes — `STRIPE_TEST_ADMISSION_REQUIRED` |
| No autonomous financial flag arming | Yes — attest flags default-off only |

**Checklist outcome:** Migration candidate rows in the table above traced to **merged** owner PRs on baseline ancestry; rollback principles remain binding for any future Owner-authorized expand/contract on production.

**Explicit non-outcome:** This rehearsal does **not** execute Prisma migrate on production, does **not** close **UR-001** (T5 F.S Mobility read-only), and does **not** certify holistic **JA-OBS-011** production-ready — see release pack § negative test (UR-001 / T5 disposition).

**Cross-links:** SUB-P2-PR-050 [#2932](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2932), PR-051 [#2933](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2933), PR-052 [#2939](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2939), SF1 [`evidence/SF1_CAT_ATTESTATION.md`](evidence/SF1_CAT_ATTESTATION.md).