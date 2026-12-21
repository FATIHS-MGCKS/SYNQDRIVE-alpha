# CHANGE_RECORD — SUB-P2-PR-005 SF1 joint certification (CAT-01/02)

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-005 |
| Phase | PH-A-SF1 |
| Date | 2026-12-21 |
| Type | Certification evidence (no runtime behavior change) |
| Gate | **Certifies** `CBE-GATE-SF1` |

## Change

- Added `sf1-cbe-gate-cat-certification.spec.ts` — consolidated T1 CAT-01/02 gate evidence for CI.
- Extended WEBHOOK `DUPLICATE` coverage in `subscription-lifecycle.service.spec.ts`.
- Extended webhook idempotency stability in `stripe-webhook-lifecycle.spec.ts`.
- Published [`SF1_CAT_ATTESTATION.md`](plans/subscription-management/evidence/SF1_CAT_ATTESTATION.md).

## Why

SUB-P2-PR-005 is the **non-circular outcome** PR for shared foundation: producers SUB-P2-PR-001..004 + STI-P2-PR-003 must be on `main` before certifying `CBE-GATE-SF1` for consumer PRs (SUB-P2-PR-010+).

## Peer dependencies attested

- STI-P2-PR-003 [#2871](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2871) @ `a60b49312275ecbcd9380b3ad9fd5199759b5723`.
- SUB coordinator sign-off PASS @ `8bdeb604e` on STI PR HEAD (pre-merge).

## Validation

```bash
cd backend && npm test -- sf1-cbe-gate-cat-certification.spec.ts
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

## Non-effects

- No feature flags changed; no Stripe API writes; no production deploy.

## Rollback

Revert PR; append ledger row revoking SF1 certification; consumer gates remain blocked.