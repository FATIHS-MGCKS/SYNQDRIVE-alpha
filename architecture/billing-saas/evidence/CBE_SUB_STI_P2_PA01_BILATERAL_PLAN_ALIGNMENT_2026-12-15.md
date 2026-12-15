# CBE — SUB-P2 / STI-P2 PA-01 bilateral plan alignment evidence

**Operation:** `SYNQDRIVE_SUB_P2_BILATERAL_PLAN_ALIGNMENT`  
**Date:** 2026-12-15 (Europe/Berlin)  
**Baseline `main`:** `f791680142c14406968b0ca59eb979e69d7e20bf` (includes SUB #2731 atop STI #2730)

## Merge verification

| Workstream | PR | Merge SHA on `main` | Certified branch HEAD | Pack tree identity |
|------------|-----|---------------------|----------------------|-------------------|
| SUB-P2 | [#2731](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2731) | `f791680142c14406968b0ca59eb979e69d7e20bf` | `a15053c18a3a206f6e70a0eeb6daa228b1ed0d3f` | **IDENTICAL** (`git diff` empty on `plans/subscription-management/SUB_P2_*`) |
| STI-P2 | [#2730](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2730) | `ef8c38bb77603bcb98df0c3b2737ede39ab2c791` | `0397638a10f555261248bcfb0b6c435bc79877cc` | **IDENTICAL** (`git diff` empty on `audits/stripe-integration/STI_P2_*`) |

**`PREDECESSOR_MERGES_VERIFIED`:** SUB #2731 + STI #2730 merged; CBE-P3 / OPD predecessors per `SUB_P2_PREDECESSOR_ADMISSION.md` and `STI_P2_PREDECESSOR_ADMISSION.md`.

## Exact-head CI (certified PR heads — merge is not CI proof)

| Pin | Mandatory jobs (verified) | Disposition |
|-----|---------------------------|-------------|
| `a15053c18` (SUB #2731) | moi-ledger-validate, moi-security-validate, validate-module-registry, moi-certification-validate, i18n-new-debt-gate, moi-ledger-render, S4A PostgreSQL integration | **PASS** (7/7 success on head) |
| `0397638a` (STI #2730) | i18n-new-debt-gate, validate-module-registry, S4A PostgreSQL integration, P2B.5 integrated certification | **PASS** (4/4 success on head) |

## Plan content digests (independent)

| Pack | Rules | Recomputed SHA | Notes |
|------|-------|----------------|-------|
| SUB `SUB_P2_*` | `SUB_P2_PLAN_CONTENT_DIGEST_SPEC.md` (excludes manifest, final cert, digest spec) | `44a9b4bf4ea823bbba1be3098f4647b47e8c829446cbdfbede8e773ea5f675ef` | Stable across `a15053c18`, `f791680`, `main`. |
| STI `STI_P2_*` | 19 files; exclude `STI_P2_FINAL_PLAN_CERTIFICATION.md`; same aggregation as SUB | `a9b2aac87b5a87ce81ec81fd0267c7911f64f1848499e58285bbf2155a3a14cb` | Stable across `0397638a`, `ef8c38b`, `main`; STI coordinator attestation matches. |

**Manifest note (non-blocking for PA-01 structure):** merged `SUB_P2_PLAN_MANIFEST.md` header still lists `f77b84d8…` while spec-compliant recompute yields `44a9b4bf…` (per-file row for `SUB_P2_PULL_REQUEST_SPECIFICATIONS.json` also stale). **Admitted plan bodies unchanged** — digest label drift only; Owner Plan Admission should bind `44a9b4bf…` or a manifest-only correction PR.

## Verification matrix (PA-01 scope)

| Topic | Result | Evidence |
|-------|--------|----------|
| Exclusive component ownership | **PASS** | `SUB_P2_COMPONENT_OWNERSHIP_MATRIX.md` ↔ `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md` |
| Shared CBE contracts | **PASS** | `SUB_P2_SHARED_CONTRACT_IMPLEMENTATION_PLAN.md`; STI consumes sealed contracts / generated types |
| SF1 producer vs consumer | **PASS** | SUB PR-001..004 producers; STI PR-003 SF1 evidence; `CBE-GATE-SF1` certified by SUB-P2-PR-005; consumers gated |
| Lifecycle ingress + outbox | **PASS** | `MILESTONE-SUB-LIFECYCLE-INGRESS` ↔ `SUB_INGRESS_MILESTONE`; outbox UUID `SUB-P2-PR-004`; CAT-01 |
| Discount command → Stripe projection | **PASS** | `SUB-P2-PR-029` → `MILESTONE-SUB-DISCOUNT-COMMAND` → `STI-P2-PR-010`; no reverse merge edge |
| Financial activation / CAT-03 | **PASS** | `GATE-FINANCIAL-ACTIVATION-CAT-03`; OPD-03; combined graph v3 |
| Dunning + settlement evidence | **PASS** | SUB-P2-PR-020/021; STI-P2-PR-016; JA-SC-06 |
| Shared-file coordination | **PASS** | `billing.controller.ts`, contracts — SUB_P2 specs + STI exclusions |
| PM + invoice dependencies | **PASS** | STI-P2-PR-012/014; SUB-P2-PR-043/044; CAT-04 |
| Canonical CAT-01..05 + T0–T5 | **PASS** | `SUB_P2_TEST_AND_ACCEPTANCE_MATRIX.md`, `CBE_P2_JOINT_ACCEPTANCE_MATRIX.md` |
| Joint E2E + Stripe Test Mode | **PASS** | SUB-P2-PR-050, STI-P2-PR-024, SUB-P2-PR-052 harness vs `STRIPE_TEST_ADMISSION_REQUIRED` |
| Combined graph acyclic | **PASS** | `completeGraphAcyclic=true`, 48 nodes / 106 edges |
| Nine Owner Decisions | **PASS** | `SUB_P2_OWNER_DECISION_IMPLEMENTATION_TRACEABILITY.json` (OPD-01..05 + CBE decisions) |

## Bilateral attestations

| Party | Artifact |
|-------|----------|
| STI Workstream Coordinator | [`STI_P2_SUB_PEER_BILATERAL_ACKNOWLEDGEMENT.md`](../audits/stripe-integration/evidence/STI_P2_SUB_PEER_BILATERAL_ACKNOWLEDGEMENT.md) — **PASS** |
| SUB Workstream Coordinator | [`SUB_P2_PA01_BILATERAL_ALIGNMENT_SUB_ATTESTATION.md`](../plans/subscription-management/evidence/SUB_P2_PA01_BILATERAL_ALIGNMENT_SUB_ATTESTATION.md) — **PASS** |

## Outcome

| Field | Value |
|-------|-------|
| **`PA_01_STATUS`** | **CLOSED** (bilateral attestation pair on record) |
| **`JOINT_SUB_STI_PLAN_READINESS`** | **PASS** (PA-01 satisfied; PA-02 naming harmonization non-blocking) |
| **`OWNER_PLAN_ADMISSION_READY`** | **YES** (structure; digest label correction optional) |
| **`IMPLEMENTATION_AUTHORIZED`** | **NO** |