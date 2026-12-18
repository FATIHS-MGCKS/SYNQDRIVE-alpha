# VSN P2 — remaining external dependency register

VSN **does not** modify HM implementation scope. **Coordinate** only.

| ID | Dependency | Owner workstream | Blocks (minimum) | VSN action |
|----|------------|------------------|------------------|------------|
| EXT-HM-01 | HM-P4 normalized telemetry on production | HM | HM empirical OBSERVED claims; PH4 HM paths | Read `HmNormalizedTelemetryDto`; wait or limit to DIMO |
| EXT-HM-02 | HM-P5 connectivity projection | HM | HM current availability axis | Read ports when available |
| EXT-HM-03 | HM-P8 production baseline | HM | HM parity G2 | PH1 reconcile only |
| EXT-VO-01 | Exclusive telemetry link enforcement | VO (+ HM link service) | **VSN-P1R-01**; PH4 materialization | Issue/spec coordination; no VSN link writers |
| EXT-VO-02 | `VehicleDataSourceLink` schema/policy | VO | Multi-provider legacy | Limitation codes in profiles |
| EXT-DIMO-01 | Preflight / `availableSignals` writers | DIMO / VO | Declared DIMO axis | Read-only index into registry |
| EXT-FEUX-01 | Master Admin two-tab sign-off | FEUX / Owner | PH6 exit (G1b) | Implement to registered contract |
| EXT-DSRG-01 | Production deploy authorization | Owner | PH8.5, G6 | Fail-closed; no agent deploy |
| EXT-RUP-01 | Ruptela supplemental reference | VSN + Owner | Optional PH2.5 only | Reference-only rows |
| EXT-CH-01 | Production ClickHouse evidence | Platform ops | G2 CH blocker | Read-only counts when granted |

## HM workstream interference policy

- No PRs under `backend/src/modules/high-mobility/**` from VSN workers.
- No changes to HM admission documents.
- HM MCP for **read** verification only when debugging DIMO/HM boundaries.

## Ruptela

Supplemental OEM/signal reference **only** — **no** DIMO capability inference; **no** canonical key invention.