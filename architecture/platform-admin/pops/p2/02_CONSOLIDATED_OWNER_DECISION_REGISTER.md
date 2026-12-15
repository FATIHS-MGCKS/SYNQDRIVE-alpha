# POPS-P2 — Consolidated Owner Decision Register (19 approved)

**Authority:** Owner mandate `SYNQDRIVE_POPS_P2_MASTER_IMPLEMENTATION_PLAN` (2026-12-15).  
**P1 register preserved:** [`../p1/02_APPROVED_OWNER_DECISION_REGISTER.md`](../p1/02_APPROVED_OWNER_DECISION_REGISTER.md) (11 decisions) — not rewritten.

| ID | Title | Approved option | Status | P1 spec anchor |
|----|-------|-----------------|--------|----------------|
| **INC-01** | Central incident hybrid architecture | **B + D** | APPROVED | `05_`, `07_`, `08_` |
| **INC-02** | Persisted temporal integrity | **C** | APPROVED | `10_`, `09_` |
| **INC-03** | Modular incident diagnostics | **C** | APPROVED | `11_`, `12_` |
| **XWS-01** | Shared canonical authorities + MAD preservation | **B** | APPROVED | `13_`, `14_` |
| **HEALTH-01** | Multi-dimensional canonical Health Authority | **C** | APPROVED | `15_`, `16_` |
| **NAV-01** | Context-preserving responsive drawer | **B** | APPROVED | `19_`, `20_` |
| **NAV-02** | Five-tab Operations Center | **C** | APPROVED | `18_` |
| **RUN-01** | Contextual Runbook Center | **C** | APPROVED | `21_`, `22_` |
| **I18N-01** | Semantic nine-locale end-to-end | **C** | APPROVED | `23_` |
| **OBS-01** | Hybrid observability architecture | **C** | APPROVED | `24_`, `25_` |
| **SEC-01** | Defense-in-depth via central IAM | **C** | APPROVED | `29_`, `30_`, `31_` |
| **OD-12** | Tiered incident retention | **C** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #1 |
| **OD-13** | Intelligent incident recurrence | **C** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #2; binds `06_`, `08_`, `09_` |
| **OD-14** | Granular central IAM integration | **C** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #3; `21_` |
| **OD-15** | Secure diagnostic export | **C** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #4; `23_` |
| **OD-16** | Shared investigation progress | **B** | APPROVED (P2 mandate) | **Rejects** Option C collaboration architecture |
| **OD-17** | Scoped maintenance mode | **B** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #6 |
| **OD-18** | Direct certified migration | **A** | APPROVED (P2 mandate) | **Supersedes** P1 `33_` mandatory M1 72h/7d production parallel observation |
| **OD-19** | Owner-gated autonomous release | **B** | APPROVED (P2 mandate) | Supersedes P1 `38_` topic #8 framing; binds DSRG release |

## Explicit exclusions (binding — not optional scope)

| Rejected / not approved | Enforced by |
|-------------------------|-------------|
| OD-16 Option C (task assignment / WS collaboration) | OD-16 B |
| OD-17 advanced maintenance automation | OD-17 B exclusions |
| Mandatory 72h / 7d **production** parallel observation | OD-18 A |
| Persistent shadow production writers | OD-18 A |
| Automatic productive remediation | RUN-01, SEC-01 |
| Automatic production deploy / plan merge | OD-19, operation control |
| Unrestricted diagnostic export | OD-15 profiles + T3 ban |

## Supersession map (supplementary → P1)

| Supplementary | Supersedes / amends |
|-------------|---------------------|
| OD-12 | `07_` retention placeholder; adds worker + tier matrix |
| OD-13 | Unifies lifecycle + ingestion recurrence semantics |
| OD-14 | `29_` proposed slugs → `21_` full mapping |
| OD-15 | Export was out of scope in P1 |
| OD-16 | `22_` per-operator default → shared canonical state |
| OD-17 | HEALTH maintenance dimension sketch in `15_` |
| OD-18 | `33_` M1/M2/M3 narrative — **direct cutover after certification** |
| OD-19 | Execution/autonomy/release sequencing |