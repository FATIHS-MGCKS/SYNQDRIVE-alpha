# MCE-P2 — Docs-only fast path safety (fail-closed)

**Owner decision:** OD-MCE-P0-02 (**ADOPTED**). **Governance:** Coordinator §29 `DOCS_ONLY_FAST_PATH`, §17.3 blocker class.

## Purpose

Reduce redundant P2B.5 / domain workflow fan-out for **qualified** documentation-only PRs without weakening merge certification for normative or runtime-binding changes.

## Eligibility (ALL required)

| Criterion | Rule |
|-----------|------|
| Admitted plan scope | **Documentation-only** — no `backend/src`, `frontend/src`, `backend/prisma`, lockfiles, or deploy scripts in PR diff |
| Path manifest | Declared `write_scope_globs` ⊆ safe evidence/plan paths (e.g. `architecture/**/evidence/**`, `architecture/**/audits/**`) |
| Exclusions | **Never** fast-path: module registry rows, admission manifests, security authorities, CI/workflow defs, schema/migrations, `ledger/events/**`, DSRG/deploy authorities, `AGENTS.md` / Coordinator edits |
| Labels / attestation | PR body states `DOCS_ONLY_FAST_PATH=CLAIMED` + lists which checks are **expected skipped** vs run |
| Exact-HEAD | Any check that **runs** must pass on **PR head** SHA — no `main` baseline substitution |

## Always full certification (non-exhaustive)

- `master-dashboard-certification.yml` **`ci-gate`** — **required** until P2 implements an explicit **narrow** P2B.5 subset workflow (separate admission + A/B measurement).
- `module-registry-governance.yml` when `architecture/**` includes registry or authority **behavior** changes.
- All `moi-ledger-*`, `moi-security-validate`, `moi-certification-validate` when ledger paths touched.
- `production-database-guard.yml` when `backend/package.json` or ops scripts touched.
- Postgres domain workflows when matching paths touched.

## P2 implementation guardrails

| Guard | Rationale |
|-------|-----------|
| **Preserve check identity names** | Branch protection / `ci-gate` references must not break |
| **No blanket `architecture/**/*.md` skip** | RC-03 — planning PRs still hit broad `architecture/**` today |
| **Path filters additive only** | Implement `paths` / `paths-ignore` on P2B.5 — do not remove jobs from required checks without ruleset update (OD-MCE-P0-04) |
| **Truthful reporting** | §27 attestation: do not claim “full deploy matrix” if Playwright/nest-boot skipped |
| **Fail-closed default** | If classifier uncertain → **full** matrix |

## Affected-scope matrix (docs-only PR touching only `architecture/high-mobility/evidence/**`)

| Workflow | Today | After P2 (target) |
|----------|-------|-------------------|
| P2B.5 | Runs (unconditional) | **Subset** or `paths-ignore` for qualified glob — **measure first** |
| `module-registry-governance` | Runs (`architecture/**`) | Skip if diff excludes registry + `SYNQDRIVE_RENTAL_ARCHITECTURE.md` — **requires diff-aware gate or tighter paths** |
| `i18n-governance-new-debt` | Runs | Inline relevance may skip heavy work — verify job still **success** |
| Domain Postgres (37 path-filtered) | Usually **skipped** | Unchanged |
| MOI ledger | If no ledger paths | **skipped** |

**Evidence gap:** before/after workflow run count on one qualified PR — **UNKNOWN** until P2 implementation PR measures.

## Rollback

Revert P2B.5 `paths-ignore` / subset workflow; restore unconditional `pull_request` on P2B.5.

## Negative tests (planned)

| Case | Expected |
|------|----------|
| Docs PR with hidden `backend/package.json` change | Full matrix runs; fast path **not** claimed |
| Docs PR editing `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md` registry table | `module-registry-governance` **runs** |
| Fast-path PR with failing subset gate | Merge **denied** |

## Security notes

- Do not use fast path to bypass `moi-security-validate` on MOI script edits.
- `pull_request_target` workflows (`i18n-authority-protection`) remain **out of band** — not part of fast-path reduction scope.