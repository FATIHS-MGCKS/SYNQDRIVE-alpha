# HM-P4 P4-B implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P4 P4-B |
| **Branch** | `cursor/hm-p4b-implementation-29cb` |
| **Prerequisite** | Reviews #2783 merged @ `d63e69ab3`; cert HEAD `94bc0cf4a` |
| **Scope** | #2782 @ `234dada29` |
| **MCE_ADOPTION** | **COMPLETE** — MOI fragments only; no `PROGRESS_LEDGER` ([#2757](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2757)) |
| **Credentialed / production / P8** | **DENIED** |

## Delivered

1. **Schema** — additive migration `20261217160000_hm_p4b_latest_telemetry_provenance` on `hm_latest_telemetry_states` (org, link, event-time, schema version, provider).
2. **Current-state service** — `high-mobility-telemetry-current-state.service.ts` + merge/stale logic (`high-mobility-telemetry-current-state.logic.ts`).
3. **Ingestion seam** — Telemetry-APP ingestion resolves active `HM_FULL_TELEMETRY` link + calls scoped upsert (no VIN-only writes).
4. **CI** — `test:high-mobility:p4b-current-state:postgres` wired in VO-5B disposable PostgreSQL gate.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p4b-current-state.postgres.integration.spec.ts` | `npm run test:high-mobility:p4b-current-state:postgres` |
| `high-mobility-telemetry-current-state.logic.unit.spec.ts` | (bundled in P4-B postgres npm script) |

## Out of scope (unchanged)

ClickHouse history (P4-C), retention/delete (P4-D), DIMO regression matrix (P4-E), downstream routing (P5), production deploy.