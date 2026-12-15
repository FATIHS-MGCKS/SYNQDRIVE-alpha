# POPS — Implementation phase register (POPS-P3 … POPS-RELEASE)

**Execution:** Inactive until Final Owner Plan Admission.  
**Subphase contract:** Individual contracts for all **50** subphases: [`IMPLEMENTATION_SUBPHASE_CONTRACTS.md`](IMPLEMENTATION_SUBPHASE_CONTRACTS.md). Policy template: [`40_AUTONOMOUS_EXECUTION_AND_MERGE_POLICY.md`](40_AUTONOMOUS_EXECUTION_AND_MERGE_POLICY.md).

## Phase summary

| Phase | Title | Primary Owner Decisions | Hard deps |
|-------|-------|-------------------------|-----------|
| **POPS-P3** | Foundation + contracts + IAM design | OD-14, SEC-01, XWS-01 | P2 admitted |
| **POPS-P4** | Incident persistence + lifecycle | INC-01, INC-02, OD-13, OD-12 | P3 |
| **POPS-P5** | Ingestion + Health Authority core | INC-01, HEALTH-01, OD-17 | P4 |
| **POPS-P6** | Read APIs + diagnostic framework | INC-03, INC-02, SEC-01 | P4, P5 |
| **POPS-P7** | Operations Center frontend (5 tabs) | NAV-01, NAV-02, I18N-01 | P6 |
| **POPS-P8** | Runbooks + shared investigation | RUN-01, OD-16 | P6, P7 partial |
| **POPS-P9** | Observability + secure export | OBS-01, OD-15 | P6, OD-14 |
| **POPS-P10** | Retention + maintenance hardening | OD-12, OD-17 | P4, P5 |
| **POPS-P11** | Master Dashboard integration + migration prep | XWS-01, OD-18 | P6, bilateral gates |
| **POPS-P12** | Direct migration certification (non-prod) | OD-18 | P11 |
| **POPS-P13** | Terminal certification | All 19 ODs | P7–P12 |
| **POPS-RELEASE** | Owner-gated production deploy | OD-19 | P13 PASS + DSRG |

## Subphase register

