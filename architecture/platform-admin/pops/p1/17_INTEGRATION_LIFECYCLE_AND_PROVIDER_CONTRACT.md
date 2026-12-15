# POPS-P1 — Integration lifecycle and provider contract

**Owner binding:** HEALTH-01 (partial), INC-03, XWS-01  
**External authority:** HM-P3 exclusivity/disconnect (`00_` § drift)

## Scope

Operations Center **Integrations** tab (`opsTab=integrations`) — read-only operational lifecycle for platform integrations (DIMO, HM, Stripe, Resend, etc.).

## Lifecycle states (presentation)

`not_configured` → `configured` → `connected` → `degraded` → `disconnected`

States sourced from **domain integration services** — POPS does not own OAuth or webhook registration.

## Read contract: `IntegrationOperationalReadV1`

| Field | Source |
|-------|--------|
| `integrationId` | Canonical slug registry |
| `activation` | Entitlements / product license |
| `healthStatus` | Health dimension slice |
| `lastSuccessfulSyncAt` | Domain telemetry |
| `openIncidentIds` | Incident Authority query by domain ref |
| `diagnosticProviderId` | `12_` |

## Monitoring relationship

Poll failures create **monitoring/telemetry incidents** and integration dimension degradation — consistent thresholds (`09_` P0B).

## HM-P3 note

Disconnect scope and exclusivity documented in HM merge artifacts — POPS UI surfaces **status** only; no HM onboarding wizard duplication.

## Provider obligations

Integration diagnostic providers return:

- Connection test summary (cached)
- Recent error codes (redacted)
- Link to integration admin route

## Findings addressed

| ID | Target |
|----|--------|
| F22 | Formal contract replaces ad hoc DTO fields |
| AF07 | Overview slice alignment with summary cards |