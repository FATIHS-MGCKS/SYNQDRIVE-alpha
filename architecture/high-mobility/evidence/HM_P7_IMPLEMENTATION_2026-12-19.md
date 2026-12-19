# HM-P7 implementation (commercial integration + repository CI harness)

| Field | Value |
|-------|-------|
| **Prerequisite** | Scope [#2826](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2826); reviews [#2829](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2829) `4d164be73` |
| **PR** | [#2830](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2830) |
| **Squash merge** | `35466fb6714ed298d51337a12862dd53a323e579` |
| **Cert HEAD** | `4a616cd4c1a062600ee2d5d1dd0e26f6284d72e8` (105/105 CI) |
| **Billing prerequisite** | [`HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md`](HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md) refreshed on implementation base |
| **Normative** | [`HM_P7_SCOPE_2026-12-19.md`](HM_P7_SCOPE_2026-12-19.md) |
| **Status** | **MERGED** — implementation complete (HV-58); phase exit separate |
| **Exit vocabulary** | **`REPOSITORY_CERTIFIED_RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`** — **phase-exit PR only** |

## Delivered (repository)

| Surface | Change |
|---------|--------|
| Commercial PG matrix | `high-mobility-p7-commercial.postgres.integration.spec.ts` — activation quantity, offboard disconnect, HM disconnect without duplicate billing |
| CI harness pins | `hm-p7-commercial.manifest.ts` + regression matrix unit/PG smoke |
| Webhook F-028 | Mandatory unit + delivery PG scripts wired in VO-5B |
| Billing fixtures BI-04 | Contract spec over Stripe sandbox fixture `livemode:false` |
| F-013 gate | `HM_P7_CREDENTIALED_HARNESS_GATE.md` + contract spec (opt-in env documented) |
| F-020 Playwright | `master-connected-vehicles-hub-p7.spec.ts` in frontend certification gate |
| VO-5B workflow | Triggered via `backend/package.json` / `vo5b-*` script paths on this PR (no workflow path edit — i18n governance authority) |

## Explicit non-effects

- No credentialed Stripe TEST or HM simulator in routine CI
- No Billing policy / pricebook edits
- No production deploy or `AUTHORITY_ACTIVE`
- Does **not** claim `REPOSITORY_CERTIFIED_RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` (phase exit)

## Proof commands

```bash
cd backend && npm run test:high-mobility:p7-regression-matrix:unit
cd backend && npm run test:high-mobility:p7-credentialed-harness:contract
cd backend && npm run test:high-mobility:p7-billing-fixture:contract
cd backend && npm run test:high-mobility:p7-webhook-ci-gate:unit
bash architecture/high-mobility/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
```