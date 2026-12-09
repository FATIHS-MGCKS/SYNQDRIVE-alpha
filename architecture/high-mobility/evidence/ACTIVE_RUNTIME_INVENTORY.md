# HM curated active-runtime inventory (P0)

Mechanical census (`FILE_CENSUS.tsv`, 915 paths) includes architecture memos, onboarding harnesses, and historical references. This curated list is **active NestJS HM module + workers + Master HM UI** on audited `main` codebase.

## Backend module (`backend/src/modules/high-mobility/`)

| Class | Paths | Reachability |
|-------|-------|----------------|
| **Active controllers** | `high-mobility-admin.controller.ts`, `high-mobility-vehicle-register.controller.ts`, `high-mobility-webhook.controller.ts`, `high-mobility-diagnostics.controller.ts`, `compatibility/hm-compatibility.controller.ts` | Mounted when app boots |
| **Fleet / eligibility / auth** | `high-mobility-fleet.service.ts`, `high-mobility-eligibility.service.ts`, `high-mobility-auth.service.ts`, `*-health-app-auth.service.ts`, `*-telemetry-app-auth.service.ts`, `high-mobility-telemetry-app-fleet.service.ts` | OAuth-gated REST |
| **Registration / activation** | `high-mobility-registration.service.ts`, `high-mobility-vehicle-activation.service.ts`, `high-mobility-vehicle-link.service.ts` | Convergence flag default off |
| **Ingestion** | `*-health-app-ingestion.service.ts`, `*-telemetry-app-ingestion.service.ts`, `*-mqtt-consumer.service.ts`, `high-mobility-mqtt-v2.service.ts`, `high-mobility-mqtt-base.ts` | MQTT when `mqttReady` |
| **Routing (stub)** | `high-mobility-telemetry-routing.service.ts` | Logs only — no downstream |
| **Webhooks** | `high-mobility-webhook.service.ts` | Public integration routes |
| **Support** | `hm-signal-usage`, app-config, stream-config, oem-routing, tenant-access policy, DTOs, module | Always loaded with module |

## Workers

| Scheduler | Path |
|-----------|------|
| Health REST polling | `backend/src/workers/schedulers/hm-health-polling.scheduler.ts` |

## Frontend (Master Admin)

| Component | Path |
|-----------|------|
| HM Data | `frontend/src/master/components/HighMobilityDataView.tsx` |
| HM Compatibility | `frontend/src/master/components/HighMobilityCompatibilityView.tsx` |

## Explicitly excluded from “active HM runtime”

- V2B-only postgres harnesses under `vehicle-onboarding/` (test infrastructure)
- `architecture/**/*.md` evidence (non-runtime)
- Generic Stripe sandbox scripts in `SANDBOX_CANDIDATES.tsv`

**Limitation:** Production enablement of MQTT/OAuth per replica is **UNKNOWN** without Production audit (HM-F-012).