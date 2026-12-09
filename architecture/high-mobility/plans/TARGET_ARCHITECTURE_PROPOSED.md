# High Mobility target architecture (PROPOSED — not current state)

Status: **PROPOSED**. Current repository behavior is documented in `CURRENT_STATE.md` only.

## Intent

Enable **reproducible sandbox fleet** exercises (simulated VINs, replayed MQTT, signed webhooks) without live vehicle commercial activation, then graduate to live fleet under explicit Owner gates.

## Principles

1. **Fail-closed environment binding** — sandbox credentials cannot target live API host or live MQTT topics on non-prod databases.
2. **Single billing authority** — HM activations respect Billing + Vehicle Onboarding outbox contract; sandbox suppresses quantity creation unless explicitly test-org tagged.
3. **Provider profile in VDC** — HM-only vehicles expose connectivity freshness distinct from DIMO episodes.
4. **Trip boundary policy** — HM ignition/segment strategy must be Owner-decided; do not silently replace DIMO Segments for mixed fleets.
5. **Dual-app transparency** — health vs telemetry apps remain until Owner decides consolidation.

## Target flows (logical)

```mermaid
flowchart LR
  subgraph sandbox [Sandbox fleet]
    VIN[VIN / clearance]
    MQTT[MQTT replay]
    WH[Webhooks]
  end
  subgraph core [SynqDrive Core]
    HM[HM module]
    VO[Vehicle Onboarding]
    VDC[Connectivity runtime]
    Bill[Billing quantity]
  end
  VIN --> HM
  MQTT --> HM
  WH --> HM
  HM --> VO
  VO --> Bill
  HM --> VDC
```

## Out of scope (PROPOSED)

- M2M external Core apps
- Autonomous production HM enablement
- Rental-specific HM business rules inside Core module