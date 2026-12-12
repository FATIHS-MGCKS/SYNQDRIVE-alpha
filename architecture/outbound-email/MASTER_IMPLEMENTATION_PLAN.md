# EMI — Master Implementation Plan (P2)

**Status:** Planning authority — implementation **NOT** authorized until Owner Plan Admission.  
**Workstream:** Email Infrastructure & Resend Integration (`EMI`).  
**Canonical authority path:** `architecture/outbound-email/` (no competing email architecture).  
**Approved decisions:** [`DECISION_REGISTER.md`](DECISION_REGISTER.md) (10/10).  
**Target baseline:** [`TARGET_ARCHITECTURE.md`](TARGET_ARCHITECTURE.md) + P1 contracts.  
**Coordinator governance:** [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) **V1 + V1.1 ACTIVE** (§17–§23).

## 1. Purpose and scope

This plan defines **EMI-P3 through EMI-P8** implementation phases, dependencies, tests, migrations, cross-workstream admission, and autonomous execution preconditions. **P2 delivers documentation only** on branch `cursor/emi-p2-master-implementation-plan-6faf`.

**In scope (post-admission):** transactional outbound email via Resend; IAM invite/reset on canonical dispatch; org custom domains; entitlements and EUR 0 add-on; quotas; suppression; Master EMC; Communication Center Email channel; legacy `email-versand` retirement.

**Explicit non-goals:** marketing/bulk campaigns (OD-010); PRS acquisition email (separate workstream); Resend paid plan upgrade without Owner approval; production deploy without DSRG admission; frontend API keys (OD-009).

## 2. Plan artifact index

| Document | Role |
|----------|------|
| [`PHASE_EXECUTION_MATRIX.md`](PHASE_EXECUTION_MATRIX.md) | Phase/subphase entry, exit, deliverables |
| [`IMPLEMENTATION_DEPENDENCY_GRAPH.md`](IMPLEMENTATION_DEPENDENCY_GRAPH.md) | DAG + critical path |
| [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md) | Findings → phases → tests → evidence |
| [`CROSS_WORKSTREAM_ADMISSION_MATRIX.md`](CROSS_WORKSTREAM_ADMISSION_MATRIX.md) | Overlaps and write-scope gates |
| [`TEST_AND_ACCEPTANCE_MATRIX.md`](TEST_AND_ACCEPTANCE_MATRIX.md) | Mandatory scenarios + suite mapping |
| [`MIGRATION_AND_ROLLBACK_PLAN.md`](MIGRATION_AND_ROLLBACK_PLAN.md) | Schema, signature, routes, flags |
| [`PROVIDER_VALIDATION_EXECUTION_PLAN.md`](PROVIDER_VALIDATION_EXECUTION_PLAN.md) | Real-domain validation gate |
| [`IMPLEMENTATION_PARAMETER_REGISTER.md`](IMPLEMENTATION_PARAMETER_REGISTER.md) | A/B/C parameters + SKU collision review |
| [`AUTONOMOUS_EXECUTION_CONTRACT.md`](AUTONOMOUS_EXECUTION_CONTRACT.md) | Coordinator rules after plan admission |
| [`OWNER_PLAN_ADMISSION_PACKAGE.md`](OWNER_PLAN_ADMISSION_PACKAGE.md) | Owner sign-off checklist |
| [`evidence/P2_PLAN_CERTIFICATION_REPORT.md`](evidence/P2_PLAN_CERTIFICATION_REPORT.md) | P2 PR certification |

## 3. Phase summary (EMI-P3 … EMI-P8)

| Phase | ID | Objective |
|-------|-----|-----------|
| **Canonical core & security** | EMI-P3 | Dispatch port, IAM migration, ledger truth, fail-closed policy hooks, credentials, audit |
| **Custom domain lifecycle** | EMI-P4 | Global uniqueness, claim/verify/activate, fail-closed CUSTOM_DOMAIN, provider capacity |
| **Templates, producers, delivery** | EMI-P5 | Producer registry, webhooks, suppression, rental/IAM/billing integration |
| **Usage, quotas, entitlements** | EMI-P6 | Catalog add-on EUR 0, guards, metering, reconciliation, quota concurrency |
| **Master + Org UI** | EMI-P7 | EMC under Integrations → Email; CC Channels → Email; legacy retirement |
| **Integrated certification** | EMI-P8 | E2E, security, i18n, provider validation, production readiness evidence |

### 3.1 Sequencing note (fail-closed)

Numeric order is **not** the sole execution order. **EMI-P6-S1** (catalog/pricebook SKU admission with Billing) is a **hard prerequisite** before **EMI-P4-S2** (org domain registration writes). **EMI-P3** IAM migration must complete before **EMI-P5-S4** (IAM producer completion). See dependency graph.

## 4. Owner decision implementation map

| OD | Primary phases | Authority contract |
|----|----------------|-------------------|
| OD-001 | P3, P5 | `EMAIL_DISPATCH_CONTRACT.md` |
| OD-002 | P3, P5 | `EMAIL_DISPATCH_CONTRACT.md`, producers |
| OD-003 | P4, P6 | `DOMAIN_LIFECYCLE_CONTRACT.md` |
| OD-004 | P3, P4, P5 | policy + queue hold |
| OD-005 | P6 | `ENTITLEMENT_AND_BILLING_CONTRACT.md` |
| OD-006 | P6 | `USAGE_AND_QUOTA_CONTRACT.md` |
| OD-007 | P5 | `SUPPRESSION_AND_REPUTATION_CONTRACT.md` |
| OD-008 | P7 | `MASTER_ADMIN_UI_CONTRACT.md`, `ORGANIZATION_COMMUNICATION_CENTER_CONTRACT.md`, `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` |
| OD-009 | P3, P7 | `SECURITY_AND_PRIVACY_CONTRACT.md` |
| OD-010 | P3, P5 | producer admission + scope guards |

## 5. Lifecycle vocabulary (binding)

| State | Meaning |
|-------|---------|
| **Planned** | This P2 plan |
| **Implemented** | Code merged to a phase branch |
| **Tested** | Automated suites green on exact HEAD |
| **Certified** | Independent review + traceability evidence |
| **Production-verified** | Owner-authorized validation/deploy record only |

No finding closes on **planned** alone (`REQUIREMENTS_TRACEABILITY_MATRIX.md`).

## 6. Registry and promotion

Outbound Email remains **`AUDIT_IN_PROGRESS`** until module authority promotion gates (`MODULE_AUTHORITY_STANDARD.md`) are satisfied independently of this plan. P8 produces promotion **evidence** only; promotion is a separate Owner decision.

## 7. Next step after P2 merge

**`EMI_MASTER_PLAN_FINAL_OWNER_ADMISSION`** — Owner reviews [`OWNER_PLAN_ADMISSION_PACKAGE.md`](OWNER_PLAN_ADMISSION_PACKAGE.md) and records plan SHA + phase merge authorization. **Autonomous implementation remains NO** until that admission exists.