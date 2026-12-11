# MOI — merge contention root-cause analysis

## Primary root causes (evidence-backed)

### RC-1 — Monolithic shared ledger write scope

**`architecture/platform-reorientation/PROGRESS_LEDGER.md`** is appended by nearly every platform-scoped workstream (Billing, MA-DASH, HM, PDI, Coordinator, USR, etc.). Parallel PRs touch the **same table tail** → Git merge conflicts → `mergeable_state: dirty` while CI may still show **success on an older HEAD**.

**Not** a product code coupling; a **documentation coordination** bottleneck.

### RC-2 — No technically enforced merge mutex

Coordinator §9 authorizes merge only when gates pass, but **nothing prevents** concurrent merges by `cursor[bot]` / Owner when GitHub reports mergeable. **#2613** merged while **#2594/#2595/#2617** were open, advancing `main` without central queue.

### RC-3 — Exact-HEAD CI vs GitHub mergeability desync

Coordinator §8: stale CI does not authorize merge. GitHub UI and agents can still observe **green checks** attached to **superseded** SHAs. **Strict** up-to-date policy **not** verified on canonical gate (ruleset shows `strict_required_status_checks_policy: false` for visible check).

### RC-4 — High `main` velocity without integration pre-flight

**19** `main` commits in ~36h (2026-12-10/11). Each merge invalidates open PR bases; workstreams require **manual or agent** `merge main` + ledger surgery + **full** CI matrix (~tens of minutes to **>1h** for USR-P3A-class jobs).

### RC-5 — Reconciliation commits as HEAD churn

#2617: **4** merge/reconcile commits in 8h — each invalidates independent review + CI attestation scope unless re-run.

### RC-6 — `allow_update_branch: false`

Repository disallows GitHub "Update branch" button convenience; reconciliation requires **local/agent** merge or rebase + force-push.

## Secondary contributors

| ID | Contributor |
|----|-------------|
| RC-7 | Path-filtered workflows still fan out heavily on backend/prisma/package changes |
| RC-8 | `cancel-in-progress` aborts in-flight CI → wasted runner minutes and confusing partial green states |
| RC-9 | Squash merge + follow-up attestation PRs (#2613 → #2619) — extra merge cycles |
| RC-10 | 919 open issues/PRs — operational noise (not root cause, increases human/agent oversight load) |

## Shared write-scope hotspots (file-level)

| Hotspot | Conflict frequency (incident window) | Workstreams |
|---------|--------------------------------------|-------------|
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` | **High** | HM, MA-DASH, Billing, Coordinator, PDI, USR |
| `backend/prisma/schema.prisma` | **Medium** | Any migration-bearing PRs (HM #2595 auto-merge noted clean) |
| `production-database-guard` manifest bundles | **Medium** | Billing P3–P7 when `package.json` changes |
| `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md` | **Low** | Registry promotions |
| Module `CHANGE_RECORD` / evidence only | **Low** | Disjoint paths per plan matrices |

## Workstream starvation / fairness

**Starvation mode:** A PR that repeatedly loses the ledger conflict lottery must rebase behind **each** intervening `main` merge; CI queue depth grows (**143** runs on #2615 branch). No FIFO guarantee — **Dashboard #2613** merged before HM P2-B (#2595) despite overlapping window.

## Non-issues (ruled out for incidents)

| Hypothesis | Result |
|------------|--------|
| Missing GitHub reviews | `reviewDecision` empty on HM PRs — not blocking |
| Draft PRs | `draft: false` |
| Native merge queue starvation | Merge queue **not enabled** |
| Deploy gate blocking merge | Deploy gate applies to **production deploy**, not PR merge |