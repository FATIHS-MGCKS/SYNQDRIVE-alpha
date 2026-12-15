# MCE master implementation plan

| Field | Value |
|-------|-------|
| **Workstream** | `MCE` |
| **Operation** | `SYNQDRIVE_MCE_MASTER_IMPLEMENTATION_PLAN` (+ final seal `SYNQDRIVE_MCE_MASTER_PLAN_FINAL_SEAL`) |
| **Planning PR** | [#2740](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2740) — plan docs only; **no** P1/P2/P3 implementation code on MCE commits |
| **Implementation shape** | `IMPLEMENTATION_PHASE_COUNT=3` · `IMPLEMENTATION_PR_COUNT=3` (one admitted PR per phase) |
| **Owner decisions** | [`OWNER_DECISIONS_RECORD.md`](OWNER_DECISIONS_RECORD.md) — OD-MCE-P0-01…06 **ADOPTED** |
| **Predecessor** | [#2738](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2738) @ `497c2c55d88f77bb4d73ce338d69d22bbe2ab2ab` |
| **Digest** | [`PLAN_DIGEST.md`](PLAN_DIGEST.md) |

```
IMPLEMENTATION_STARTED=YES
AUTONOMOUS_IMPLEMENTATION_ADMITTED=YES
MOI_REACTIVATED=NO
```

## Objectives

1. **P1** — Smallest ledger decoupling (fragments-only; frozen snapshot preserved; fail-closed CI).
2. **P2** — CI fan-out reduction with docs fast path **fail-closed** (37 `pull_request` workflows inventoried).
3. **P3** — Minimal mechanical conflict recovery (ledger, locks, guard manifest).
4. **Liveness** — Coordinator + subscriptions only; **deferred** always-on watchdog.

## Phase map

| Phase | Owner IDs | Primary artifacts | Depends on |
|-------|-----------|-------------------|------------|
| **MCE-P1** | P0-01 | [`MCE_P1_LEDGER_DECOUPLING_PLAN.md`](MCE_P1_LEDGER_DECOUPLING_PLAN.md) | #2738 merged |
| **MCE-P2** | P0-02, P0-05 | [`MCE_P2_CI_WORKFLOW_INVENTORY.md`](MCE_P2_CI_WORKFLOW_INVENTORY.md), [`MCE_P2_CI_FAST_PATH_SAFETY.md`](MCE_P2_CI_FAST_PATH_SAFETY.md) | P1 policy (soft); P0-04 export (optional) |
| **MCE-P3** | P0-01, P0-03 | [`MCE_P3_MECHANICAL_CONFLICT_RECOVERY_PLAN.md`](MCE_P3_MECHANICAL_CONFLICT_RECOVERY_PLAN.md) | P1 (recommended before mass recoveries) |
| **Ongoing** | P0-03, P0-06 | [`ACTIVE_WORKSTREAM_RECOVERY.md`](ACTIVE_WORKSTREAM_RECOVERY.md) | Coordinator |
| **Owner** | P0-04 | [`GITHUB_NATIVE_CAPABILITIES_UPDATE.md`](GITHUB_NATIVE_CAPABILITIES_UPDATE.md) | — |

---

## MCE-P1 units (implementation admission required)

| Unit | Scope paths | Acceptance | Tests | Rollback |
|------|-------------|------------|-------|----------|
| P1-U1 Checklist | Coordinator templates, `LEDGER_FRAGMENT_INCREMENTAL_ROLLOUT.md` | Zero ordinary PRs with frozen edits | Manual audit | Remove checklist |
| P1-U2 CI frozen guard | `architecture/scripts/moi/*`, workflows | Forbidden frozen/generated edits; **label alone never sufficient** | Label-only reconcile → **FAIL** | Revert workflow/script |
| P1-U3 On-demand render | `moi-ledger-render.yml`, docs | Layer **(b)** on demand; layer **(c)** only authorized reconcile PRs | Render dry-run | N/A |
| P1-U4 Transition | Playbook only | #2732/#2727/#2717 cleared post P3 | merge-tree clean | N/A |
| P1-U5 Validation decoupling | `moi-ledger-validate.yml`, `moi-ledger-validate.mjs` (**MANDATORY**) | Fragments-only PR **PASS** without `PROGRESS_LEDGER.md` diff; layers (a)/(b)/(c) as in P1 plan | Parallel-branch merge proof + fragments-only fixture | Revert CI paths/logic split |

**Validation layers (summary):** (a) canonical events + immutability always; (b) on-demand render; (c) committed tail hash **only** on authorized reconcile PRs.

**Review:** architecture governance + moi-security-validate unchanged or tightened.  
**Indicators:** % PRs touching frozen zone → 0; ledger conflict count → 0; parallel fragment branches merge without central ledger edits.

---

## MCE-P2 units (implementation admission required)

| Unit | Scope paths | Acceptance | Tests | Rollback |
|------|-------------|------------|-------|----------|
| P2-U1 Measure baseline | Actions API on docs PR | Before/after **executed** job count published | N/A | N/A |
| P2-U2 Diff-aware P2B.5 | `master-dashboard-certification.yml` | **Always emit** `ci-gate`; conditional jobs; **no** whole-workflow paths-ignore that leaves required checks pending | Unknown applicability → full matrix | Revert conditionals |
| P2-U3 Registry classifier | `module-registry-governance.yml` | Diff-aware skip only when registry untouched | Negative: registry edit runs | Revert |
| P2-U4 Exec authority verify | Read-only `master-dashboard-p2b5-exec-gate.sh` + manifest | Job names match required checks (when export exists) | N/A | N/A |
| P2-U5 Inventory sync | Inventory file | Matches workflow YAML | Registry validator if arch touched | Revert doc |

**Cross-workstream:** No branch protection changes without P0-04; preserve required gate identities.  
**Indicators:** executed job-minutes ↓ on qualified docs PRs; `ci-gate` **100%** success on every merge-bound PR.

---

## MCE-P3 units (implementation admission required)

| Unit | Scope paths | Acceptance | Tests | Rollback |
|------|-------------|------------|-------|----------|
| P3-U1 Recover script | `architecture/scripts/mce/*` | Idempotent ledger + structured `package.json` merge + lock regen + guard | Negative tests per P3 plan | Delete scripts |
| P3-U2 Incident apply | Owning branches only | #2732→#2727→#2717 mergeable | validate + `npm ci` verify + P2B.5 green | Git revert on branch |

**Indicators:** time-to-mergeable for ledger-blocked PRs ↓; zero HM row regressions on #2717 fix.

---

## Liveness & coordinator (no implementation PR)

| Item | Plan |
|------|------|
| Wake | `cursor-subscriptions` for PR/CI; bounded poll fallback |
| Watchdog | **Deferred** |
| MOI | **No** reactivation |

---

## Independent technical review (planning + final seal deltas)

| Area | Assessment | Residual risk |
|------|------------|---------------|
| P1 validation decoupling (a/b/c) | **Sound** — separates event truth from optional render commit | P1-U5 implementation must not drop layer (c) on reconcile PRs |
| P1-U5 mandatory | **Required** for fragments-only CI without ledger churn | Misconfigured path filters could skip layer (a) — forbidden |
| Reconcile label ≠ authorization | **Correct** — reduces bypass | Coordinator must document reconcile PR admission |
| Parallel-branch merge proof | **Necessary** acceptance test | Fixture maintenance |
| P2 required gate preserved | Diff-aware gate + conditional jobs **preferred** over workflow paths-ignore | Classifier bugs → mitigated by UNKNOWN → full matrix |
| P2 exec authority verify | Read-only manifest cross-check **appropriate** | Export still UNKNOWN until P0-04 |
| P3 structured `package.json` merge | **Fixes** prior `npm ci` regen error | Three-way merge tooling must reject ambiguous deps |
| Lock regen + `npm ci` verify | **Correct** npm semantics | Toolchain pin drift |
| Mechanical recover | Reuses validate/render | Operator skips render on reconcile → hash fail |

**Verdict (post-seal):** Plan remains **technically coherent**; final seal closes planning gaps on validation layers, CI gate preservation, and lock semantics. **No MOI / infra expansion.**

---

## Independent security review (planning + final seal deltas)

| Area | Assessment | Residual risk |
|------|------------|---------------|
| P1 label-only bypass removed | **Improves** posture | Reconcile admission discipline required |
| Layer (a) always on fragments | Integrity unchanged | Must not weaken duplicate/ownership checks |
| P2 pending required checks | **Fail-closed** rule blocks unsafe skips | Implementation review must enforce |
| Skipped ≠ executed reporting | Reduces attestation fraud | Agent/process compliance |
| P3 dep integrity rejects | Prevents silent dependency stripping | Merge script must not override FAIL |
| Unauthorized historical edits test | Aligns with frozen snapshot policy | — |
| MOI retirement / foreign branches | Unchanged | — |

**Verdict (post-seal):** **No material security objection** after deltas; implementation must enforce P1-U5, diff-aware P2 gate, and P3 fail-closed merges.

**Material issues resolved in seal:** `npm ci` ≠ lock regeneration; workflow-level skip vs pending checks; reconcile label insufficient for frozen edits. **P0-04 export** still **open**.

---

## Certification (this planning PR)

- Exact-head CI green on planning PR head before merge report.
- No `PROGRESS_LEDGER.md` edits.
- Registry validator: N/A unless registry facts change.

---

## Admission template (future Owner message)

```
MCE_IMPLEMENTATION_ADMITTED=P1|P2|P3
AUTONOMOUS_IMPLEMENTATION_ADMITTED=YES|NO
WRITE_SCOPE_GLOBS=[...]
```