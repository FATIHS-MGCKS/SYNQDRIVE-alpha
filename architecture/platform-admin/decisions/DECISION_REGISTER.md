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
| PAD-DEC-016 | P2B authorization HTTP certification (OD-P2B-01) | **OWNER_APPROVED** — **P2B.1** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-017 | MFA policy unchanged (OD-P2B-02) | **OWNER_APPROVED** — governance only | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-018 | Global R9 cache contract (OD-P2B-03) | **OWNER_APPROVED** — **P2B.3+** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-019 | Timeout budgets 5s/8s/12s/15s/60s refresh (OD-P2B-04) | **OWNER_APPROVED_INITIAL_CONFIGURATION** — **P2B.3** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-020 | Transport cancellation (OD-P2B-05) | **OWNER_APPROVED** — **P2B.2** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-021 | No extra dashboard retries (OD-P2B-06) | **OWNER_APPROVED** — **P2B.1** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-022 | No infra/SSH in consumer APIs (OD-P2B-07) | **OWNER_APPROVED** — **P2B.4** | P2B0 architecture audit |
| PAD-DEC-023 | Canonical safe error contract (OD-P2B-08) | **OWNER_APPROVED** — **P2B.4** | P2B0 architecture audit |
| PAD-DEC-024 | Playwright P2A/P2B in permanent CI (OD-P2B-09) | **OWNER_APPROVED** — **P2B.5** | P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |
| PAD-DEC-025 | Dashboard dependency admission capacity (OD-P2B-14) | **OWNER_APPROVED** (2026-12-01) | P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md |
| PAD-DEC-026 | P2A+P2B scope acceptance (OD-P2B-15) | **OWNER_APPROVED** (2026-12-06) | P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md |
| PAD-DEC-027 | Governance reconciliation + inherited debt tracking (OD-P2B-16) | **OWNER_APPROVED** (2026-12-06) | P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md |
| PAD-DEC-028 | P2C entry authorization; P3 deferrals not blockers (OD-P2B-17) | **OWNER_APPROVED** (2026-12-06) | P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md |
| OD-P2C-01 | Remediate existing accessibility contrast violations (P2C.4 implementation) | **OWNER_APPROVED** (2026-12-07) | MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md |
| OD-P2C-02 | Locale-aware Intl formatting without unsupported currency assumptions (P2C.2) | **OWNER_APPROVED** (2026-12-07) | MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md |
| OD-P2C-03 | Localize consumer-visible status labels; preserve canonical API values | **OWNER_APPROVED** (2026-12-07) | MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md |
| OD-P2C-04 | Preserve existing polling semantics; defer optimization to P3 | **OWNER_APPROVED** (2026-12-07) | MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md |

---

## PAD-DEC-026 — OD-P2B-15 P2A and P2B scope acceptance

| Field | Value |
|-------|-------|
| ID | PAD-DEC-026 |
| Topic | OD-P2B-15 — accept P2A and P2B within defined Master Dashboard scope |
| STATUS | **OWNER_APPROVED** (2026-12-06) |
| SCOPE | Master Dashboard P2A (status safety) and P2B.1–P2B.5 (authorization, cache, timeout, error redaction, integrated certification) — not whole-platform CI |
| BASIS | Independent behavioral acceptance + exact-main CI run `47678085474` @ `19121e7c8` |
| NON_CLAIMS | No `AUTHORITY_ACTIVE`; no production certification; no waiver of VO5B/IAM/cross-product debt |
| EVIDENCE | [`P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md`](../evidence/P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md) · [`P2B6_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-06.md`](../evidence/P2B6_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-06.md) |

## PAD-DEC-027 — OD-P2B-16 governance reconciliation and inherited debt

| Field | Value |
|-------|-------|
| ID | PAD-DEC-027 |
| Topic | OD-P2B-16 — reconcile canonical governance; track inherited debt separately |
| STATUS | **OWNER_APPROVED** (2026-12-06) |
| CHANGE | Reconcile #2556 merged; ledger/CURRENT_STATE/evidence index; document VO5B/IAM/cross-product debt without new waivers |
| VO5B_EXCEPTION | One-time merge exception for PR #2556 **only** — **must not** become a permanent waiver |
| EVIDENCE | [`P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md`](../evidence/P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md) |

## OD-P2C-01 — P2C.4 contrast remediation authority (decision only)

| Field | Value |
|-------|-------|
| ID | OD-P2C-01 |
| Topic | Remediate existing accessibility contrast violations |
| STATUS | **OWNER_APPROVED** (2026-12-07) |
| IMPLEMENTATION | **P2C.4** — not P2C.1 |
| EVIDENCE | [`MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md`](../evidence/MASTER_DASHBOARD_P2C1_LOCALIZATION_2026-12-07.md) |

## OD-P2C-02 — P2C.2 Intl formatting

| Field | Value |
|-------|-------|
| ID | OD-P2C-02 |
| Topic | Locale-aware date/time/duration/currency without unsupported currency assumptions |
| STATUS | **OWNER_APPROVED** (2026-12-07) |
| IMPLEMENTATION | **P2C.2** — not P2C.1 |
| EVIDENCE | [`MASTER_DASHBOARD_P2C2_LOCALE_FORMATTING_2026-12-08.md`](../evidence/MASTER_DASHBOARD_P2C2_LOCALE_FORMATTING_2026-12-08.md) (implementation); P2C.1 doc remains scope boundary |

