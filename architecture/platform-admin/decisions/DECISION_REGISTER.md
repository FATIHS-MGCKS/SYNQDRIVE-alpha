# Platform Admin — decision register

| ID | Topic | STATUS | EVIDENCE |
|----|-------|--------|----------|
| PAD-DEC-001 | Bootstrap authority scope (OD1) | **VALIDATED** (owner 2026-11-29) | PAD-EV-P0 |
| PAD-DEC-002 | P2A status safety principles 1–12 | **PROPOSED** (OD2) | PAD-EV-P0 |
| PAD-DEC-003 | Canonical package `shared/platform-operational-status/`; evaluator in Platform Ops | **PROPOSED** | PAD-EV-P0 |
| PAD-DEC-004 | Per-signal freshness TTLs vs UNKNOWN-after-response | **PROPOSED** (OD3) | operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md |
| PAD-DEC-005 | Backup age policy alignment (26h/72h code vs 48h alert) | **PROPOSED** (OD4) | PAD-EV-PROD-BACKUP |
| PAD-DEC-006 | Queue severity: retained `failed` count is history not live rate | **PROPOSED** (OD5) | backend queue-monitoring.service.ts |
| PAD-DEC-007 | Replica coverage authority = Prometheus `synqdrive-backend` target set | **PROPOSED** (OD6) | PAD-EV-PROD-PROM |
| PAD-DEC-008 | Billing signal technical vs commercial classification | **PROPOSED** (OD7) | operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md |
| PAD-DEC-009 | Active Alertmanager criticals as fresh technical negative evidence | **PROPOSED** (OD8) | PAD-EV-PROD-AM |
| PAD-DEC-010 | Observability separate registry row deferred; documented under Platform Admin until split approved | **PROPOSED** | README.md |

---

## PAD-DEC-001 — OD1 bootstrap scope

| Field | Value |
|-------|-------|
| **BEFORE** | Registry `NOT_STARTED`; no authority directory |
| **WHY** | P2A blocked on missing module authority per MODULE_AUTHORITY_STANDARD |
| **CHANGE** | Bootstrap `architecture/platform-admin/`; promote registry to `AUDIT_IN_PROGRESS` |
| **STATUS** | **VALIDATED** — owner granted OD1 |
| **EVIDENCE** | PAD-EV-P0 |

---

## PAD-DEC-002 — OD2 status principles

| Field | Value |
|-------|-------|
| **CHANGE** | Adopt P2A principles: fresh negative first; HEALTHY requires complete fresh required coverage; separate last-known; commercial vs technical |
| **STATUS** | **PROPOSED** — await explicit owner sign-off beyond bootstrap |
| **EVIDENCE** | PAD-EV-P0 |

---

## PAD-DEC-003 — Status contract location

| Field | Value |
|-------|-------|
| **CHANGE** | Future shared package at `shared/platform-operational-status/` (not `master-dashboard`); backend `src/synq/` re-export; frontend Vite alias — mirror evaluations pattern |
| **STATUS** | **PROPOSED** — no implementation in authority PR |
| **EVIDENCE** | PAD-EV-P0 |

---

## PAD-DEC-010 — Observability governance placement

| Field | Value |
|-------|-------|
| **OPTIONS** | (A) New registry row + future `architecture/observability/` authority; (B) permanent child doc under Platform Admin |
| **PROPOSAL** | **(A) deferred:** document producers here now; add inventory row `Observability (platform signals)` as `NOT_STARTED` with pointer to Platform Admin P1 matrices; split when owner approves |
| **STATUS** | **PROPOSED** |
| **EVIDENCE** | PAD-EV-P0 |