# MOI P0 — incident PR evidence (verified 2026-12-11)

Audit timezone for narrative: **Europe/Berlin (CET, UTC+1)** unless a timestamp includes `Z` (UTC).

## Context

`main` advancement **2026-12-10 → 2026-12-11** (19 commits between `ae68a7f51` and `ec513d97d`) included overlapping Billing (P6–P7), Master Dashboard P3, HM P2, PDI, Prospects P0, Coordinator V1.1, and governance attestation PRs.

---

## HM [#2594](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2594) / [#2595](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2595)

**Authoritative repository record:** [`architecture/high-mobility/evidence/HM_PR_MERGE_BLOCKER_LIVENESS_AUDIT_2026-12-11.md`](../../high-mobility/evidence/HM_PR_MERGE_BLOCKER_LIVENESS_AUDIT_2026-12-11.md)

| Finding | Evidence |
|---------|----------|
| Stale green CI + non-mergeable | Pre-rebase: `mergeable: false`, `mergeStateStatus: DIRTY`; CI gate **SUCCESS** on stale heads `498291d75` (#2594) and `f4cf89586` (#2595) |
| Root conflict file | `architecture/platform-reorientation/PROGRESS_LEDGER.md` only (both PRs) |
| `main` advanced past PR bases | GitHub base for open period pointed at older `main`; concurrent ledger appends on `main` from MA-DASH, PDI, Billing |
| Recovery | Rebase + surgical ledger merge; force-with-lease; #2594 merged `11:04 CET` by `cursor[bot]` @ merge commit `b4f29bd8e` |

**Current @ P0 audit:**

| PR | State | HEAD | Base | `mergeable_state` |
|----|-------|------|------|-------------------|
| #2594 | **closed/merged** | `b1ab549cb` | `78c8fb5f5` | — |
| #2595 | **open** | `e268777f3c` | `78c8fb5f5` | **`dirty`** (stale; not reconciled to `ec513d97d`) |

**Time loss (bounded):** HM audit documents ~24h stall class while PRs remained `dirty` with stale CI; exact queue wait not instrumented.

---

## Billing [#2615](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2615)

| Field | Value |
|-------|-------|
| Created | 2026-12-11 08:21 CET |
| HEAD @ audit | `76d4098bd46de6d4a4ca00939ed51393dbe2561e` |
| PR commits | 5 |
| `mergeable` / `mergeable_state` | `true` / **`blocked`** |
| Scope | P7 legacy removal, certification gates, pricebook CI, authority updates |

**Observed contention pattern:**

- Multiple `main` merges during 11 Dec (e.g. #2612, #2613, #2619) advanced ledger and shared manifests while #2615 branch built.
- Billing plans mandate **`production-database-guard`** and **`PROGRESS_LEDGER` append** per phase — same hotspot as HM/Dashboard.
- Branch Actions run count @ audit: **143** workflow runs on `cursor/billing-p7-legacy-removal-42a5` (high CI churn on each push/rebase).

**Current CI @ audit:** large matrix **pending** after latest head activity (vehicle-detail + legal-documents gates not yet success on current HEAD at snapshot time).

---

## Master Dashboard [#2613](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2613)

| Field | Value |
|-------|-------|
| Merged | 2026-12-11 **13:16 CET** by `cursor[bot]` |
| Merge commit | `c548fda38b3674346c9c43ec4871b881bebf84e7` |
| Pre-merge base | `89f0330ea` |
| PR HEAD | `68b8fbb49e5846c6f43176172c0a2fb9db9dd684` |

**Cross-workstream effect:**

- Merge advanced `main` while HM #2594/#2595 and Coordinator #2617 were open → contributed to ledger **dirty** states.
- Post-merge attestation [#2619](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2619) notes **unresolved `PROGRESS_LEDGER.md` conflict markers** landed via squash path; repaired in follow-up PR.

**Evidence:** [`architecture/platform-admin/evidence/P3_PR3_MERGE_COMPLETION_2026-12-11.md`](../../platform-admin/evidence/P3_PR3_MERGE_COMPLETION_2026-12-11.md)

---

## Coordinator V1.1 [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617)

| Field | Value |
|-------|-------|
| State | **open** |
| HEAD @ audit | `b71eced32cb1b39a8692aa86ba0cad37e65752d9` |
| Commits | 9 (includes **4** merge/reconcile commits into branch) |
| `mergeable_state` | **`dirty`** (GraphQL `CONFLICTING` @ audit) |
| Label | `i18n-governance-authority-change` |

**Commit timeline (ledger contention):**

1. `bd649e0c` — merge `main` @ `b4f29bd8` (#2594 merge); reconcile PROGRESS_LEDGER  
2. `1e3fcac7` — merge `main` @ `c548fda` (#2613 merge)  
3. `36538feb` — merge `main` @ `c6279bac` (**conflict** PROGRESS_LEDGER)  
4. `28655bdd` — remove conflict markers  
5. `b71eced32` — merge `main` @ `63cbdb3ae`  

**`main` continued** to `ec513d97d` (#2620, #2621) after last #2617 reconciliation → **likely renewed** `dirty` or behind-base state at latest tip.

**CI @ audit:** new vehicle-detail matrix run in progress after `b71eced32`; prior attestations on older heads invalidated.

---

## Distinction: genuine conflicts vs base advancement

| Class | Manifestation | Incident fit |
|-------|---------------|--------------|
| **Ordinary behind-base** | `mergeable_state: behind` / need update branch | #2615 `blocked` while mergeable — CI/base sync |
| **Genuine ledger conflict** | `dirty` / `CONFLICTING` on same table rows | #2594, #2595, #2617 |
| **Stale CI (exact-HEAD violation)** | Last gate success on **older** SHA | #2594/#2595 pre-rebase |
| **Process defect** | Conflict markers on `main` | #2613 → #2619 repair |