## OD-P2C-03 — Consumer-visible status labels

| Field | Value |
|-------|-------|
| ID | OD-P2C-03 |
| Topic | Localize consumer-visible status labels; preserve canonical API enum values |
| STATUS | **OWNER_APPROVED** (2026-12-07) |
| P2C.1 | Dashboard static copy + attention reason codes via i18n |
| P2C.3 | Remaining enum/a11y semantics |
| EVIDENCE | same P2C.1 evidence doc |

## OD-P2C-04 — Polling semantics

| Field | Value |
|-------|-------|
| ID | OD-P2C-04 |
| Topic | Preserve existing dashboard polling semantics |
| STATUS | **OWNER_APPROVED** (2026-12-07) |
| DEFERRAL | Optimization deferred to P3 (PAD-DEC-011/012 not blockers per PAD-DEC-028) |
| EVIDENCE | same P2C.1 evidence doc |

## PAD-DEC-028 — OD-P2B-17 P2C entry authorization

| Field | Value |
|-------|-------|
| ID | PAD-DEC-028 |
| Topic | OD-P2B-17 — authorize P2C entry after formal P2B governance closeout |
| STATUS | **OWNER_APPROVED** (2026-12-06) |
| P3_BLOCKERS | PAD-DEC-011 (live monitoring) and PAD-DEC-012 (platform-wide replica coverage) remain **deferred to P3** — explicitly **not** P2C entry blockers |
| EVIDENCE | [`P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md`](../evidence/P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md) |

---

## PAD-DEC-025 — OD-P2B-14 dependency admission capacity

| Field | Value |
|-------|-------|
| ID | PAD-DEC-025 |
| Topic | OD-P2B-14 bounded dashboard dependency admission |
| STATUS | **OWNER_APPROVED** (2026-12-01) |
| Scope | Dashboard composer dependencies only (not global composer mutex) |
| MAX_IN_FLIGHT_PER_DEPENDENCY_PER_REPLICA | **1** |
| CAPACITY_CONFIGURABLE | **YES** (`MASTER_DASHBOARD_P2B3_MAX_IN_FLIGHT_PER_DEPENDENCY`) |
| ADMISSION_POLICY | **FAIL_FAST** — no waiting queue |
| SLOT_RELEASE | **ACTUAL_WORK_COMPLETION_ONLY** — caller deadline does not release slot |
| REJECTED_OBSERVATION | **UNKNOWN_OR_UNAVAILABLE** via `admission_unavailable` |
| SLA claim | Initial conservative capacity — **not** a measured production SLA |
| EVIDENCE | [`P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md`](../evidence/P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md) |

---

## PAD-DEC-016 — OD-P2B-01 authorization certification

| Field | Value |
|-------|-------|
| **CHANGE** | Preserve MASTER_ADMIN dashboard boundaries; certify via real HTTP integration tests AUTH01–AUTH16 |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.1** |
| **EVIDENCE** | `backend/.../master-dashboard-p2b1-operational.http-security.integration.spec.ts`; P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md |

## PAD-DEC-017 — OD-P2B-02 MFA unchanged

| Field | Value |
|-------|-------|
| **CHANGE** | No MFA policy, metadata, enrollment, or feature-flag changes in P2B.1 |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | governance record only (P2B.1) |

## PAD-DEC-018 — OD-P2B-03 global R9 cache

| Field | Value |
|-------|-------|
| **CHANGE** | Global R9 cache only for authorization-independent sanitized observations; no principal-specific payloads in shared entries |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.3+** (not implemented P2B.1) |

## PAD-DEC-019 — OD-P2B-04 timeout budgets

| Field | Value |
|-------|-------|
| **CHANGE** | Initial budgets: dependency 5s; platform health 8s; dashboard composition 12s; frontend request 15s; refresh 60s unchanged |
| **STATUS** | **OWNER_APPROVED_INITIAL_CONFIGURATION** — not production SLAs |
| **PHASE** | **P2B.3** |

## PAD-DEC-020 — OD-P2B-05 cancellation

| Field | Value |
|-------|-------|
| **CHANGE** | Transport cancellation on logout, account switch, downgrade, supersession; preserve request-generation guards |
| **STATUS** | **OWNER_APPROVED** — **IMPLEMENTED** P2B.2 branch |
| **PHASE** | **P2B.2** |
| **EVIDENCE** | [`P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md`](../evidence/P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md); `operational-cache.p2b2.test.ts` CACHE01–CACHE20 |

## PAD-DEC-021 — OD-P2B-06 retries

| Field | Value |
|-------|-------|
| **CHANGE** | No additional automatic dashboard retries; preserve canonical auth refresh |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.1** (certification only) |

## PAD-DEC-022 — OD-P2B-07 infrastructure disclosure

| Field | Value |
|-------|-------|
| **CHANGE** | SSH/internal addresses only in restricted runbooks, not consumer API payloads |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.4** |

## PAD-DEC-023 — OD-P2B-08 error contract

| Field | Value |
|-------|-------|
| **CHANGE** | Safe codes, correlation IDs, localized messages; no raw exceptions or secrets |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.4** |

## PAD-DEC-024 — OD-P2B-09 permanent CI Playwright

| Field | Value |
|-------|-------|
| **CHANGE** | Dashboard P2A/P2B Playwright security regression in permanent CI |
| **STATUS** | **OWNER_APPROVED** |
| **PHASE** | **P2B.5** |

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