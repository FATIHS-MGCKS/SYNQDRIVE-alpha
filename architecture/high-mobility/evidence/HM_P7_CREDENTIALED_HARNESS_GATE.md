# HM-P7 credentialed harness gate (F-013 preparation)

| Field | Value |
|-------|-------|
| **Status** | Repository harness **documented**; credentialed leg **OPEN** until HM-P8-D |
| **Routine CI** | **`FIXTURE_PASS` only** — no Stripe TEST API, no HM simulator mutations |
| **Opt-in env** | `HM_P7_CREDENTIALED_E2E_ENABLED=1` (Owner ack required; **unset** in default CI) |
| **Outbound safety** | `HM_NO_OUTBOUND_LIVE=true` posture; do not set `HM_ALLOW_LIVE_OUTBOUND_NON_PROD` in CI |

## Contract

| Check | Rule |
|-------|------|
| Default CI | `high-mobility-p7-credentialed-harness.contract.spec.ts` asserts credentialed flag is not armed |
| Billing fixtures | `high-mobility-p7-billing-fixture.contract.spec.ts` asserts `livemode: false` on fixture payloads |
| PG commercial | Disposable DB only via `HM_P7_COMMERCIAL_PG=1` orchestration |
| Credentialed pass | **`CREDENTIALED_PASS`** evidence template reserved for P8-D; not claimed in P7 |

## Explicit denials

Production deploy, Stripe LIVE, paid HM activation, and running simulator E2E without separate Owner authorization.