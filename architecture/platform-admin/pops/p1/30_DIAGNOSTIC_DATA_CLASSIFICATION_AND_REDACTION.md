# POPS-P1 — Diagnostic data classification and redaction

**Owner binding:** SEC-01 (C), INC-03

## Classification tiers

| Tier | Examples | Exposure |
|------|----------|----------|
| T0 Public ops | Incident counts, severity | All ops viewers |
| T1 Internal | Queue names, integration slugs, org ids | `incidents.read` |
| T2 Restricted | Webhook payloads, email fragments, VIN-adjacent | Step-up + `diagnostics.restricted` |
| T3 Prohibited | Secrets, tokens, full PAN | Never returned — redact |

## Redaction pipeline

```mermaid
flowchart LR
  PROV[Provider raw bundle]
  CLS[Classifier rules]
  RED[Redactor]
  OUT[API response]
  PROV --> CLS --> RED --> OUT
```

Rules versioned per provider; tests with golden leaks prevention.

## Field tagging

Diagnostic schema optional `classification` per row — orchestrator enforces before merge.

## Under-exposure vs over-exposure (P0B)

| Issue | Resolution |
|-------|------------|
| Empty stubs (F12) | `withheld` + reason — not blank |
| NOT_RENDERED conflation | Distinguish auth vs unavailable in contract |

## Logging

Redaction applies to observability log queries (`25_`) — no raw Stripe webhook body in UI.

## GDPR alignment

Engineering targets per `ENGINEERING_COMPLIANCE_STANDARD.md` — data minimization on diagnostics fetch.