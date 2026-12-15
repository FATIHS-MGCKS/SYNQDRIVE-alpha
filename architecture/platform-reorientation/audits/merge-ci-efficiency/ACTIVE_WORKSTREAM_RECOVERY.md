# Active workstream recovery — live state & coordinator instructions

**Poll:** 2026-12-15 **Europe/Berlin** · `origin/main` = `f80a8b5c743655463a363aa7664ca9ace8e63f01` (post–MCE master plan merge).

**P1 policy (MCE-OD-PLAN-ADMIT):** feature PRs — **fragments-only**; reconcile requires [`evidence/MCE_LEDGER_RECONCILE_ADMISSION.json`](evidence/MCE_LEDGER_RECONCILE_ADMISSION.json). Coordinator checklist: [`evidence/MCE_P1_COORDINATOR_PR_CHECKLIST.md`](evidence/MCE_P1_COORDINATOR_PR_CHECKLIST.md). Re-fetch PR heads before recovery pushes.

**Owner order (OD-MCE-P0-03):** **#2732 → #2727 → #2717**. **Binding:** no **foreign** workstream branch writes by MCE audit/plan agents.

---

## Incident PR snapshot

| PR | Title (short) | Head SHA | Behind `main` | Merge-tree conflict | Branch |
|----|---------------|----------|---------------|---------------------|--------|
| [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) | HM P3-D independent reviews | `d189a637` | **13** | `PROGRESS_LEDGER.md` | `cursor/hm-p3d-independent-reviews-29cb` |
| [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) | Master Dashboard P6-PR5 resilience | `35547acb` | **15** | `PROGRESS_LEDGER.md` | `cursor/master-dashboard-p6-pr5-backup-recoverability-86b3` |
| [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) | BILLING-KPI-PR2 financial KPIs | `4a8a5174` | **5** | `PROGRESS_LEDGER.md` (HM row regression risk) | `cursor/billing-kpi-pr2-financial-kpis-c433` |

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
4. **#2727 second** — expect `guard` manifest regen; full P2B.5 after rebase.
5. **#2717 last** — ledger reconcile must **preserve** HM **MERGED** rows from `main`; append BILLING-KPI fragments only; never merge stale HM deletions.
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