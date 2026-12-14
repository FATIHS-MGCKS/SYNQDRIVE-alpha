# POPS-P1 — Approved Owner Decision Register (canonical)

**Status:** BINDING for target architecture (Owner mandate 2026-12-15).  
**Candidate superseded:** `p0b/24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` (proposals only).

| ID | Approved option | Scope summary | Primary deliverables |
|----|-----------------|---------------|----------------------|
| **INC-01** | **B + D** | Central persisted Incident Authority; federated domain diagnostics | `05_`–`09_`, `33_` |
| **INC-02** | **C** | Full persisted event chronology; authoritative timestamps | `10_` |
| **INC-03** | **C** | Modular Diagnostic Providers + canonical contract | `11_`–`12_` |
| **XWS-01** | **B** | Separate surfaces; unified canonical operational authorities | `13_`–`14_`, `33_` |
| **HEALTH-01** | **C** | Multi-dimensional canonical Health Authority | `15_`–`16_` |
| **NAV-01** | **B** | Context-preserving drawer + deep links | `19_` |
| **NAV-02** | **C** | Five-tab Operations Center IA | `18_`, `19_`, `20_` |
| **RUN-01** | **C** | Contextual Runbook Center + investigation progress | `21_`–`22_` |
| **I18N-01** | **C** | Semantic end-to-end nine-locale localization | `23_` |
| **OBS-01** | **C** | Hybrid observability (native + Grafana + bounded logs) | `24_`–`25_` |
| **SEC-01** | **C** | Defense-in-depth via central IAM | `29_`–`31_` |

## Per-decision records

### INC-01 — Central Incident Hybrid Architecture

- **Approval evidence:** Owner operation control block INC-01 (`APPROVED_OPTION: B + D`).
- **Binding requirements:** PostgreSQL-backed incident lifecycle owner; stable IDs; fingerprints; dedupe/correlation; ack/investigate/recover/resolve; retention; idempotent ingestion; single authoritative incident system after migration; inventory all `buildDashboardIncidents()` consumers.
- **Implementation restriction:** No Prisma migration in P1.
- **Cross-workstream:** Billing, telemetry, monitoring remain record owners — references only.

### INC-02 — Complete Persisted Temporal Integrity

- **Approval evidence:** Owner mandate INC-02 option C.
- **Binding requirements:** `occurredAt`, `firstDetectedAt`, `lastOccurredAt`, `lastObservedAt`, `acknowledgedAt`, `lastStateChangedAt`, `recoveredAt`, `resolvedAt`, `evaluatedAt` semantics; no refresh-reset ages; no poll-as-occurrence; UTC storage; localized display.
- **Migration:** Unknown onset marked non-authoritative — never fabricated.

### INC-03 — Complete Modular Incident Diagnostics

- **Approval evidence:** Owner mandate INC-03 option C.
- **Binding requirements:** Canonical diagnostic contract; provider isolation; on-demand expensive diagnostics; overview/diagnostics/history/guidance UX; no empty shells; suspected ≠ confirmed root cause.

### XWS-01 — Shared Canonical Authorities & Master Dashboard Preservation

- **Approval evidence:** Owner mandate XWS-01 option B.
- **Binding requirements:** Preserve PAD-DEC / OD-MD / Action Center / Attention Aggregator / KPI ports; resolve P0B conflicts **XWS-01..04** (billing ingress, support, health inputs, global health narrative); shared identity/severity/status/timestamp invariants for same incident context.

### HEALTH-01 — Multi-Dimensional Canonical Health Authority

- **Approval evidence:** Owner mandate HEALTH-01 option C.
- **Binding requirements:** Six dimensions minimum; activation vs health separation; optional integration non-penalty; explainable degraded/critical; reuse existing evaluators — no competing engines.

### NAV-01 — Context-Preserving Responsive Drawer

- **Approval evidence:** Owner mandate NAV-01 option B.
- **Binding requirements:** Drawer must not replace overview section; URL contract; F03 regression scenarios mandatory.

### NAV-02 — Modular Operations Center (five tabs)

- **Approval evidence:** Owner mandate NAV-02 option C.
- **Binding requirements:** Overview | Incidents | System & Infrastructure | Integrations | Observability; single incident inventory; coordinated refresh; WCAG 2.2 AA target.

### RUN-01 — Contextual Runbook Center

- **Approval evidence:** Owner mandate RUN-01 option C.
- **Binding requirements:** Registry + versioning; persisted investigation progress; no auto-resolve; no productive remediation; safe publication (no arbitrary `docs/` SPA exposure).

### I18N-01 — Semantic End-to-End Localization

- **Approval evidence:** Owner mandate I18N-01 option C.
- **Binding requirements:** All 9 locales; semantic message IDs in persistence; central `frontend/src/i18n/*` only.

### OBS-01 — Hybrid Observability Architecture

- **Approval evidence:** Owner mandate OBS-01 option C.
- **Binding requirements:** Observability gateway logical boundary; Grafana contextual deep links; bounded authorized logs; no new VPS/paid monitoring prerequisite.

### SEC-01 — Defense-in-Depth Security

- **Approval evidence:** Owner mandate SEC-01 option C.
- **Binding requirements:** Central IAM; step-up MFA for sensitive diagnostics; field classification; central security audit; fail-closed.

## Technical design vs Owner approval

Coordinator-specified module placement, exact route paths, and Prisma table names are **design choices** subordinate to this register unless they contradict an approved decision.

## Pending Owner decisions (not in 11)

See `38_REMAINING_OWNER_DECISIONS_AND_OPEN_CONSTRAINTS.md` (retention durations, exact permission slug additions, optional export scope).