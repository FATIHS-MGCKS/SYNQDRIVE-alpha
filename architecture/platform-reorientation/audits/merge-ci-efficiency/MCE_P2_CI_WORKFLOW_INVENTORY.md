# MCE-P2 — CI workflow inventory (PR-triggered)

**Owner decision:** OD-MCE-P0-05 (**ADOPTED**). **Baseline:** `origin/main` @ `f4253e8c7` (2026-12-15 Europe/Berlin). **Count:** **37** workflow files with YAML `pull_request:` trigger. A **38th** file (`i18n-authority-protection.yml`) matches substring `pull_request` only via **`pull_request_target`** — listed separately below.

**Not counted here:** `i18n-authority-protection.yml` (`pull_request_target` only) — PR-related but separate security model.

## Classification legend

| Class | Meaning for generic implementation PR |
|-------|-------------------------------------|
| **ALWAYS_REQUIRED** | Fires on **every** PR (no `paths` on `pull_request`) |
| **PATH_FILTERED** | Runs only when listed paths change; **silent skip** on unrelated PRs |
| **GOVERNANCE_LEDGER** | PATH_FILTERED subset for MOI ledger / retirement guards |
| **GOVERNANCE_REGISTRY** | PATH_FILTERED — `architecture/**` (broad; hits most arch PRs) |
| **P2_FAST_PATH_TARGET** | Candidate for **in-workflow** diff-aware job skips only — **not** whole-workflow `paths-ignore` on required suites (OD-MCE-P0-02) |

**Duration:** median / p95 job minutes — **UNKNOWN** (no Actions API export in this plan). **Concurrency:** most use `cancel-in-progress: true` on `${{ github.ref }}`.

**Measured fan-out reference:** #2717 HEAD → **33** distinct workflow runs (P0 [`CI_EFFICIENCY_BASELINE.md`](CI_EFFICIENCY_BASELINE.md)).

---

## Summary by class

| Class | Count | Notes |
|-------|-------|-------|
| ALWAYS_REQUIRED | **2** | P2B.5 + i18n new-debt |
| GOVERNANCE_LEDGER | **4** | moi-ledger-validate/render, moi-certification, moi-security |
| GOVERNANCE_REGISTRY | **1** | module-registry (`architecture/**`) |
| PATH_FILTERED (domain / readiness) | **30** | Often include `backend/package.json` → co-fire on typical impl PRs |

---

## Related (not `pull_request`)

| File | Trigger | Jobs | Notes |
|------|---------|------|-------|
| `i18n-authority-protection.yml` | `pull_request_target` | 1 | Label/actor gate; **security-sensitive** — out of P2 fan-out scope |

## Inventory table (37)

