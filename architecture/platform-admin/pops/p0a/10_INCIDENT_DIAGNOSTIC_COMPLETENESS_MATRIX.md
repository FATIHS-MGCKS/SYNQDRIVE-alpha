# POPS-P0A — Incident diagnostic completeness matrix

| Incident type | Summary in UI | Root cause | Affected entities | Metrics | Runbook | Backend gap |
|---------------|---------------|------------|-------------------|---------|---------|---------------|
| Stripe webhook failures | Alert summary | PARTIAL | Rare in incident list | Monitoring | Generic alertmanager doc | Classification in billing admin |
| Reconciliation drift | Count text | COUNT ONLY | No org/entity list | Count | Billing blueprint URL | No drift DTO on incident |
| Telemetry poll failure | Per-alert | PARTIAL | No vehicle list in incident | Poll logs exist | DIMO blueprint | Projection does not expand vehicles |
| Enrichment stuck | Generic alert | PARTIAL | No queue/job ids | Queue endpoints | alertmanager | Drawer not wired to queues |
| Queue critical | Source incident | PARTIAL | Queue list elsewhere | Yes on processing tab | alertmanager | Not linked from drawer |
| Resilience / backup | Source incident | PARTIAL | Resilience tab | External | DR doc | |
| Infra (nginx/tls) | Service row unknown | NO | — | Prometheus | — | Readiness mapping incomplete |

## Empty diagnostics (F12) — root cause

**CODE_VERIFIED:** `enrichIncidents` sets `diagnostics: { serviceId, timestamp }` only; UI renders section if object truthy but displays fields only when `correlationId`, `requestId`, or `lastError` present → **empty `<dl>`**.

## Security vs missing data

P0A did not weaken auth. Some detail may be **intentionally** limited to Master Admin; P0B must validate whether vehicle/org billing detail is blocked by policy vs not implemented.

## P0B evidence required

- API JSON samples per incident type from staging or production (redacted).
- Authorization matrix for billing drift rows, poll failure details, job IDs.