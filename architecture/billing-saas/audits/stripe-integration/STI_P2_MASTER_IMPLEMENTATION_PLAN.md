# STI-P2 — Master implementation plan

**Workstream:** STI (Stripe integration)  
**Phase:** STI-P2  
**Mode:** Master implementation planning only (`IMPLEMENTATION_AUTHORIZED=NO`)  
**Repository:** FATIHS-MGCKS/SYNQDRIVE-alpha  
**Coordinator:** STI Workstream (Cursor Projects governance V1.2)  
**Branch (this document):** `cursor/sti-p2-master-implementation-plan-76b8`

## Executive summary

This plan converts **28** STI-P1 findings (`STI_P1_FINDINGS_REGISTER.json` — canonical finding IDs), **nine** binding Owner decisions (OD-CBE-P2-001–007, OPD-01, OPD-02), and CBE-P3 coordinated architecture into a **phased, PR-scoped** implementation sequence. STI owns provider integrity, webhook adapter, outbound sync, discount **projection**, catalog **projection**, payment-method provider APIs, invoice/payment mirrors, reconciliation, and Test Mode certification. SUB owns commercial lifecycle, entitlements, grace, free-license governance, and customer-facing billing UI.

**Shared foundation gate `CBE-GATE-SF1`** (`CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`) blocks dependent financial slices until contract acceptance (CAT-01/02), webhook adapter wiring, and outbox `aggregateId` remediation are jointly evidenced.

This operation produces **documentation only**. No runtime code, migrations, Stripe writes, or production deploy.

## Non-goals (strict)

- Repeat STI-P1 discovery, deep audit, or CBE-P3 target architecture design
- Implement SUB-owned components (lifecycle ingress SSOT, Bridge, Master Admin billing UI)
- Modify admitted Pricebook, Dashboard, Billing KPI, or IAM master plans beyond integrity preservation notes
- Activate OPD-04 production catalog consumers, production Stripe, or autonomous merge
- Execute Stripe Test Mode writes during planning

## Owner decisions preserved (9/9)

| ID | Option | STI obligation |
|----|--------|----------------|
| OD-CBE-P2-001 | C — Entitlement Bridge | No STI entitlement grants; provider events only |
| OD-CBE-P2-002 | C — Conditional product activation | SUB-owned; STI supplies settlement/failure evidence |
| OD-CBE-P2-003 | B — Canonical discount + full lifecycle sync | STI projection + mapping; SUB authority |
| OD-CBE-P2-004 | C — Hybrid PM management | STI SetupIntent/Portal APIs; SUB UI |
| OD-CBE-P2-005 | B — Lifecycle authority + webhook adapter | STI adapter; SUB lifecycle commands |
| OD-CBE-P2-006 | B — Controlled catalog sync | Published Pricebook projection only; OPD-04 gate |
| OD-CBE-P2-007 | A — Granular financial permissions in IAM | No new permission SSOT in STI |
| OPD-01 | C — 14-day configurable grace | STI Smart Retry + evidence; SUB grace |
| OPD-02 | C — Controlled free-license governance | SUB/IAM; STI no grants |

## Planning packages (delegated → consolidated)

| Package | Deliverable doc | Status |
|---------|-----------------|--------|
| STI-PLAN-A01 | `STI_P2_PROVIDER_INTEGRITY_PLAN.md` | Complete |
| STI-PLAN-A02 | `STI_P2_SHARED_FOUNDATION_EXECUTION_PLAN.md` | Complete |
| STI-PLAN-A03 | `STI_P2_DISCOUNT_AND_CATALOG_PLAN.md` | Complete |
| STI-PLAN-A04 | `STI_P2_PAYMENT_METHOD_AND_INVOICE_PLAN.md` (PM section) | Complete |
| STI-PLAN-A05 | `STI_P2_PAYMENT_METHOD_AND_INVOICE_PLAN.md` (invoice/dunning) | Complete |
| STI-PLAN-A06 | `STI_P2_RECONCILIATION_AND_RECOVERY_PLAN.md` | Complete |
| STI-PLAN-A07 | `STI_P2_TEST_AND_ACCEPTANCE_MATRIX.md`, `STI_P2_STRIPE_TEST_MODE_CERTIFICATION_PLAN.md` | Complete |
| STI-PLAN-A08 | `STI_P2_MIGRATION_RELEASE_ROLLBACK_PLAN.md` | Complete |

Cross-workstream: `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md`.

## Execution structure

- **Phases / PRs:** `STI_P2_EXECUTION_PHASE_REGISTER.json` **v2** (11 implementation PRs + boundary doc PR-099 = 12 artifacts)
- **SF1 graph:** `STI_P2_FOUNDATION_DEPENDENCY_GRAPH.json`
- **Financial safety:** `STI_P2_PROVIDER_FINANCIAL_SAFETY.md`
- **Findings mapping:** `STI_P2_FINDINGS_IMPLEMENTATION_TRACEABILITY.json` (28/28 rows)
- **Autonomous execution (future):** `STI_P2_AUTONOMOUS_EXECUTION_CONTRACT.md`
- **Risks / blockers:** `STI_P2_RISK_AND_BLOCKER_REGISTER.md`
- **Certification:** `STI_P2_INDEPENDENT_PLAN_REVIEW.md`, `STI_P2_FINAL_PLAN_CERTIFICATION.md`

## Phase overview

```mermaid
flowchart TD
  SF0[PH-SF0 API pin and identity]
  ING[PH-SF1 ingest hardening]
  SYNC[PH-SF1 adapter and sync listener]
  GATE[CBE-GATE-SF1 certified]
  DISC[Discount projection]
  PM[Hybrid PM APIs]
  INV[Invoice mirrors]
  RECON[Reconciliation]
  TM[Stripe Test Mode cert]

  SF0 --> ING --> SYNC --> GATE
  GATE --> DISC
  GATE --> PM
  GATE --> INV
  GATE --> RECON
  DISC --> TM
  PM --> TM
  INV --> TM
```

**Non-circular SF1 rule:** PR-001 and PR-002 merge before PR-003; PR-003 does not require SF1 *certification* to merge when SUB ingress milestone and sealed contracts exist, but **SF1 certification** is required before PR-010+ financial slices.

## Authority references

- CBE-P3: `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P3_*`
- Contracts: `architecture/billing-saas/contracts/cbe/`
- STI-P1: `architecture/billing-saas/audits/stripe-integration/STI_P1_*`
- SUB-P1 handoff: `STI_P1_SUB_CROSS_WORKSTREAM_HANDOFF.md`

## Admitted plan integrity (preserve, do not modify)

| Admitted plan | Integrity |
|---------------|-----------|
| Pricebook | OPD-04 release gate unchanged; STI catalog sync respects published-only |
| Master Dashboard | P2B.5 remains CI gate; no STI plan edits to dashboard authority |
| Billing KPI | OPD-05 — no independent revenue recognition in STI |
| IAM | OD-007 — financial permissions remain IAM authority; STI enforces guards only |

## Predecessor admission

See `STI_P2_PREDECESSOR_ADMISSION.md`. **Exact-head CI:** P2B.5 not success on #2728 head at certification — documented blocker for implementation admission.

## Next phase (out of scope)

Cross-workstream **plan reconciliation** with SUB-P2 and explicit **Owner Plan Admission** before `IMPLEMENTATION_AUTHORIZED=YES`.