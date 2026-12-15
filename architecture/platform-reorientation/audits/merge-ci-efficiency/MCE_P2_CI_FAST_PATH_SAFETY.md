# MCE-P2 — Docs-only fast path safety (fail-closed)

**Owner decision:** OD-MCE-P0-02 (**ADOPTED**). **Governance:** Coordinator §29 `DOCS_ONLY_FAST_PATH`, §17.3 blocker class.

## Purpose

Reduce redundant P2B.5 job fan-out for **qualified** documentation-only PRs without weakening merge certification for normative or runtime-binding changes.

## Required gate preservation (binding)

| Rule | Rationale |
|------|-----------|
| **Do not** skip an entire **required** workflow via `paths` / `paths-ignore` if branch protection would leave that check **pending** | Pending required checks block merge — same failure mode as today |
| **Prefer** an **always-emitted**, **diff-aware** certification entrypoint (emits `ci-gate` or successor) + **conditional** downstream jobs that no-op or `skip` with explicit “not applicable” when out of scope | Check **identity** reports success; merge authority sees green gate |
| **Unknown applicability** → run **full** certification matrix | Fail-closed |
| **Never** report a skipped job as if it **executed** tests | §27 attestation truthfulness |
| **No branch protection / ruleset changes** in MCE P2 implementation without Owner export + explicit approval (OD-MCE-P0-04) | Zero surprise pending checks |

## Execution authority (read-only verification — planning)

Before P2 workflow edits, implementation PR must **read-only** verify:

- `backend/scripts/test/master-dashboard-p2b5-exec-gate.sh GATE_EXECUTION_AUTHORITY` manifest ↔ `master-dashboard-certification.yml` job list (existing P2B.5 `execution-authority` job).
- Required check **names** on `main` (when exported) match emitted job `name:` fields — especially `CI gate (Master Dashboard certification)`.

No manifest edits in planning or seal PRs.

## Eligibility (ALL required)

| Criterion | Rule |
|-----------|------|
| Admitted plan scope | **Documentation-only** — no `backend/src`, `frontend/src`, `backend/prisma`, lockfiles, or deploy scripts in PR diff |
| Path manifest | Declared `write_scope_globs` ⊆ safe evidence/plan paths (e.g. `architecture/**/evidence/**`, `architecture/**/audits/**`) |
| Exclusions | **Never** fast-path: module registry rows, admission manifests, security authorities, CI/workflow defs, schema/migrations, `ledger/events/**`, DSRG/deploy authorities, `AGENTS.md` / Coordinator edits |
| Labels / attestation | PR body states `DOCS_ONLY_FAST_PATH=CLAIMED` + lists jobs **executed** vs **skipped-not-applicable** (not “skipped as pass”) |
| Exact-HEAD | Any job that **executes** must pass on **PR head** SHA |

## Always full certification (non-exhaustive)

- Diff-aware **`ci-gate`** (or equivalent) — **always emitted** and **success** on every merge-bound PR.
- Full P2B.5 matrix when applicability classifier returns **UNKNOWN** or diff touches excluded paths.
- `module-registry-governance.yml` when registry or normative authority behavior changes.
- All `moi-ledger-*`, `moi-security-validate`, `moi-certification-validate` when ledger paths touched.
- `production-database-guard.yml` when `backend/package.json` or ops scripts touched.
- Postgres domain workflows when matching paths touched.

## P2 implementation guardrails

| Guard | Rationale |
|-------|-----------|
| **Preserve check identity names** | Branch protection / `ci-gate` references must not break |
| **No blanket `architecture/**/*.md` skip** | RC-03 — planning PRs still hit broad `architecture/**` today |
| **No workflow-level paths-ignore** on required suites | Use in-workflow `if:` / diff classifier instead |
| **Truthful reporting** | §27: do not claim “full deploy matrix” if Playwright/nest-boot not applicable |
| **Fail-closed default** | If classifier uncertain → **full** matrix |

## Affected-scope matrix (docs-only PR touching only `architecture/high-mobility/evidence/**`)

| Workflow | Today | After P2 (target) |
|----------|-------|-------------------|
| P2B.5 entry + `ci-gate` | Unconditional trigger | **Always runs** gate job; inner jobs conditional on diff |
| `module-registry-governance` | Runs (`architecture/**`) | Diff-aware: skip only when classifier confirms no registry/normative paths |
| `i18n-governance-new-debt` | Runs | Inline relevance; job completes success when N/A |
| Domain Postgres (path-filtered) | Usually not triggered | Unchanged |
| MOI ledger | If no ledger paths | Not triggered |

**Evidence gap:** before/after **executed** job-minutes on one qualified PR — **UNKNOWN** until P2 implementation PR measures.

## Rollback

Revert diff-aware conditionals; restore unconditional P2B.5 job graph (current behavior).

## Negative tests (planned)

| Case | Expected |
|------|----------|
| Docs PR with hidden `backend/package.json` change | Full matrix **executes**; fast path **not** claimed |
| Docs PR editing `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md` registry table | Registry governance **executes** |
| Fast-path classifier UNKNOWN | Full matrix |
| Required check would be pending if workflow skipped | Implementation **rejected** in review — gate must still emit success |

## Security notes

- Do not use fast path to bypass `moi-security-validate` on MOI script edits.
- `pull_request_target` workflows (`i18n-authority-protection`) remain **out of band**.