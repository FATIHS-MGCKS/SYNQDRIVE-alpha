# POPS-P1 — Contextual runbook center architecture

**Owner binding:** RUN-01 (C)

## Problem (P0B)

Relative `docs/...` URLs in incident actions route to Platform Overview — broken operator paths (F04, AF14/15).

## Target architecture

```mermaid
flowchart LR
  REG[Runbook Registry]
  MAP[Incident→Runbook mapper]
  DEL[Safe content delivery]
  INV[Investigation Progress]
  UI[Drawer Runbook panel]
  REG --> MAP --> UI
  MAP --> INV
  DEL --> UI
```

## Contextual binding

| Trigger | Behavior |
|---------|----------|
| Open incident drawer | Suggest ranked runbooks by `source_system`, severity, fingerprint tags |
| Operator selects runbook | Attach `investigationRunbookId`; start progress (`22_`) |
| No mapping | Show registry search — not empty button |

## Safe publication

| Allowed | Forbidden |
|---------|-----------|
| Curated Markdown/HTML served via authenticated admin API route | Arbitrary SPA static `docs/` path exposure |
| Versioned runbook ids | File system traversal |
| Audit on view | Public unauthenticated fetch |

## Operator prohibitions (Owner)

- No auto-resolve incident from runbook completion
- No productive remediation actions (restart queue, Stripe fix) from RUN-01 UI — links only

## Grafana coexistence

Observability tab lists infrastructure runbooks; incident drawer shows **contextual** subset (OBS-01).

## Security

Runbook content classification `internal` default; restricted runbooks require SEC-01 permissions.