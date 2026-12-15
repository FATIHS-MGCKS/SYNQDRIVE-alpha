# POPS-P1 — Cross-workstream ownership and dependency matrix

**Extends:** `p0b/23_CROSS_WORKSTREAM_OWNERSHIP_MATRIX.md`

## Workstreams

| Workstream | Owner | POPS P1 relationship |
|------------|-------|----------------------|
| POPS P2 implementation | Platform Admin / POPS | Consumes P1 specs |
| Master Dashboard MAD | Dashboard squad | XWS read consumer — `13_`–`14_` |
| Billing CBE | Billing | Diagnostic provider + ingestion |
| HM-P3 | HM integration | Lifecycle read-only `17_` |
| DIMO telemetry | Telematics | Segments authority unchanged |
| Infrastructure/Grafana | Platform infra | OBS gateway consumer |

## Dependency DAG (implementation)

```mermaid
flowchart TD
  P1[P1 docs] --> P2INC[Incident persistence P2]
  P2INC --> API[Read API v1]
  API --> MAD[MAD adapter]
  API --> OPSUI[Ops UI]
  P2INC --> ING[Ingestion adapters]
  BILL[Billing bilateral] --> ING
  SUP[Support parity] --> ING
  HEALTH[Health Authority] --> API
```

## Bilateral gates

| Gate | Parties | Blocker if missing |
|------|---------|-------------------|
| Billing KPI producer | Billing + MAD + POPS | XWS-01 persists |
| Action Center health input | MAD + POPS | XWS-03 |
| Permission slug approval | Owner + IAM | SEC-01 rollout |

## Core/Rental guardrails

No Rental business service imports into incident ingestion — platform-admin Core domain per `AGENTS.md`.

## Documentation obligation

Substantive P2 code updates module authorities + PROGRESS_LEDGER per Architectur-Updates rules.