# Platform Admin — decision register

| ID | Topic | STATUS | EVIDENCE |
|----|-------|--------|----------|
| PAD-DEC-001 | Bootstrap authority scope (OD1) | **VALIDATED** (owner 2026-11-29) | PAD-EV-P0 |
| PAD-DEC-002 | P2A status safety principles 1–12 | **APPROVED** (OD2, 2026-11-29) | PAD-EV-P0 · R1 #2547 |
| PAD-DEC-003 | Canonical package `shared/platform-operational-status/`; evaluator in Platform Ops | **APPROVED** (owner 2026-11-29) | R1 #2547 |
| PAD-DEC-004 | Per-signal freshness TTLs vs UNKNOWN-after-response | **APPROVED_WITH_CONSTRAINTS** (OD3) | SOURCE_FRESHNESS_AUTHORITY_MATRIX.md |
| PAD-DEC-005 | Backup age policy alignment (26h/72h code vs 48h alert) | **APPROVED_DIRECTION_ONLY** (OD4) | PAD-EV-PROD-BACKUP |
| PAD-DEC-006 | Queue severity: retained `failed` count is history not live rate | **APPROVED** (OD5) | queue-monitoring.service.ts |
| PAD-DEC-007 | Replica coverage authority = Prometheus `synqdrive-backend` target set | **APPROVED_WITH_CONSTRAINTS** (OD6) | PAD-EV-PROD-PROM |
| PAD-DEC-008 | Billing signal technical vs commercial classification | **APPROVED** (OD7) | SOURCE_FRESHNESS_AUTHORITY_MATRIX.md |
| PAD-DEC-009 | Active Alertmanager criticals as fresh technical negative evidence | **APPROVED_WITH_CONSTRAINTS** (OD8) | PAD-EV-PROD-AM |
| PAD-DEC-010 | Observability separate registry row deferred | **APPROVED_DIRECTION** (OD9) | README.md |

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
| **STATUS** | **APPROVED** (OD2 owner 2026-11-29) — implemented R1 aggregation in `shared/platform-operational-status/` |
| **EVIDENCE** | PAD-EV-P0 |

---

## PAD-DEC-003 — Status contract location

| Field | Value |
|-------|-------|
| **CHANGE** | Future shared package at `shared/platform-operational-status/` (not `master-dashboard`); backend `src/synq/` re-export; frontend Vite alias — mirror evaluations pattern |
| **STATUS** | **APPROVED** — R1 #2547 implements package + `platform-operational-status.evaluator.ts` |
| **EVIDENCE** | PAD-EV-P0 |

---

## PAD-DEC-010 — Observability governance placement

| Field | Value |
|-------|-------|
| **OPTIONS** | (A) New registry row + future `architecture/observability/` authority; (B) permanent child doc under Platform Admin |
| **PROPOSAL** | **(A) deferred:** document producers here now; add inventory row `Observability (platform signals)` as `NOT_STARTED` with pointer to Platform Admin P1 matrices; split when owner approves |
| **STATUS** | **PROPOSED** |
| **EVIDENCE** | PAD-EV-P0 |