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
| PAD-DEC-011 | Live monitoring authority (OD-R2-01) | **OWNER_APPROVED_DEFER_TO_P3** (2026-11-30) | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |
| PAD-DEC-012 | Platform-wide coverage + HEALTHY waiver (OD-R2-02) | **OWNER_APPROVED_DEFER_TO_P3** (2026-11-30) | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |
| PAD-DEC-013 | Verification observation-time only (OD-R2-03) | **OWNER_APPROVED** (2026-11-30) | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |
| PAD-DEC-014 | Stable incident/source identities (OD-R2-04) | **OWNER_APPROVED** (2026-11-30) | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |
| PAD-DEC-015 | Same-signal critical resolution (OD-R2-05) | **OWNER_APPROVED** (2026-11-30) | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

---

## PAD-DEC-011 — OD-R2-01 live monitoring authority

| Field | Value |
|-------|-------|
| **CHANGE** | Establish authoritative live monitoring during **P3** only; P2A must not fabricate monitoring freshness from historical windows or composition timestamps |
| **STATUS** | **OWNER_APPROVED_DEFER_TO_P3** |
| **EVIDENCE** | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

## PAD-DEC-012 — OD-R2-02 platform-wide coverage + temporary HEALTHY waiver

| Field | Value |
|-------|-------|
| **CHANGE** | Platform-wide readiness/replica coverage in **P3**; separate shared Redis backlog from replica-local consumer liveness; P2A fail-closed on verified platform HEALTHY until P3 |
| **WAIVER** | Explicit owner-accepted limitation — does not permit false UNKNOWN to hide confirmed negative evidence |
| **REMOVAL** | Verified live monitoring + platform-wide coverage authority (P3 deliverables) |
| **STATUS** | **OWNER_APPROVED_DEFER_TO_P3** |
| **EVIDENCE** | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

## PAD-DEC-013 — OD-R2-03 verification lifecycle

| Field | Value |
|-------|-------|
| **CHANGE** | Without authoritative source validity, certify status only at attested observation time; separate receipt verification from wall-clock current validity |
| **STATUS** | **OWNER_APPROVED** |
| **EVIDENCE** | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

## PAD-DEC-014 — OD-R2-04 incident identity

| Field | Value |
|-------|-------|
| **CHANGE** | Prohibit positional `inc-N`, presentation-derived, or translated summary identities; stable source-derived IDs across sort/filter/localization |
| **STATUS** | **OWNER_APPROVED** |
| **EVIDENCE** | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

## PAD-DEC-015 — OD-R2-05 critical history resolution

| Field | Value |
|-------|-------|
| **CHANGE** | Retained critical evidence resolves only via fresh authoritative healthy evidence for the **same** signal, explicit incident resolution, or verified complete coverage establishing absence |
| **STATUS** | **OWNER_APPROVED** |
| **EVIDENCE** | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md |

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