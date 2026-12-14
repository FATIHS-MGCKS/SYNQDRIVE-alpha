# MOI Owner credential retirement attestation (record only)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_COORDINATOR_GOVERNANCE_V1_2_FINAL_ACTIVATION_PREPARATION` |
| **Predecessor** | MOI retirement [#2686](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2686) @ `8d2b8c35ea72655027d5fa0b535abf8056d73de5` |
| **Verification** | **Owner-attested in activation task** — agents **do not** claim independent GitHub App / API verification |
| **Recorded** | 2026-12-14 UTC (preparation window) |

## Owner-attested credential state

| Attestation field | Owner value |
|-------------------|-------------|
| `MOI_APP_UNINSTALLED` | **YES** |
| `MOI_PRIVATE_KEY_REVOKED` | **YES** |
| `MOI_ENVIRONMENT_REMOVED` | **YES** |
| `MOI_VARIABLES_REMOVED` | **YES** |

## Operational meaning (repository binding)

- MOI custom merge **runtime** remains **retired** on `main` per [`DECISION_MOI_RETIREMENT_2026-12-13.md`](../../merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md).
- Retired workflows must stay fail-closed (`verify-moi-runtime-retired.mjs` on mandatory CI path).
- Coordinator **V1.2 activation** does **not** reintroduce MOI App credentials, controller queues, or privileged merge execution.

## Related instructions (historical)

- [`merge-orchestration-infrastructure/p1/MOI_OWNER_CREDENTIAL_RETIREMENT_INSTRUCTIONS.md`](../../merge-orchestration-infrastructure/p1/MOI_OWNER_CREDENTIAL_RETIREMENT_INSTRUCTIONS.md)