| Subphase ID | Phase | Title | Owner decisions | Findings (sample) |
|-------------|-------|-------|-----------------|-------------------|
| POPS-P3.1 | P3 | Architecture authority + module registry updates | — | DOC |
| POPS-P3.2 | P3 | Shared contract stubs (`OperationalIncidentReadV1`, `PlatformHealthReadV1`) | XWS-01 | F09 |
| POPS-P3.3 | P3 | IAM permission mapping implementation design | OD-14 | — |
| POPS-P3.4 | P3 | Test harness foundation + feature flags registry | — | — |
| POPS-P4.1 | P4 | Prisma incident schema + migrations (expand-only) | INC-01 | F23, F07 |
| POPS-P4.2 | P4 | Incident event stream + idempotency store | INC-02, OD-13 | F11, P0B-AF01 |
| POPS-P4.3 | P4 | Lifecycle FSM + admin reopen | OD-13 | AF09 |
| POPS-P4.4 | P4 | Temporal fields + provenance | INC-02 | F08, F13 |
| POPS-P4.5 | P4 | Recurrence groups + fingerprint semantics | OD-13 | — |
| POPS-P5.1 | P5 | Billing ingestion adapter | XWS-01, INC-01 | P0B-AF04, F17 |
| POPS-P5.2 | P5 | Support ingestion adapter | XWS-01 | AF02 |
| POPS-P5.3 | P5 | Monitoring/worker/infra signal adapters | INC-01, HEALTH-01 | F14, F20 |
| POPS-P5.4 | P5 | Health Authority publisher + dimension matrix | HEALTH-01 | F25, F18 |
| POPS-P5.5 | P5 | Scoped maintenance persistence | OD-17 | F25 |
| POPS-P5.6 | P5 | Deprecate `computeGlobalState` authority path | HEALTH-01, XWS-01 | F25, XWS-04 |
| POPS-P6.1 | P6 | Incident read API v1 | INC-01, INC-02 | AF13 |
| POPS-P6.2 | P6 | Health read API | HEALTH-01 | P0B-AF02 |
| POPS-P6.3 | P6 | Diagnostic orchestrator + provider registry | INC-03 | F12 |
| POPS-P6.4 | P6 | BillingProvider | INC-03 | F17 |
| POPS-P6.5 | P6 | Monitoring/Telemetry/Worker/Infra providers | INC-03 | F15, F16, P0B-AF08 |
| POPS-P6.6 | P6 | Support + communication providers | INC-03 | — |
| POPS-P7.1 | P7 | Five-tab IA + `opsTab` routing | NAV-02 | F05, F10 |
| POPS-P7.2 | P7 | Incidents tab + context drawer | NAV-01, NAV-02 | F03, F06, F19 |
| POPS-P7.3 | P7 | Overview tab canonical summaries | NAV-02, HEALTH-01 | F26, AF07 |
| POPS-P7.4 | P7 | System & Infrastructure tab | NAV-02 | — |
| POPS-P7.5 | P7 | Integrations tab (read-only ops) | HEALTH-01, `17_` | F22 |
| POPS-P7.6 | P7 | Observability tab shell | OBS-01 | AF12 |
| POPS-P7.7 | P7 | Nine-locale + a11y pass | I18N-01 | F01, F02, P0B-AF14 |
| POPS-P7.8 | P7 | Mandatory visual regression (F10) | NAV-02 | F10 |
| POPS-P8.1 | P8 | Runbook registry + safe delivery | RUN-01 | F04, AF14 |
| POPS-P8.2 | P8 | Shared investigation progress (OD-16 B) | OD-16 | — |
| POPS-P8.3 | P8 | Investigation audit + retention hooks | OD-12, SEC-01 | — |
| POPS-P9.1 | P9 | Native metrics surfacing | OBS-01 | — |
| POPS-P9.2 | P9 | Grafana deeplink gateway | OBS-01 | AF15, AF12 |
| POPS-P9.3 | P9 | Authorized bounded logs | OBS-01, SEC-01 | — |
| POPS-P9.4 | P9 | Secure export profiles (PDF/CSV) | OD-15 | — |
| POPS-P10.1 | P10 | Retention worker + tiers | OD-12 | F23 |
| POPS-P10.2 | P10 | Diagnostic snapshot expiry | OD-12 | — |
| POPS-P10.3 | P10 | Anonymized statistics aggregation | OD-12 | — |
| POPS-P10.4 | P10 | Performance + cache budgets | `27_`, `30_` | F20, P0B-AF13 |
| POPS-P11.1 | P11 | Action Center incident consumer adapter | XWS-01 | AF05, XWS-03 |
| POPS-P11.2 | P11 | Dashboard operational path dual-read compare (non-prod + pre-cutover) | OD-18 | F09 |
| POPS-P11.3 | P11 | Bilateral Billing KPI acceptance | XWS-01 | XWS-01 |
| POPS-P11.4 | P11 | Bilateral MAD regression | XWS-01 | — |
| POPS-P11.5 | P11 | Legacy projection retirement plan execution | OD-18 | AF10 |
| POPS-P12.1 | P12 | Representative data migration drill | OD-18 | F07 |
| POPS-P12.2 | P12 | Rollback drill + forward-fix validation | OD-18 | — |
| POPS-P13.1 | P13 | Full regression + security cert | All | `37_`, `38_` |
| POPS-P13.2 | P13 | Terminal evidence package | OD-19 | `41_` |
| POPS-RELEASE.1 | RELEASE | DSRG deploy + post-deploy verification | OD-19 | `42_`, `44_` |

## Counts

| Metric | Value |
|--------|------:|
| Implementation phases (P3–P13) | **11** |
| Implementation subphases | **49** |
| Release subphases | **1** (`POPS-RELEASE.1`) |
| **All subphase identifiers total** | **50** |

### COMPLETE_PHASE_IDENTIFIER_LIST

POPS-P3, POPS-P4, POPS-P5, POPS-P6, POPS-P7, POPS-P8, POPS-P9, POPS-P10, POPS-P11, POPS-P12, POPS-P13, POPS-RELEASE

### COMPLETE_SUBPHASE_IDENTIFIER_LIST

POPS-P3.1, POPS-P3.2, POPS-P3.3, POPS-P3.4, POPS-P4.1, POPS-P4.2, POPS-P4.3, POPS-P4.4, POPS-P4.5, POPS-P5.1, POPS-P5.2, POPS-P5.3, POPS-P5.4, POPS-P5.5, POPS-P5.6, POPS-P6.1, POPS-P6.2, POPS-P6.3, POPS-P6.4, POPS-P6.5, POPS-P6.6, POPS-P7.1, POPS-P7.2, POPS-P7.3, POPS-P7.4, POPS-P7.5, POPS-P7.6, POPS-P7.7, POPS-P7.8, POPS-P8.1, POPS-P8.2, POPS-P8.3, POPS-P9.1, POPS-P9.2, POPS-P9.3, POPS-P9.4, POPS-P10.1, POPS-P10.2, POPS-P10.3, POPS-P10.4, POPS-P11.1, POPS-P11.2, POPS-P11.3, POPS-P11.4, POPS-P11.5, POPS-P12.1, POPS-P12.2, POPS-P13.1, POPS-P13.2, POPS-RELEASE.1

Canonical copy: [`50_SUBPHASE_INVENTORY_CANONICAL.md`](50_SUBPHASE_INVENTORY_CANONICAL.md).