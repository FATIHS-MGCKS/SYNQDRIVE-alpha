# Sandbox isolation assessment (P0)

| Field | Value |
|-------|-------|
| **Question** | Can SynqDrive exercise HM virtual/simulated fleet flows without live vehicle activation, live MQTT charges, or SaaS billing side effects? |
| **P0 verdict** | **NOT_SAFE_YET** for unattended sandbox fleet certification — isolation is **configuration-dependent** and several side-effect paths remain reachable if misconfigured. |
| **Basis** | Read-only repository audit @ `7d22e19dd…`; Production **not** inspected (`PRODUCTION_ACCESS_UNAVAILABLE`). |

## Isolation dimensions

| Dimension | Intended HM sandbox behavior | SynqDrive as-is | Gap |
|-----------|------------------------------|-----------------|-----|
| REST API host | Sandbox API cluster | Switches only when `HM_*_APP_ENV=sandbox` | Default **`live`** if unset (HM-F-001) |
| OAuth identities | Separate sandbox apps | Separate env prefixes supported | Operator must provision; no CI guard |
| MQTT broker/topic | Sandbox topic namespace | Broker host **not** auto-switched; topic from env/snippet | Risk of live topic with sandbox REST or vice versa (HM-F-016) |
| Postgres HM rows | Tenant-scoped | `organization_id` on HM vehicles/links | Shared DB — sandbox + live data **can** coexist (HM-F-002) |
| Stripe / quantity billing | No charge in sandbox | Activation → lifecycle outbox → `onVehicleProvisioned` **`retroactiveAuthorized: true`** | **Commercial side effect** unless billing harness mocks/disabled (HM-F-007) |
| Fleet DELETE on offboarding | Provider revoke | `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE` gates live DELETE | Live path exists when armed (HM-F-014) |
| Webhooks | Signature required | Prod fail-closed; dev may skip if secret missing (HM-F-008) | Dev/staging misconfig can accept unsigned traffic |

## Mechanical census (supporting)

| Artifact | Note |
|----------|------|
| `evidence/SANDBOX_CANDIDATES.tsv` | 113 paths mention “sandbox/simulation”; **majority are Stripe/other domains**, not HM |
| `evidence/FILE_CENSUS.tsv` | 915 HM-tagged paths — includes tests, onboarding harnesses, admin UI |
| HM-specific sandbox tests | **No** end-to-end credentialed HM sandbox integration test in repo (see `TEST_MATRIX.md`) |

## Preconditions for **safe** sandbox fleet (PROPOSED — HM-P2)

1. Both app containers: `HM_HEALTH_APP_ENV=sandbox`, `HM_TELEMETRY_APP_ENV=sandbox`, distinct credentials, webhook secrets set.
2. MQTT topics verified from HM **sandbox** console snippets (include `sandbox` segment where applicable).
3. Deployment guard: fail boot if `NODE_ENV!=production` but HM `ENV=live` on shared non-prod databases (new — not implemented).
4. Billing: explicit sandbox policy — block or mock `VehicleRegistryLifecycleOutbox` billing dispatch for HM-sourced activations (coordinate **Billing** + **Vehicle Onboarding** authorities).
5. No `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE` on shared sandbox tenants unless provider sandbox DELETE is intended.

## Certification stance

P0 **does not** certify sandbox isolation. HM-P7 defines reproducible certification tests once HM-P1–P2 decisions and provider doc pin are complete.