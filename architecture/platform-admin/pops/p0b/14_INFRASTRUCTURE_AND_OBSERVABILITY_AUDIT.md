# POPS-P0B — Infrastructure and observability audit

**Verdict:** **OBSERVABILITY_PLACEHOLDER_AND_FLAGS**

## Components reviewed (read-only)

- NestJS API replicas, process layout (docs + code references).
- PostgreSQL, Redis, BullMQ, optional ClickHouse.
- Nginx/TLS — deployment architecture references only.
- Prometheus/Grafana feature flags and URLs in ops **Tools** surfaces.

## Findings

- Backup/restore indicators in resilience DTO may conflate **backup created** vs **restore verified** (P0A AF — **ARCHITECTURAL_INCONSISTENCY** retained).
- Metrics freshness depends on polling/evaluator paths — same replica consistency risks as P0A (**CODE_VERIFIED**).
- Deferred platform observability workstream owns long-term metrics model; POPS shows **chips/flags** not deep observability (F05/F08).

## Prohibitions observed

No Prometheus deploy, no config changes, no recovery drills.

## Evidence

`02_P0B_DOMAIN_AUDIT_BUNDLE.md` §14; `p0a/12_RUNBOOK_OBSERVABILITY_INVENTORY.md`.