| # | Workflow file | Jobs | PR paths (summary) | Class | Typical generic impl PR | P2 fast-path notes |
|---|---------------|------|-------------------|-------|-------------------------|-------------------|
| 1 | `master-dashboard-certification.yml` | 13 + `ci-gate` (incl. `cert-diff-scope`) | *(none — all PRs)* | **ALWAYS_REQUIRED** | **Runs** | **P2 implemented:** `cert-diff-scope` + docs_fast skipped matrix; `ci-gate` always emits |
| 2 | `i18n-governance-new-debt.yml` | 1 | *(none)* | **ALWAYS_REQUIRED** | **Runs** (may no-op internally) | Keep; verify relevance script |
| 3 | `module-registry-governance.yml` | 1 | `AGENTS.md`, `architecture/**`, rules | **GOVERNANCE_REGISTRY** | Runs if `architecture/**` | Tighten to registry paths for fast path |
| 4 | `moi-ledger-validate.yml` | 1 | ledger, `PROGRESS_LEDGER.md`, `architecture/scripts/moi/**` | **GOVERNANCE_LEDGER** | If ledger touched | **Always** when ledger paths touched |
| 5 | `moi-ledger-render.yml` | 1 | `ledger/events/**`, moi scripts | **GOVERNANCE_LEDGER** | If fragments touched | Dry-run only on PR |
| 6 | `moi-certification-validate.yml` | 1 | ledger + moi scripts + ledger md | **GOVERNANCE_LEDGER** | If ledger touched | Required with fragments |
| 7 | `moi-security-validate.yml` | 1 | MOI retirement + ledger scripts | **GOVERNANCE_LEDGER** | If moi scripts touched | **Never** skip on MOI path edits |
| 8 | `production-database-guard.yml` | 1 | `backend/scripts/ops/**`, `backend/package.json` | **PATH_FILTERED** | Common on backend PRs | Required when package.json touched |
| 9 | `legal-documents-production-readiness.yml` | 14 | `backend/**`, `frontend/**` | **PATH_FILTERED** | Broad backend/frontend | Skip on pure arch evidence |
| 10 | `vehicle-detail-production-readiness.yml` | 17 | vehicle-detail paths + package.json | **PATH_FILTERED** | If paths match | Domain-only |
| 11 | `trip-fsm-production-readiness.yml` | 8 | trip-fsm + related | **PATH_FILTERED** | If paths match | Domain-only |
| 12 | `exp021-autonomous-orchestrator-ci.yml` | 10 | reference-capture exp021 tree | **PATH_FILTERED** | Rare | Domain-only |
| 13 | `usr-p3a-postgres-ci.yml` | 4 | USR P3a paths | **PATH_FILTERED** | Rare | Domain-only |
| 14 | `usr-p3b4-seal-d-frontend-ci.yml` | 4 | USR seal frontend | **PATH_FILTERED** | Rare | Domain-only |
| 15 | `usr-p2-postgres-ci.yml` | 3 | USR P2 paths | **PATH_FILTERED** | Rare | Domain-only |
| 16 | `s4a-postgres-integration.yml` | 4 | S4A integration | **PATH_FILTERED** | Rare | Domain-only |
| 17 | `s4a-authority-governance.yml` | 1 | S4A authority | **PATH_FILTERED** | Rare | Domain-only |
| 18 | `battery-v2-hv-h1-ci.yml` | 2 | HV H1 + package.json | **PATH_FILTERED** | If battery paths | Domain-only |
| 19 | `battery-v2-hv-h2-ci.yml` | 2 | HV H2 + package.json | **PATH_FILTERED** | If battery paths | Domain-only |
| 20 | `battery-v2-hv-h3-ci.yml` | 2 | HV H3 + package.json | **PATH_FILTERED** | If battery paths | Domain-only |
| 21 | `battery-v2-hv-h4-ci.yml` | 2 | HV H4 + package.json | **PATH_FILTERED** | If battery paths | Domain-only |
| 22 | `battery-v2-hv-r22-charging-counter-postgres-ci.yml` | 1 | R22 + prisma | **PATH_FILTERED** | If battery paths | Domain-only |
| 23 | `battery-v2-longitudinal-postgres-ci.yml` | 3 | longitudinal + prisma | **PATH_FILTERED** | If battery paths | Domain-only |
| 24 | `battery-v2-g5c-n7-postgres-ci.yml` | 1 | G5C N7 paths | **PATH_FILTERED** | If battery paths | Domain-only |
| 25 | `dtc-01b-postgres-integration.yml` | 1 | DTC + prisma | **PATH_FILTERED** | If DTC paths | Domain-only |
| 26 | `fsd-p5a-ci.yml` | 1 | full-signal-discovery | **PATH_FILTERED** | If FSD paths | Domain-only |
| 27 | `oneauto-oe-service-history-postgres-ci.yml` | 1 | oneauto service history | **PATH_FILTERED** | Rare | Domain-only |
| 28 | `p25-apd-shadow-postgres-ci.yml` | 1 | APD shadow schedulers | **PATH_FILTERED** | Rare | Domain-only |
| 29 | `p6-pr5b-rental-booking-postgres-ci.yml` | 1 | bookings module | **PATH_FILTERED** | Rare | Domain-only |
| 30 | `physical-device-inventory-postgres-ci.yml` | 1 | PDI module | **PATH_FILTERED** | Rare | Domain-only |
| 31 | `pricebook-publish-postgres-ci.yml` | 1 | `backend/src/modules/billing/**` | **PATH_FILTERED** | **#2717** — runs | Required for billing KPI PRs |
| 32 | `product-catalog-metadata-postgres.yml` | 1 | products module | **PATH_FILTERED** | Rare | Domain-only |
| 33 | `rfrf-stage3-persistence-readiness.yml` | 1 | RFRF stage 3 | **PATH_FILTERED** | Rare | Domain-only |
| 34 | `rfrf-stage4-convergence-readiness.yml` | 1 | RFRF stage 4 | **PATH_FILTERED** | Rare | Domain-only |
| 35 | `vehicle-onboarding-vo2-postgres-ci.yml` | 1 | VO2 onboarding | **PATH_FILTERED** | Rare | Domain-only |
| 36 | `vehicle-onboarding-vo5b-postgres-ci.yml` | 1 | VO5B onboarding | **PATH_FILTERED** | Rare | Domain-only |
| 37 | `vsi03-p2c-postgres-integration.yml` | 1 | VSI03 integration | **PATH_FILTERED** | Rare | Domain-only |

*Rows 8–37 are **PATH_FILTERED** unless noted; job counts from workflow `jobs:` sections @ planning baseline.*

---

## Dependencies (critical path)

| Consumer | Depends on |
|----------|------------|
| P2B.5 `ci-gate` | All P2B.5 jobs (install-lockfile → … → module-registry) |
| Domain Postgres workflows | Usually standalone; `ci-start-postgres.sh` |
| Deploy preflight (`cloud-agent-deploy.sh`) | **CI gate (all critical jobs)** SUCCESS on requested SHA — unchanged by MCE |

---

## P2 implementation sequencing (plan only)

1. **Measure** workflow runs on #2732-class PR before/after any P2B.5 `paths-ignore`.
2. **Tighten** `module-registry-governance` paths if safe (registry + mandatory entry docs only).
3. **Implement** docs-only P2B.5 subset per [`MCE_P2_CI_FAST_PATH_SAFETY.md`](MCE_P2_CI_FAST_PATH_SAFETY.md).
4. **Avoid** reducing path filters on security / ledger / production-database-guard workflows.

---

## Acceptance (P2 implementation PR)

- Inventory row per workflow remains accurate or updated in same PR as workflow edits.
- At least one measured docs-only PR documents run-count delta.
- Branch protection / required checks still pass with exported ruleset (OD-MCE-P0-04) or **UNKNOWN** documented.