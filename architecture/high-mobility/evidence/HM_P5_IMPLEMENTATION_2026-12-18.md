# HM-P5 implementation (minimal connectivity + downstream boundary)

| Field | Value |
|-------|-------|
| **Prerequisite** | HM-P5 scope [#2807](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2807); independent reviews [#2810](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2810) |
| **Merge** | [#2814](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2814) squash `3170b4e590d3aaf95e2a778f8bd6519a51c64bec` |
| **Cert HEAD** | `50d4dcbda2ea7d0e43adc06eb2b6388887fd9152` |
| **Normative** | [`HM_P5_SCOPE_2026-12-18.md`](HM_P5_SCOPE_2026-12-18.md); NC-08.1; CO-02; HM-F-010 repair |
| **Status** | **MERGED** on `main` — CI 104/104 (103 pass, 1 skip) @ cert HEAD |

## Delivered (repository)

| Surface | Change |
|---------|--------|
| HM context loader | `hm-connectivity-context.loader.ts` — batch `high_mobility_vehicles` + `hm_latest_telemetry_states` by SynqDrive vehicle id |
| HM runtime assembler | `hm-connectivity-runtime.assembler.ts` — `ConnectivitySourceType.HIGH_MOBILITY`, OEM device, `physicalObdCapable: false`, no episode/webhook imputation |
| VDC batch bridge | `vehicle-connectivity-runtime-batch.assembler.ts` — HM path when no active DIMO link |
| Projection select | `vehicle-connectivity-runtime-projection.service.ts` — `vin`, HM/DIMO links + consents, HM context enrichment |
| CI | `test:high-mobility:p5-connectivity:*`, `test:high-mobility:p5-dimo-parity:*`; VO-5B `HM_P5_CONNECTIVITY_PG` |
| Findings | HM-F-010 repair evidenced; F-004/F-011 deferral unchanged ([`HM_P5_DEFERRED_FINDINGS_OWN15_2026-12-18.md`](HM_P5_DEFERRED_FINDINGS_OWN15_2026-12-18.md)) |

## Proof suites

| Script | Intent |
|--------|--------|
| `test:high-mobility:p5-connectivity:unit` | Clearance pending, revoked consent, freshness buckets, DIMO precedence |
| `test:high-mobility:p5-connectivity-downstream-negative:unit` | Routing/MQTT static boundary + log-only stub |
| `test:high-mobility:p5-dimo-parity:unit` | P4-E superset pin table + VO-5B gate |
| `test:high-mobility:p5-connectivity:postgres` | Disposable PG projection smoke |
| `test:high-mobility:p5-dimo-parity:postgres` | PG pin smoke |

## Explicit non-effects

- No Trip FSM, DIMO segments, health/battery intelligence, or Rental analytical wiring
- No production deploy or HM simulator credentials
- DIMO `assembleVehicleConnectivityRuntimeBundle` path unchanged when DIMO link active

## Certification

Exact-head CI on implementation PR HEAD: **104 checks** @ `50d4dcbda` (103 pass, 1 skip); merge SHA `3170b4e5`.