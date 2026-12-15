# SUB-P2 — Discount and commercial policy plan

**Authorities:** OD-CBE-P2-003 (canonical discount SSOT), OPD-01 (14-day dunning/grace), OPD-02 (free-license governance), OPD-03 preserved (100% discount semantics).

## Discount authority (PR-030–031)

- Master-only mutation paths with MFA + IAM slugs (PR-015).
- Local DB is SSOT for commercial discount intent; **Stripe coupon/application via STI-P2-PR-010** only.
- Persisted discount lifecycle + expiry (F-017); commercial block on projection failure (CAT-03 / OPD-03); no silent charge resume.

## Dunning / grace (PR-020)

- Implement OPD-01 state machine: grace window, reminder cadence hooks, bridge `productiveEntitlement` degradation.
- Does not require production Stripe until T3/T5 gates.

## Free license (PR-022)

- OPD-02 markers distinct from 100% discount; audit trail + Master visibility.
- Bridge treats free-license as explicit productive override with TTL/review.

## Commercial policy preservation

| OPD | SUB PR | STI touchpoint |
|-----|--------|----------------|
| OPD-01 | PR-020 | Invoice retry read |
| OPD-02 | PR-022 | None required for plan |
| OPD-03 | PR-030 | Projection parity tests |
| OPD-04 | N/A in SUB plan arm | STI-P2-PR-022 prod catalog |
| OPD-05 | PR-033 consume only | No KPI formula changes |

## Acceptance

SC-04, SC-05; CAT-05; findings F-016–F-019.