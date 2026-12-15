# Incident evidence — PRs #2717, #2727, #2732

Audit time: **2026-12-15 ~12:15 Europe/Berlin** · `main` = `08b4c5eba`.  
**Closeout refresh:** **~13:35 Europe/Berlin** · `main` = `5a5ca6df5`.

---

## PR #2717 — Billing KPI PR2 (`cursor/billing-kpi-pr2-financial-kpis-c433`)

### GitHub state

| Field | Value |
|-------|-------|
| Created | 2026-12-14T14:12:35Z |
| Updated | 2026-12-15T11:08:07Z |
| Commits | 3 (`9c7f41f` → `61458173` → `953c28fe`) |
| Diff size | +911 / −33 · 19 files |
| `mergeable` / `mergeable_state` | **false** / **dirty** |
| `auto_merge` | null |

### HEAD / main drift

| Ref | SHA |
|-----|-----|
| PR head | `953c28fec852ecc5a1b03c5570fb6034bc36836f` |
| PR base (GitHub) | `e2a27746882229eafcb0b7ba767ef6d8d869fac5` |
| `origin/main` | `08b4c5ebad493db199d77de481ad3426e86be392` |
| Base behind `main` | **3** commits at closeout (`git rev-list --count base..main`) · was **1** at initial audit |

### Real conflict vs stale base

| Check | Result |
|-------|--------|
| `git merge-tree $(merge-base) origin/main origin/cursor/billing-kpi-pr2-financial-kpis-c433` | **`changed in both`:** `architecture/platform-reorientation/PROGRESS_LEDGER.md` only |
| Application modules in PR | No merge-tree "changed in both" on `backend/` or `frontend/` sources |

**Conclusion:** `dirty` is a **real ledger conflict**, not a phantom GitHub status. Stale base (1 commit behind) increases probability of frozen-snapshot / generated-tail skew.

### High Mobility ledger row removals (critical reconciliation)

**Question:** Does #2717 delete High Mobility progress rows from `main`?

**Evidence (GitHub `list_pull_request_files` patch on `PROGRESS_LEDGER.md`):**

- **Removes** ( `-` lines ) snapshot rows present on current `main`:
  - `HM-P3-P3C-IMPLEMENTATION-MERGED` (#2725 merged)
  - `HM-P3-P3D-SCOPE` (#2729 scope; merged on `main` @ `112838836` after PR branch forked)
- **Replaces** with a single `HM-P3-P3C-IMPLEMENTATION` row marked **OPEN** (reverting merged reality on `main`).

Parallel edits in frozen snapshot zone (POPS row formatting) also appear in merge-tree conflict hunks.

| Hypothesis | Verdict |
|------------|---------|
| Intentional HM data deletion | **REJECTED** — no HM-specific files in PR; HM rows unchanged on `main` |
| Stale diff / branch anchored before HM merges | **CONFIRMED** — branch ledger commit predates #2725/#2729 merges |
| Bad MOI render / fragment reconcile | **PARTIAL** — PR adds BILLING-KPI fragments (`ledger/events/BILLING-KPI/**`) and re-renders generated tail (`fragment_count` 34→36); frozen snapshot still hand-edited on branch |
| Would merge delete HM history on `main` | **YES if merged without conflict resolution** — resolved merge must **keep** HM merged rows from `main` and only append BILLING-KPI fragments/tail |

**Classification:** **Stale reconciliation artifact** in frozen ledger zone — **not** authoritative HM state change.

### CI repetition (#2717 head `953c28fe`)

| Signal | Value |
|--------|-------|
| Workflow runs (`head_sha`) | **33** workflows triggered |
| Check runs (API page) | **94** (56 success, 27 queued, 10 in_progress, 1 skipped) |
| Notable | `pricebook-publish-postgres-ci.yml` touched in PR → Postgres path runs; `moi-ledger-validate` runs on ledger paths |
| `startup_failure` | **1** workflow run in sample (name not attested in partial API page) |

**Green-unmerged duration:** OPEN since 2026-12-14T14:12Z → **~21h** (to audit) — blocked on **dirty** merge + coordinator merge gate, not on single missing check name in this snapshot.

---

## PR #2727 — Master Dashboard P6-PR5 resilience

| Field | Value |
|-------|-------|
| Created | 2026-12-15T02:22:08Z |
| Head / base | `19c13f0f` / `9ec187df` |
| Behind `main` | **9** commits at closeout (was **7**) |
| `mergeable` / `mergeable_state` | **true** / **unstable** |
| Diff | +778 / −9 · 32 files |
| Shared hotspots | `production-database-guard-bundle.manifest.sha256`, `backend/package.json`, master-dashboard contracts |

**Conflicts:** No GitHub `dirty` flag; **BEHIND** → exact-HEAD CI on PR head does not certify post-rebase `main` without re-run after update.

**Green-unmerged:** ~10h OPEN — `unstable` implies check suite not fully green at last GitHub poll.

---

## PR #2732 — HM P3-D independent reviews (docs)

| Field | Value |
|-------|-------|
| Created | 2026-12-15T07:18:07Z |
| Head / base | `d189a637` / `112838836` (P3-D scope merge) |
| Behind `main` | **7** commits at closeout (was **5**) |
| `mergeable` / `mergeable_state` | **true** / **clean** |
| Diff | +86 / −2 · 4 files (evidence + ledger) |

Docs-only; **clean** mergeability. Still **BEHIND** `main` for exact-HEAD certification discipline.

---

## Autonomous recovery observations

| PR | Recovery class (Coordinator §17.3) | Observed |
|----|-----------------------------------|----------|
| #2717 | `CONFLICTING` / DIRTY | Requires ledger reconcile + rebase; not auto-mergeable |
| #2727 | `BEHIND` + unstable CI | Update branch + re-run P2B.5 gate |
| #2732 | `BEHIND` | Update branch; low conflict risk |

**MOI retired paths** (`moi-merge-integration`, `moi-reconcile`) do not perform recovery.

---

## Historical sample (30 merged PRs since 2026-12-01)

Source: GitHub search `is:merged created:>2026-12-01` (30 items). Mixed **docs-only** and **implementation** (e.g. #2725 HM P3-C, #2729 HM P3-D scope).

| Metric | Value | Confidence |
|--------|-------|------------|
| Conflict frequency (sample) | **UNKNOWN** — requires per-PR `mergeable_state` history; not exported in search API | LOW |
| Typical impl PR workflow runs/push | **~33** (attested on #2717) | MEDIUM |
| Hot files (incidents + merge-tree) | `PROGRESS_LEDGER.md`, prod DB guard manifest, `backend/package.json` | HIGH |
| Median/max CI queue time | **UNKNOWN** — needs Actions job `started_at`/`created_at` series | LOW |
| Superseded runs | P2B.5 uses `cancel-in-progress: true` per ref — prior runs canceled, not counted as success | MEDIUM |