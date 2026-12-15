# POPS-P2 — Bilateral acceptance register (M06)

**BILLING_BILATERAL_ACCEPTANCE_OPTIONAL=NO** — scheduling may flex; **acceptance is mandatory** before Dashboard integration cutover gates.

| Bilateral ID | Parties | Scope | Required evidence | Unblocks subphase | Blocks if missing |
|--------------|---------|-------|-------------------|-------------------|-------------------|
| **BIL-POPS-BILLING-01** | Billing KPI workstream ↔ POPS | Billing-sourced incident ingestion parity + KPI port contract | Signed checklist: synthetic org fixtures, onset timing (F11), KPI drift rows (F17), single-writer proof (P0B-AF04) | **POPS-P11.5**, **POPS-RELEASE.1** | Production cutover |
| **BIL-POPS-MAD-01** | Master Dashboard ↔ POPS | Action Center consumer + health input (XWS-01, AF05) | Regression job green on shared SHA; AF04 MAD doc alignment attached | **POPS-P11.5**, **POPS-RELEASE.1** | Legacy retirement |
| **BIL-POPS-BILLING-02** (soft) | Billing ↔ POPS | Schedule coordination for POPS-P11.3 test window | Calendar + Owner ack | — (does not waive BIL-POPS-BILLING-01) | — |

## POPS-P11.3 / POPS-P11.4 execution

| Subphase | Acceptance owner | Artifacts |
|----------|------------------|-----------|
| POPS-P11.3 | Billing workstream lead + POPS lead | `billing-kpi-bilateral-signoff.md` (path TBD at execution), CI run URL |
| POPS-P11.4 | MAD owner + POPS lead | MAD regression workflow URL, diff of incident payloads |

## Non-bypass rule

Autonomous merge eligibility for **POPS-P11.5** and **POPS-RELEASE.1** is **NO** until BIL-POPS-BILLING-01 and BIL-POPS-MAD-01 are **PASS** (see `IMPLEMENTATION_SUBPHASE_CONTRACTS.md`).

## Independent execution

Subphases POPS-P3 through POPS-P10 and POPS-P11.1/P11.2 may proceed without bilateral PASS; POPS-P12 non-prod drills may use fixtures without production cutover.