# High Mobility — downstream consumers (P0)

HM is a **Core** provider adapter. Rental consumes Core vehicle/health intelligence via existing modules — no Rental-owned HM fork.

## Confirmed edges (repository)

| Downstream | Relationship | Sandbox-testable without live HM? |
|------------|--------------|-----------------------------------|
| **Vehicle Onboarding / Registry** | HM registration, activation, data-source links, lifecycle outbox | **Partial** — Postgres harnesses under `vehicle-onboarding/`; provider API mocked |
| **Billing (quantity)** | Activation outbox → `BillingQuantityVehicleIntegration.onVehicleProvisioned` | **Risk** — retroactive flag; needs billing sandbox policy |
| **Vehicle Provider Consent** | Webhook + registration consent gates | Unit/integration with mocks |
| **HmSignalUsage → health surfaces** | Bridges MQTT health into usage windows | MQTT fixture tests (`mqtt-payload.util.spec.ts`) |
| **Rental Health** | Imports HM module services for fleet health aggregation | Consumer — no HM ingest ownership |
| **Vehicle Intelligence** | HM references in routing (platform) | Read paths only in P0 scope |
| **Vehicle Device Connectivity** | Bounded audit: HM not in Phase 1 connectivity runtime | HM-only vehicles lack DIMO-style `connectivityRuntime` |
| **Trip Detection / DIMO** | **Not wired** from HM telemetry routing | N/A until HM-P4/P5 |
| **ATE / EED / Tankstellenerkennung** | No direct HM fuel/trip canonical path in code | N/A |
| **Master Platform Admin** | Readiness + operational composition may reference integration health | Indirect |
| **Activity log / audit** | Webhook mutations audited | Mockable |

## Unsupported or deferred inputs

Full telemetry normalized DTO fields (location, ignition, fuel, DTC raw map) are **stored/ logged** but **not** consumed by trip FSM or DS4 pipelines (telemetry routing stubs).

## Regression risks for future sandbox fleet

1. Accidental billing quantity creation on synthetic activations.
2. Mixed `HmSourceMode` vehicles in one org confusing rental health aggregation.
3. Enabling canonical HM_ONLY without convergence port wiring → hard fail in registration service.
4. Live provider DELETE during org offboarding against sandbox tenants if live disconnect flag set.

## Ownership rule (binding monorepo)

Core **must not** depend on Rental business services. HM module correctly lives under Core `backend/src/modules/high-mobility/`. Cross-domain billing/onboarding coupling is via documented onboarding outbox — **Billing** authority owns commercial semantics.