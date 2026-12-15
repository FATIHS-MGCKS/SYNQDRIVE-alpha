# Merge & CI efficiency — current state (read-only audit)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_MCE_P0_TARGETED_MERGE_AND_CI_EFFICIENCY_AUDIT` |
| **Mode** | `STRICT_READ_ONLY_AUDIT` — evidence from GitHub API + local git only |
| **`origin/main` @ audit** | `08b4c5ebad493db199d77de481ad3426e86be392` (2026-12-15T11:22:23Z merge #2734) |
| **Auditor** | MCE worker `bc-a1aff752-d25b-5102-9736-d8f7047af220` |

## Governance baseline (preserved)

| Authority | Status |
|-----------|--------|
| [`AGENTS.md`](../../../../AGENTS.md) | Binding — architecture-first, DSRG deploy fail-closed |
| [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../../CURSOR_PROJECTS_COORDINATOR.md) | **ACTIVE** V1 + V1.1 + **V1.2** (§24–§29 @ #2691) — not modified by this audit |
| MOI runtime orchestration | **RETIRED** — [`decisions/DECISION_MOI_RETIREMENT_2026-12-13.md`](../../../merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md) |
| Decentralized ledger (LITE-01) | **RETAINED** — `ledger/events/**` + `moi-ledger-validate` / render CI |
| Admitted implementation plans | **Unchanged** — no plan body edits in this PR |

## Live integration posture

| Mechanism | Role today |
|-----------|------------|
| **Parallel feature PRs → `main`** | Default; Coordinator §17.3 autonomous rebase/recovery when admitted |
| **Exact-HEAD certification** | Master Dashboard P2B.5 workflow (`ci-gate` job) + path-filtered domain workflows |
| **Merge authority** | Owner / Coordinator manual merge (no MOI App enforcement) |
| **Progress evidence** | Frozen snapshot rows + MOI-generated tail in `PROGRESS_LEDGER.md` |

## Incident PR snapshot (2026-12-15 ~12:15 Europe/Berlin)

| PR | Title (short) | `mergeable` | `mergeable_state` | Base SHA (PR) | Behind `main` (commits) | Head SHA |
|----|---------------|-------------|-------------------|---------------|-------------------------|----------|
| [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) | BILLING-KPI-PR2 financial KPIs | `false` | `dirty` | `e2a27746` | 1 | `953c28fe` |
| [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) | Master Dashboard P6-PR5 resilience | `true` | `unstable` | `9ec187df` | 7 | `19c13f0f` |
| [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) | HM P3-D independent reviews | `true` | `clean` | `11283883` | 5 | `d189a637` |

**Local merge-tree (read-only):** `#2717` branch vs `origin/main` → **single** content conflict: `architecture/platform-reorientation/PROGRESS_LEDGER.md` (`changed in both`). No application-code conflict detected in merge-tree output.

## CI surface (repository)

| Metric | Value | Source |
|--------|-------|--------|
| Registered Actions workflows | **56** active (API `list_workflows`) | 2026-12-15 |
| Workflow files with `pull_request` trigger | **37** | `.github/workflows/*.yml` ripgrep |
| Workflow **runs** on one `#2717` HEAD push (`953c28fe`) | **33** distinct workflow runs (page) | `list_workflow_runs?head_sha=` |
| Check runs on same HEAD (snapshot) | **94** (56 success, 27 queued, 10 in_progress) | `list_check_runs_for_ref` |
| P2B.5 certification jobs per run | **12** jobs + aggregating `ci-gate` | `master-dashboard-certification.yml` |

Post-MOI retirement baseline: [`MOI_RETIREMENT_CI_EFFICIENCY_BASELINE_2026-12-13.md`](../../../merge-orchestration-infrastructure/evidence/MOI_RETIREMENT_CI_EFFICIENCY_BASELINE_2026-12-13.md).

## Conflict hotspot classification (legend)

Used in [`CONFLICT_HOTSPOT_MATRIX.md`](CONFLICT_HOTSPOT_MATRIX.md):

| Class | Meaning |
|-------|---------|
| **A** | Append-only / fragment-owned — parallel PRs safe if render CI runs |
| **B** | Regenerate-on-touch (lockfiles, SHA256 manifests) — trivial merge if both sides regen |
| **C** | Single-lane domain contract (schema, port SHA) — coordinate across workstreams |
| **D** | Monolithic narrative doc (`PROGRESS_LEDGER` frozen snapshot zone) — **high conflict** |
| **E** | CI gate / workflow definition — cross-cutting; path filters reduce but do not eliminate fan-out |

## Autonomous recovery & subscriptions

| Topic | Finding |
|-------|---------|
| Coordinator §17.3 recovery | **Designed** for DIRTY/BEHIND PRs; `#2717` blocked on ledger conflict until rebase/reconcile |
| `#2727` `unstable` | Checks pending/failing — not merge-blocked by GitHub merge API alone |
| Cloud agent wake / `cursor-subscriptions` | **UNKNOWN** operational limits from this audit — no production subscription config visible in repo |
| MOI reconcile / merge-integration workflows | **RETIRED** / dispatch-only — no autonomous merge queue |

## Evidence index

| Artifact | Path |
|----------|------|
| Incident detail | [`INCIDENT_EVIDENCE.md`](INCIDENT_EVIDENCE.md) |
| Hotspots | [`CONFLICT_HOTSPOT_MATRIX.md`](CONFLICT_HOTSPOT_MATRIX.md) |
| CI baseline | [`CI_EFFICIENCY_BASELINE.md`](CI_EFFICIENCY_BASELINE.md) |
| GitHub capabilities | [`GITHUB_NATIVE_CAPABILITY_MATRIX.md`](GITHUB_NATIVE_CAPABILITY_MATRIX.md) |
| Root causes | [`ROOT_CAUSE_REGISTER.md`](ROOT_CAUSE_REGISTER.md) |
| Options | [`SOLUTION_COMPARISON.md`](SOLUTION_COMPARISON.md) |
| Owner proposals | [`OWNER_DECISION_PROPOSALS.md`](OWNER_DECISION_PROPOSALS.md) |
| Owner adopted | [`OWNER_DECISIONS_RECORD.md`](OWNER_DECISIONS_RECORD.md) |
| Master plan | [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) |
| Plan digest | [`PLAN_DIGEST.md`](PLAN_DIGEST.md) |
| Consolidated report | [`FINAL_AUDIT_REPORT.md`](FINAL_AUDIT_REPORT.md) |
| Ledger fragment | **Omitted** (closeout) — non-`moi.ledger.event.v1` JSON failed run [49537201047](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49537201047); audit evidence in this directory only |