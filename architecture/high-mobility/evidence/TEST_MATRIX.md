# High Mobility — test matrix (P0)

| Class | Location | Authority |
|-------|----------|-----------|
| Unit — tenant access policy | `high-mobility-tenant-access.policy.spec.ts` | **CONFIRMED** |
| Unit — MQTT payload parsing | `high-mobility-mqtt-payload.util.spec.ts` | **CONFIRMED** |
| Unit — vehicle reference util | `high-mobility-vehicle-reference.util.spec.ts` | **CONFIRMED** |
| Registration routing / shadow | `high-mobility-registration.convergence-routing.spec.ts`, `high-mobility-registration.shadow-observation.spec.ts` | **CONFIRMED** |
| HTTP security integration | `high-mobility-vehicle-register.http-security.integration.spec.ts` | **CONFIRMED** |
| Vehicle onboarding HM-only harness | `backend/src/modules/vehicle-onboarding/**/hm-only*` postgres/integration suites | **CONFIRMED** (onboarding authority) |
| Billing outbox parity | `v2b-provider-billing-outbox-parity.postgres.integration.spec.ts` | **CONFIRMED** (onboarding) |
| Lifecycle outbox processor | `vehicle-registry-lifecycle-outbox.processor.spec.ts` | **CONFIRMED** |
| Org offboarding HM disconnect | `organization-offboarding-provider-disconnect.live.spec.ts` | **CONFIRMED** (safety flags) |
| Credentialed HM sandbox E2E | **Not found** | **GAP** HM-F-013 |
| MQTT broker integration test (live/sandbox) | Admin “test connection” only — no automated CI gate | **GAP** |
| Frontend HM views | No dedicated vitest file in P0 census | **GAP** HM-F-020 |
| Production HM fleet replay | **NOT_EXECUTED** (P0 ban) | N/A |

## Proposed sandbox certification suite (HM-P7 — PROPOSED)

| ID | Scenario | Pass criteria |
|----|----------|---------------|
| HM-CERT-01 | Register sandbox VIN eligibility → clearance → webhook signed status | DB status + audit; no billing event without policy |
| HM-CERT-02 | MQTT fixture replay (recorded sandbox payloads) | Dedupe + latest state update |
| HM-CERT-03 | Duplicate `messageId` storm | Single persist |
| HM-CERT-04 | Invalid signature webhook | 401; no DB mutation |
| HM-CERT-05 | Cross-tenant VIN isolation attempt | 403/404 per policy |
| HM-CERT-06 | Replica A/B consumer leadership | No double processing beyond dedupe |
| HM-CERT-07 | Org offboarding mock disconnect | No live DELETE |

Credentialed tests require **separate Owner authorization** (explicit in P0 plan).