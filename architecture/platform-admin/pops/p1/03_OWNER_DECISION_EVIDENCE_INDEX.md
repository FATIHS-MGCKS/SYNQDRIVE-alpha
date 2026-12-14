# POPS-P1 — Owner Decision evidence index

**Purpose:** Map each **approved** Owner Decision (INC-01 … SEC-01) to mandate evidence, P0B audit anchors, and P1 specification deliverables.  
**Binding register:** `02_APPROVED_OWNER_DECISION_REGISTER.md`  
**Not in scope:** Invented approvals beyond the **11** recorded decisions.

## Evidence sources

| Source | Role |
|--------|------|
| Owner operation control block (2026-12-15) | Primary approval for options B+D / C per decision ID |
| `p0b/24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` | Superseded proposals — trace only |
| `p0b/03_COMPLETE_FINDINGS_REGISTER.md` | Finding IDs motivating decisions |
| `p0b/06_MASTER_DASHBOARD_CROSS_AUTHORITY_AUDIT.md` | XWS-01..04 conflict inventory |
| `00_P1_ADMISSION_AND_BASELINE.md` | Admission gate `POPS_P1_AUTHORIZED: YES` |

## Decision → evidence → P1 deliverables

| Decision | Approved option | P0B / P0A evidence (representative) | P1 primary specs | Regression / certification hooks |
|----------|-----------------|--------------------------------------|------------------|----------------------------------|
| **INC-01** | B + D | F23, AF09, AF17, P0B-AF10; `07_INCIDENT_ARCHITECTURE_*` | `05_`–`08_`, `33_` | Dual-read diff telemetry; consumer inventory (`01_` § migration) |
| **INC-02** | C | F08, F11, F13, P0B-AF01; `08_TEMPORAL_INTEGRITY_*` | `10_` | Timestamp contract tests; no refresh-reset ages |
| **INC-03** | C | F12, F15, P0B-AF08/10; `10_INCIDENT_DIAGNOSTIC_*` | `11_`–`12_` | Provider contract conformance; non-empty diagnostics policy |
| **XWS-01** | B | F09, AF05, P0B-AF04; `06_MASTER_DASHBOARD_*` | `13_`–`14_`, `26_`, `33_` | Cross-surface incident parity; Action Center health input |
| **HEALTH-01** | C | F14, F18, F25, P0B-AF07; `09_HEALTH_AGGREGATION_*` | `15_`–`16_` | Six-dimension explainability; evaluator reuse attestation |
| **NAV-01** | B | F03, F24; `16_FRONTEND_NAVIGATION_*` | `19_`, `20_` | F03 deep-link regression matrix |
| **NAV-02** | C | F05, F20, P0B-AF13; IA audits | `18_`, `19_`, `20_` | Tab-scoped polling; five-tab route contract |
| **RUN-01** | C | F04, AF14/15; `15_RUNBOOK_AND_GRAFANA_*` | `21_`–`22_` | Safe publication; investigation progress persistence |
| **I18N-01** | C | F01, P0B-AF11/14; `18_NINE_LOCALE_*` | `23_` | `npm run i18n:check`; nine-locale key parity |
| **OBS-01** | C | AF12, AF15; `14_INFRASTRUCTURE_*` | `24_`–`25_` | Grafana deep-link contract; bounded log gateway |
| **SEC-01** | C | `19_SECURITY_*`; diagnostic gaps | `29_`–`31_`, `30_` | Fail-closed IAM; step-up for restricted fields |

## Cross-decision dependencies

```mermaid
flowchart LR
  INC01[INC-01 persistence] --> INC02[INC-02 temporal]
  INC01 --> INC03[INC-03 diagnostics]
  INC01 --> XWS01[XWS-01 read contracts]
  XWS01 --> HEALTH01[HEALTH-01 health read]
  INC03 --> SEC01[SEC-01 redaction]
  NAV02[NAV-02 IA] --> NAV01[NAV-01 drawer]
  RUN01[RUN-01 runbooks] --> INC01
  OBS01[OBS-01 hybrid obs] --> SEC01
  I18N01[I18N-01] --> INC01
```

## P0B conflict XWS-01..04 — decision binding

| Conflict ID | Owner decision | Resolution spec |
|-------------|----------------|-----------------|
| XWS-01 (billing ingress) | XWS-01 | `14_` § billing bilateral producer |
| XWS-02 (support suppressed in Ops) | XWS-01 | `14_` § support snapshot parity |
| XWS-03 (Action Center health stub) | XWS-01 + HEALTH-01 | `14_`, `15_` |
| XWS-04 (triple health narrative) | HEALTH-01 | `16_`, `14_` |

## Items explicitly **not** approved in P1

Retention durations, new permission slug enumeration, export-to-CSV scope, and Prisma migration execution remain **open** — see `38_REMAINING_OWNER_DECISIONS_AND_OPEN_CONSTRAINTS.md`.