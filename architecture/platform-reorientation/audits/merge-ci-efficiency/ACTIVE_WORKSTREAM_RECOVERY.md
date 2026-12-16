# Active workstream recovery — live state & coordinator instructions

**Poll:** 2026-12-15 **22:15 Europe/Berlin** · `origin/main` = `9a9f82c59…` (post **MCE-P2** merge).

**MCE shipped:** P1 [#2744](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2744) @ `ef16e8653`; P2 [#2746](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2746) @ `9a9f82c59`. **P3 playbook:** [`evidence/MCE_P3_RECOVERY_PLAYBOOK.md`](evidence/MCE_P3_RECOVERY_PLAYBOOK.md) · script `architecture/scripts/mce/mechanical-conflict-recover.sh`.

**P1 policy:** fragments-only PRs; reconcile requires a **new** [`evidence/reconcile-admissions/{uuid}.json`](evidence/reconcile-admissions/README.md) (v2). Hotfix adoption: [`evidence/MCE_LEDGER_HOTFIX_COORDINATOR_ADOPTION.md`](evidence/MCE_LEDGER_HOTFIX_COORDINATOR_ADOPTION.md). **V1.1 CI:** [`evidence/MCE_V1_1_COORDINATOR_ADOPTION_2026-12-16.md`](evidence/MCE_V1_1_COORDINATOR_ADOPTION_2026-12-16.md). Checklist: [`evidence/MCE_P1_COORDINATOR_PR_CHECKLIST.md`](evidence/MCE_P1_COORDINATOR_PR_CHECKLIST.md).

**Owner order (OD-MCE-P0-03):** **#2732 → #2727 → #2717**. **Binding:** no **foreign** workstream branch writes by MCE audit/plan agents.

---

## Incident PR snapshot

| PR | Title (short) | Head SHA | Behind `main` | Merge-tree conflict | Branch |
|----|---------------|----------|---------------|---------------------|--------|
| [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) | HM P3-D independent reviews | `d189a637` | **~8** vs `9a9f82c59` | `PROGRESS_LEDGER.md` | `cursor/hm-p3d-independent-reviews-29cb` |
| [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) | Master Dashboard P6-PR5 resilience | — | **MERGED** `bd4585c01` | — | _(closed)_ |
| [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) | BILLING-KPI-PR2 financial KPIs | `8c8c56e7` | re-fetch | `PROGRESS_LEDGER.md` (HM row regression risk) | `cursor/billing-kpi-pr2-financial-kpis-c433` |
| [#2745](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2745) | MA-DASH P6-PR6 incident ids | re-fetch | reconciled @ `95817dc28` | MCE fragments-only | `cursor/master-dashboard-p6-pr6-incident-identities-86b3` |

**FSD flake (foreign to #2745):** `fsd3-one-shot` concurrent timeout — do **not** patch on MA-DASH branch; coordinate [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) / [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717). Evidence: [`P6_PR6_MCE_RECOVERY_2026-12-15.md`](../../platform-admin/evidence/P6_PR6_MCE_RECOVERY_2026-12-15.md).

**Combined status API @ heads:** `pending` / empty statuses (stale or no recent push) — Coordinator must re-fetch check runs before merge.

**Application code:** merge-tree shows **no** `changed in both` on backend/frontend sources for #2717; blocker is **ledger narrative**, not feature modules.

---

## Successors (after incident clears)

| Workstream | Next branch / PR | Notes |
|------------|------------------|-------|
| HM P3-D | `cursor/hm-p3d-implementation-29cb` (per #2732 body) | After #2732 merge + §27 merge authority |
| Master Dashboard | P6-PR5 follow-on | #2727 delivers resilience section |
| Billing KPI | PR3/PR4 blocked methods | #2717 scope ends at PR2 producer |

---

## Coordinator instructions (§17.3 + MCE)

1. **Refresh liveness** — GitHub PR head, `mergeable_state`, exact-HEAD `ci-gate`; use `cursor-subscriptions` when available; **no** MOI watchdog.
2. **Write scope** — only owning agent pushes to listed branches; Coordinator does **not** commit on foreign `cursor/*` branches without admission.
3. **#2732 first** — docs + ledger fragments; mechanical recover per [`MCE_P3_MECHANICAL_CONFLICT_RECOVERY_PLAN.md`](MCE_P3_MECHANICAL_CONFLICT_RECOVERY_PLAN.md); prefer **P1 fragments-only** policy before push.
4. **#2727** — **complete** (merged); no recovery queue item.
5. **#2717 last** — after #2732; ledger reconcile must **preserve** HM **MERGED** rows from `main`; use `mechanical-conflict-recover.sh --mode ledger` on owning branch only.
6. **Rebase policy** — rebase only when BEHIND invalidates certification or branch protection requires up-to-date; otherwise exact-head on current SHA if checks green.
7. **Blocker classes** — `CI_QUEUE_STALL`, `DOCS_ONLY_FAST_PATH` per Coordinator §29 when admitted.
8. **MCE planning PR** — does not touch incident branches.

---

## Liveness (deferred)

| Mechanism | MCE stance |
|-----------|------------|
| MOI reconcile / live queue | **Retired** |
| Coordinator polling | Bounded per §17.2 |
| `cursor-subscriptions` | **Preferred** for CI/PR wake |
| Always-on watchdog | **Deferred** — not in MCE scope (ZERO_ADDITIONAL_COST) |