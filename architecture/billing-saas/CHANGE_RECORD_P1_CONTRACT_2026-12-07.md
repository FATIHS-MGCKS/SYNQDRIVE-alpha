# Change record — P1 Pricebook / Stripe target architecture contract

| Field | Value |
|-------|-------|
| Date | 2026-12-07 |
| Type | Architecture contract only (no product code) |
| Predecessor | P0 audit artifacts + owner decisions OWN-01..12 |
| Registry status | Remains `AUDIT_IN_PROGRESS` |

## BEFORE

- Billing SaaS authority bootstrap only; no lifecycle/delete/Stripe parity contracts.
- P0 findings documented externally; no binding in-repo resolution matrix.

## CHANGE

- Added `architecture/billing-saas/contracts/*` binding contracts P2–P7.
- Reconciled PR #2543 evidence vs advisory locking wording.
- Registered production risk protocol (design-only).
- Appended PROGRESS_LEDGER P1 row + closed stale #2543 OPEN row via attestation.

## WHY

Owner-requested contract-first design to resolve RC-1..15 and S-1..9 before implementation.

## Expected effect

Implementation phases have unambiguous admission, locking, Stripe parity, and acceptance gates.

## Non-effects

No runtime, schema, CI, or production changes in this PR.

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
```

---

## Append — integrity seal (2026-12-08)

- Added F01–F10 contract artifacts and reconciled contradictions (lock namespace, SaveDraft, transactional outbox, DB/Stripe/scheduling/mode/phase/matrix, P1R).
- Evidence: `evidence/P1_INTEGRITY_SEAL_F01_F10_2026-12-08.md`.
- Binding default for OD-SCHED-01: single future scheduled ACTIVE per book until owner arms stacked-future extension.

---

## Append — final contract seal B (2026-12-08)

- Owner resolved `OD-SCHED-01=SINGLE_FUTURE_PUBLISHED_VERSION_PER_PRICEBOOK`;
  stacked future published versions are out of scope.
- Corrected Serializable snapshot semantics with deadline-bounded session lock before
  transaction and required externally enforced full old-mutator outage.
- Added DB-enforced reference protection, immutable Stripe target/account contract, exhaustive
  acceptance traceability, schema-validated P1R SQL, and production release dependencies.
- Supersedes the prior “owner arms stacked-future extension” possibility for P1.
- Evidence: `evidence/P1_FINAL_CONTRACT_SEAL_B_G01_G08_2026-12-08.md`.