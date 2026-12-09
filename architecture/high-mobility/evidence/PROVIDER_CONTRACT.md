# High Mobility — provider contract review (P0, repository + public docs)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_HIGH_MOBILITY_P0_COMPREHENSIVE_AS_IS_AUDIT` |
| **Evidence class** | Public documentation review + repository config/client alignment |
| **Public docs access** | `docs.high-mobility.com` — targeted fetch **partial** (see HM-F-003) |
| **Repository baseline** | `origin/main` @ `7d22e19dd29733bfeabced937f9135e99ea7e416` |
| **Certification** | **NOT_CLAIMED** — documentation parity with live provider not verified in P0 |

## Sources consulted

| Source | Version / date | Result |
|--------|----------------|--------|
| SynqDrive `backend/src/config/high-mobility.config.ts` | pinned main | **CONFIRMED** dual-app OAuth + MQTT V2 env model |
| SynqDrive HM REST clients (`high-mobility-fleet.service.ts`, `high-mobility-eligibility.service.ts`, auth services) | pinned main | **CONFIRMED** `/v1/...` built atop configurable base URL |
| HM docs quickstart / environments (HTTP `.md`) | 2026-12-09 | **UNKNOWN** — request timed out during P0 agent fetch |
| HM Fleet Clearance OpenAPI (public) | not pin-verified in P0 | **GAP** — separate Owner-authorized fetch required |
| HM MQTT / stream schema docs | not pin-verified in P0 | **GAP** |

## Environment model (repository implementation)

SynqDrive implements HM **per app container** (`HM_HEALTH_APP_*`, `HM_TELEMETRY_APP_*`) with optional global MQTT fallback (`HM_MQTT_V2_*`).

| Concern | Live (code default when `ENV` unset) | Sandbox (when `ENV=sandbox`) |
|---------|----------------------------------------|------------------------------|
| REST API base | `https://api.high-mobility.com` | `https://sandbox.api.high-mobility.com` |
| OAuth token URL | `{apiBase}/access_tokens` unless `TOKEN_URL` override | same pattern |
| `ENV` default | **`live`** if unset (`e('ENV') \|\| 'live'`) | must be explicit |
| MQTT broker host | defaults `mqtt-v2.high-mobility.com` (not env-switched in code) | **same default** — topic/snippet-driven |
| MQTT topic | from HM console snippet (`MQTT_TOPIC` / global `HM_MQTT_V2_TOPIC`) | typically includes `sandbox/` segment per HM console — **not enforced in code** |

## Contract matrix (expected vs implemented)

| Provider capability | Public contract expectation (high level) | SynqDrive implementation | P0 verdict |
|---------------------|------------------------------------------|---------------------------|------------|
| OAuth2 client credentials | Per-app client id/secret; token endpoint | `HighMobilityAuthService` + per-app config; `oauthReady` gate | **ALIGNED** (code) — live credentials **not tested** |
| Fleet clearance CRUD | REST fleet vehicles; eligibility | `HighMobilityFleetService`, eligibility admin routes | **ALIGNED** (code) — provider responses **not verified** |
| Webhooks `X-HM-Signature-256` | HMAC-SHA256 over raw body | Controller reads `x-hm-signature` only — see `WEBHOOK_CONTRACT_INVESTIGATION.md` | **PARTIAL_MISMATCH** (HM-F-025) |
| MQTT V2 mTLS stream | Broker + client certs + shared subscription topic | `high-mobility-mqtt-v2.service.ts`, dual consumers | **ALIGNED** (code) — **no P0 live connection** |
| Sandbox vs live billing | Provider docs: sandbox vehicles ≠ production charges | **UNKNOWN** — public pricing/activation pages not pin-fetched in P0 | **GAP** (HM-F-003, HM-F-012) |
| Simulator / replay automation | HM marketing/docs reference sandbox testing | No dedicated HM simulator client in repo; admin “test connection” only | **GAP** (HM-F-013) |

## Credentials and scopes (names only)

See mechanical census `evidence/CONFIG_NAMES.tsv`. P0 did **not** read secret values. Dual apps imply **two** OAuth clients and **two** webhook secrets minimum for production parity.

## Owner decisions required (PROPOSED — not resolved in P0)

| ID | Topic | Phase |
|----|-------|-------|
| HM-DEC-P1-001 | Mandate `ENV=sandbox` + separate credentials for all non-production HM traffic | HM-P2 |
| HM-DEC-P1-002 | Pin-fetch Fleet Clearance OpenAPI + MQTT schema versions before sandbox certification | HM-P1 |
| HM-DEC-P1-003 | Explicit commercial rule: which HM events may trigger `BillingQuantityVehicleIntegration` in sandbox | HM-P1 |

## Cross-links

- Control plane: [`CONTROL_PLANE.md`](CONTROL_PLANE.md)
- Sandbox isolation: [`SANDBOX_ISOLATION_ASSESSMENT.md`](SANDBOX_ISOLATION_ASSESSMENT.md)
- Findings: [`../plans/P0_FINDINGS.md`](../plans/P0_FINDINGS.md)