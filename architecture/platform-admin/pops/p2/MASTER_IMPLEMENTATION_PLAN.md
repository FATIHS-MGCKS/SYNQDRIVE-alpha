# POPS — Master Implementation Plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_POPS_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Status** | **Planning authority** — implementation **NOT** authorized |
| **Owner decisions** | **19/19** — [`02_CONSOLIDATED_OWNER_DECISION_REGISTER.md`](02_CONSOLIDATED_OWNER_DECISION_REGISTER.md) |
| **Target baseline** | [`../p1/`](../p1/) merged @ `fa75e16cc` |
| **Coordinator** | V1 + V1.1 + V1.2 ACTIVE |

## 1. Executive summary

POPS delivers the **Master Admin Operations Center** (`?view=platform-ops`) with a **central persisted Incident Authority**, **canonical multi-dimensional Health Authority**, **modular diagnostics**, **five-tab IA**, **context-preserving incident drawer**, **RUN-01 runbooks** with **OD-16 B shared investigation**, **OBS-01 hybrid observability**, **OD-14/15 IAM and exports**, **OD-12 retention**, **OD-17 maintenance**, and **OD-18 direct certified migration** — while preserving **Master Dashboard Bestandsschutz** (XWS-01).

**P2 scope:** phased plan, traceability, certification design, admission package. **No** runtime code, **no** Prisma files, **no** deploy.

**After admission:** Coordinator may execute POPS-P3 … P13 autonomously per admitted plan and merge where eligible; **production** remains Owner + DSRG (OD-19).

## 2. Critical path

```mermaid
flowchart LR
  P3[POPS-P3 Foundation] --> P4[POPS-P4 Incident DB]
  P4 --> P5[POPS-P5 Ingestion + Health]
  P4 --> P6[POPS-P6 APIs + Diagnostics]
  P5 --> P6
  P6 --> P7[POPS-P7 Ops FE]
  P6 --> P8[POPS-P8 Runbooks]
  P6 --> P9[POPS-P9 Obs + Export]
  P4 --> P10[POPS-P10 Retention]
  P6 --> P11[POPS-P11 MAD + Migration prep]
  P11 --> P12[POPS-P12 Migration cert]
  P7 --> P13[POPS-P13 Terminal cert]
  P8 --> P13
  P9 --> P13
  P10 --> P13
  P12 --> P13
  P13 --> REL[POPS-RELEASE Owner gate]
```

**Parallelism (post-admission):** P7 UI can trail P6 APIs with contract mocks; P9 observability parallels P7 after P6.2; P10 retention after P4. Bilateral Billing (P11.3) may run on separate Billing workstream cadence but **blocks cutover**.

## 3. Strategy anchors

| Topic | Plan doc |
|-------|----------|
| Incident platform | [`10_INCIDENT_PLATFORM_IMPLEMENTATION_PLAN.md`](10_INCIDENT_PLATFORM_IMPLEMENTATION_PLAN.md) |
| Health | [`15_HEALTH_AUTHORITY_IMPLEMENTATION_PLAN.md`](15_HEALTH_AUTHORITY_IMPLEMENTATION_PLAN.md) |
| Dashboard preservation | [`27_MASTER_DASHBOARD_BESTANDSSCHUTZ_PLAN.md`](27_MASTER_DASHBOARD_BESTANDSSCHUTZ_PLAN.md) |
| Direct migration (OD-18) | [`32_DIRECT_CERTIFIED_CUTOVER_PLAN.md`](32_DIRECT_CERTIFIED_CUTOVER_PLAN.md) |
| IAM | [`21_CENTRAL_IAM_PERMISSION_MAPPING.md`](21_CENTRAL_IAM_PERMISSION_MAPPING.md) |
| Autonomy | [`40_AUTONOMOUS_EXECUTION_AND_MERGE_POLICY.md`](40_AUTONOMOUS_EXECUTION_AND_MERGE_POLICY.md) |

## 4. Cross-workstream ownership risks

| Risk | Mitigation |
|------|------------|
| Shared `buildDashboardIncidents` / Prisma migrations | Coordinator write-scope manifest; P11 coordinates Billing/MAD |
| Billing KPI bilateral | `29_BILATERAL_ACCEPTANCE_REGISTER.md` — gate before P11.5 cutover |
| Central IAM enum expansion | OD-14 catalog PR sequenced before P6 route guards |
| Grafana UID drift | Inventory in `20_`; verify on VPS before P9.2 |

## 5. Phase / subphase tables (machine-readable)

**Phases:** `POPS-P3`, `POPS-P4`, `POPS-P5`, `POPS-P6`, `POPS-P7`, `POPS-P8`, `POPS-P9`, `POPS-P10`, `POPS-P11`, `POPS-P12`, `POPS-P13`, `POPS-RELEASE`

**Subphases:** `POPS-P3.1` … `POPS-P13.2`, `POPS-RELEASE.1` — full list in [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md).

## 6. Rejected-scope proof (planning)

| Must NOT implement | Verified in |
|--------------------|-------------|
| OD-16 Option C collaboration | `19_`, `35_` |
| OD-17 calendar/advanced maintenance | `24_` |
| 72h/7d prod parallel write | `32_` supersedes `33_` |
| Auto remediation | RUN-01, all phases |
| Auto deploy | OD-19, `42_` |

## 7. Admission readiness

See [`47_FINAL_OWNER_PLAN_ADMISSION_READINESS.md`](47_FINAL_OWNER_PLAN_ADMISSION_READINESS.md) — populated at P2 closeout with plan SHA256 after PR HEAD final.