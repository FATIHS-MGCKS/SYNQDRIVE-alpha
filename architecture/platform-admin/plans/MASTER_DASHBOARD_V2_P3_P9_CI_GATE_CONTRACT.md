# Master Dashboard V2 — CI gate activation contract

**Resolves:** R2-CRIT-003, R2-HIGH-003, R2-HIGH-004, R06-002

## 1. Gate classes

| Class | Meaning |
|-------|---------|
| **EXISTING** | In `master-dashboard-p2b5-gate-suite-manifest.json` today — **15** mandatory jobs |
| **PLANNED** | Bound to introducing PR; **not** claimable until merged |
| **ADMISSION** | Plan-bundle scripts; runnable on plan PR only |

## 2. Existing executable gates (15)

Unchanged list in `backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json`. Aggregate job requires `EVIDENCE_INGEST_OK gates=15` and `EVIDENCE_COMPLETE_OK`.

## 3. Planned product gates (by introducing PR)

| Artifact | Introducing PR | Pass condition | Fail-closed |
|----------|----------------|----------------|-------------|
| `master-dashboard-arch-boundary.spec.ts` | P3-PR1 | 100% pass | exit ≠ 0 |
| `master-dashboard-signal-contract.p3.spec.ts` | P3-PR3 | 19/19 rows | exit ≠ 0 |
| `master-dashboard-monitoring-observation.p3.spec.ts` | P3-PR3 | live observation flags | exit ≠ 0 |
| `master-dashboard-cache-security.p3.spec.ts` | P3-PR4 | adversarial table | exit ≠ 0 |
| `p5-no-billing-prisma.spec.ts` | P5-PR1 | zero billing prisma imports | exit ≠ 0 |
| `verify-billing-dashboard-kpi-gate.sh` | P5-PR1 | exit 0 when producer contract admitted | exit 1 if BLOCKED_EXTERNAL |
| `verify-p3-p9-acceptance-trace.sh` | P9-PR1 | 100% canonical inventory coverage | exit ≠ 0 |
| `GATE_PHASE_Px_EXIT` manifest entries | Same PR as last phase deliverable (e.g. P3-PR7) | All phase acceptance jobs green + **15/15** | `BLOCKED_EXTERNAL` → skipped counts as **FAIL** (orchestrator exit 2) |

## 4. Phase-exit anti-circularity

A phase-exit gate runs **only** after the PR that lands the phase’s **last** scoped acceptance IDs merges. Earlier PRs in the same phase use **PR-local** jobs only (no `GATE_PHASE_P3_EXIT` until P3-PR7).

`GATE_PHASE_P9_EXIT` requires all prior phase exit gates **EXISTING** in manifest and green on `main`; P9 does not require financial UI if P5 remains `BLOCKED_EXTERNAL` — aggregate **cannot** reach RELEASE_READY (P9-CERT-04 partial with explicit BLOCKED financial row).

## 5. Admission prerequisites (this plan PR)

| Script | Status on plan branch |
|--------|----------------------|
| `hash-master-dashboard-plan-bundle.sh` | **EXISTING** |
| `validate-master-dashboard-canonical-inventory.sh` | **EXISTING** |
| `scripts/test/hash-master-dashboard-plan-bundle.test.sh` | **EXISTING** — bounded positive/negative bundle hash |
| `scripts/test/validate-master-dashboard-canonical-inventory.test.sh` | **EXISTING** — negative inventory guards |
| Expected bundle JSON at admit | **Owner pins post ADMIT** — not populated pre-admit |

## 6. Skip semantics

`NOT_APPLICABLE` only for explicitly optional signals (e.g. HM when gate closed) **and** absent from mandatory manifest list. **Never** count `skipped` GitHub job as PASS for mandatory evidence.