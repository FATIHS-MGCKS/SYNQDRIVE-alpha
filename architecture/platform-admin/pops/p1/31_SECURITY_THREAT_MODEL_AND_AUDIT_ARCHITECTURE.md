# POPS-P1 — Security threat model and audit architecture

**Owner binding:** SEC-01 (C)  
**Baseline:** `p0b/19_SECURITY_AND_AUTHORIZATION_AUDIT.md`

## Threat actors

| Actor | Capability | Goal |
|-------|------------|------|
| Authenticated master operator | Legitimate API | Investigate incidents |
| Compromised staff account | Stolen session | Exfiltrate diagnostics |
| External attacker | No master auth | Probe endpoints |

## STRIDE summary

| Threat | Mitigation |
|--------|------------|
| Spoofing | Central IAM, service tokens for ingestion |
| Tampering | Optimistic locking, append-only events |
| Repudiation | Central audit log for lifecycle + sensitive reads |
| Information disclosure | Classification (`30_`), step-up, fail closed |
| DoS | Rate limits on log query and list endpoints |
| Elevation | No ops endpoints in rental guard context |

## Audit events (minimum)

| Event | Payload |
|-------|---------|
| `incident.lifecycle.transition` | from/to, actor, incidentId |
| `diagnostics.restricted.view` | providerId, fields requested |
| `observability.log.query` | query hash, row count |
| `runbook.view` | runbookId, version |

Retention **pending Owner** (`38_`).

## Deep link threats

Malformed `incidentId` → 404 without org enumeration. Grafana links validated against allowlist host.

## Non-goals

Penetration test certification — not claimed in P1.