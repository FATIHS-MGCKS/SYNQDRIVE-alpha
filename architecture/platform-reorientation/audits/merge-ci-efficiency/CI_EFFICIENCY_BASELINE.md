# CI efficiency baseline

## Why ~30–32 workflows per implementation PR

| Factor | Mechanism | Evidence |
|--------|-----------|----------|
| **Broad `pull_request` triggers** | **37** workflow files include `pull_request` | `.github/workflows` ripgrep 2026-12-15 |
| **Weak or absent path filters** | Many domain Postgres / Battery / readiness workflows fire on any PR | Compare `moi-ledger-validate.yml` (tight paths) vs `master-dashboard-certification.yml` (`pull_request` unconditional) |
| **P2B.5 integrated certification** | Single workflow, **12** jobs + `ci-gate` | `master-dashboard-certification.yml` |
| **Mandatory governance** | `module-registry-governance`, `i18n-governance-new-debt`, `production-database-guard`, MOI ledger/security/cert | Path-filtered but stack on ledger/backend changes |
| **Post-MOI retirement** | 7 runtime MOI workflows removed from PR fan-out | [`MOI_RETIREMENT_CI_EFFICIENCY_BASELINE_2026-12-13.md`](../../../merge-orchestration-infrastructure/evidence/MOI_RETIREMENT_CI_EFFICIENCY_BASELINE_2026-12-13.md) |

**Measured:** PR #2717 HEAD `953c28fe` → **33** distinct workflow runs (GitHub `list_workflow_runs?head_sha=`).

Each workflow is typically 1 job on `ubuntu-latest`; P2B.5 multiplies **jobs** (~12) inside one workflow.

## Doc-only vs implementation PR

| PR type | Example (Dec 2026) | Workflow runs (observed / expected) |
|---------|-------------------|-------------------------------------|
| Docs-only | #2732, #2734 | **Lower** — still triggers P2B.5 (no path filter) unless skipped by concurrency cancel |
| Backend impl + ledger | #2717 | **~33** workflows + 94 check runs |
| Master dashboard impl | #2727 | Same class as #2717 when backend/contracts change |

**Doc-only heavy certification:** P2B.5 runs full install, typecheck, backend/frontend certification, Playwright P2A, i18n authority, production build, nest boot, release isolation, module registry, **ci-gate** — disproportionate for markdown-only PRs.

Coordinator **§29 `DOCS_ONLY_FAST_PATH`** — eligibility rules exist in governance; **implementation status: UNKNOWN** from workflow scan alone (no dedicated docs-only workflow found in quick audit).

## Concurrency, cancellation, caches

| Pattern | Repositories usage |
|---------|-------------------|
| `concurrency: cancel-in-progress: true` | P2B.5 (`master-dashboard-cert-${{ github.ref }}`), MOI ledger validate, many domain workflows |
| Effect | Rapid pushes **supersede** runs — inflates run count, reduces wasted wall time on old SHAs |
| `actions/setup-node` cache | P2B.5 `install-lockfile` job |
| Runner saturation | **UNKNOWN** — no org-level concurrency metrics in repo; queued checks observed (27 queued on #2717 snapshot) |

## Queue vs execution time

| Metric | #2717 snapshot | Historical (30 PR sample) |
|--------|----------------|---------------------------|
| Queued workflow runs | 4 / 33 | **UNKNOWN** median |
| Queued check runs | 27 / 94 | **UNKNOWN** median |
| Max execution | **UNKNOWN** without job-level timing export in this audit | |

**Superseded runs:** Not distinguished in `list_workflow_runs` conclusion counts; treat `conclusion: cancelled` as superseded when present (not dominant in #2717 page sample).

## Relation to prior quantification

- P0 MOI CI reexecution: `architecture/merge-orchestration-infrastructure/evidence/MOI_P0_CI_REEXECUTION_QUANTIFICATION_2026-12-11.md` (referenced by MOI Lite review — not re-run here).
- Post-retirement delta: MOI merge/integration/certify workflows no longer add optional PR paths; ledger + security + certification validate remain.

## Efficiency hypotheses (for Owner options — not proven here)

1. Tighten `pull_request.paths` on P2B.5 for docs-only globs (align §29).
2. Group path-filtered Postgres workflows behind fewer reusable workflows (higher coupling risk).
3. Reduce duplicate Battery/readiness workflows firing on unrelated PRs (inventory needed).
4. Serial integration mutex (Lite Hybrid §3) would reduce **parallel** queue depth but not per-PR job count.