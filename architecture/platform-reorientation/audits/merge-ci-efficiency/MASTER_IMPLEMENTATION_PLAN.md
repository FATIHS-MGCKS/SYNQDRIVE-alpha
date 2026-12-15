# MCE master implementation plan

| Field | Value |
|-------|-------|
| **Workstream** | `MCE` |
| **Operation** | `SYNQDRIVE_MCE_MASTER_IMPLEMENTATION_PLAN` |
| **Planning PR** | docs-only; **no** P1/P2/P3 code |
| **Owner decisions** | [`OWNER_DECISIONS_RECORD.md`](OWNER_DECISIONS_RECORD.md) — OD-MCE-P0-01…06 **ADOPTED** |
| **Predecessor** | [#2738](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2738) @ `497c2c55d88f77bb4d73ce338d69d22bbe2ab2ab` |
| **Digest** | [`PLAN_DIGEST.md`](PLAN_DIGEST.md) |

```
IMPLEMENTATION_STARTED=NO
AUTONOMOUS_IMPLEMENTATION_ADMITTED=NO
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
| P1-U2 CI frozen guard | `architecture/scripts/moi/*`, `.github/workflows/moi-ledger-validate.yml` or new gate job | Fail on forbidden `PROGRESS_LEDGER` diff | Negative CI fixture | Revert workflow/script |
| P1-U3 On-demand render | `moi-ledger-render.yml`, docs | Reconcile PR pattern documented | Render dry-run on PR | N/A |
| P1-U4 Transition | Playbook only | #2732/#2727/#2717 cleared post P3 | merge-tree clean | N/A |

**Review:** architecture governance + moi-security-validate unchanged or tightened.  
**Indicators:** % PRs touching frozen zone → 0; ledger conflict count → 0.

---

## MCE-P2 units (implementation admission required)

| Unit | Scope paths | Acceptance | Tests | Rollback |
|------|-------------|------------|-------|----------|
| P2-U1 Measure baseline | Actions API on docs PR | Before/after run count published | N/A | N/A |
| P2-U2 P2B.5 paths | `.github/workflows/master-dashboard-certification.yml` | Qualified docs PR skips **only** admitted jobs | Compare check list to §29 | Restore unconditional `pull_request` |
| P2-U3 Registry paths | `module-registry-governance.yml` | Arch evidence PRs skip when registry untouched | Negative: registry edit still runs | Revert paths |
| P2-U4 Inventory sync | This inventory file | Matches workflow YAML | `validate-module-registry` if arch touched | Revert doc |

**Cross-workstream:** Any change to required check **names** needs Owner ruleset update (P0-04).  
**Indicators:** median workflows per docs-only PR ↓; `ci-gate` still **100%** pass required on merge.

---

## MCE-P3 units (implementation admission required)

| Unit | Scope paths | Acceptance | Tests | Rollback |
|------|-------------|------------|-------|----------|
| P3-U1 Recover script | `architecture/scripts/mce/*` | Idempotent ledger/locks/guard modes | `mechanical-conflict-recover.spec.sh` | Delete scripts |
| P3-U2 Incident apply | Owning branches only | #2732→#2727→#2717 mergeable | moi-ledger-validate + P2B.5 green | Git revert on branch |

**Indicators:** time-to-mergeable for ledger-blocked PRs ↓; zero HM row regressions on #2717 fix.

---

## Liveness & coordinator (no implementation PR)

| Item | Plan |
|------|------|
| Wake | `cursor-subscriptions` for PR/CI; bounded poll fallback |
| Watchdog | **Deferred** |
| MOI | **No** reactivation |

---

## Independent technical review (planning)

| Area | Assessment | Residual risk |
|------|------------|---------------|
| Ledger fragments-only | Aligns with existing `ledger-lib.mjs` markers | P1-U2 enforcement mechanism must not false-positive reconcile PRs |
| P2B.5 path narrowing | Standard Actions feature | Under-filter could skip needed jobs — mitigated by [`MCE_P2_CI_FAST_PATH_SAFETY.md`](MCE_P2_CI_FAST_PATH_SAFETY.md) |
| Mechanical recover | Reuses validate/render | Operator skips render → hash fail (fail-closed) |
| Coordinator V1.2 | Unchanged | Write-scope manifests still optional |
| Parallel PRs | Ledger decoupling addresses root cause | Until P1 lands, incidents recur |

**Verdict:** Plan is **technically coherent** for phased implementation with separate admissions. **No MOI / infra expansion.**

---

## Independent security review (planning)

| Area | Assessment | Residual risk |
|------|------------|---------------|
| MOI retirement | P0-06 reaffirmed | Scripts must stay guarded by `moi-security-validate` |
| Fast path | Cannot skip MOI security on script edits | Eligibility must exclude `architecture/scripts/moi/**` |
| `pull_request_target` | Unchanged (i18n authority) | Out of MCE P2 scope — no weakening |
| Ledger tamper | validate + hash unchanged | P3 script must not bypass validate |
| Branch protection UNKNOWN | Admin export required | Merge without matching ruleset → procedural risk |
| Foreign branch writes | Forbidden for MCE workers | Coordinator enforces ownership |

**Verdict:** **No material security objection** to plan-as-written; implementation must **fail-closed** on P2 path filters and P3 validate gates.

**Material issues found in planning:** none requiring plan rewrite; P0-04 export remains **open** (procedural, not code).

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