# POPS-P2 — Predecessor exact-head CI reconciliation

**Rule:** CI certification is **not** transferred across SHAs without independent evidence.

## P0A — PR #2712

| Field | Value |
|-------|-------|
| Final certified HEAD | `70151fed604af1d7b3db430e397b4ef20ffa68fc` |
| Merge commit | `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f` |
| **Admission for P2 planning** | **SATISFIED** (merged on `main`; historical exact-head SUCCESS per P0A closeout) |

## P0B — PR #2716

| Field | Value |
|-------|-------|
| Final certified HEAD | `fc3d373f4d83206fca00b3b7b028258ffa3a0cd8` |
| Merge commit | `2594e8e30de78d75679bd8497e2180003f43106b` |
| **Admission for P2 planning** | **SATISFIED** (merged; 20/22 success, 2 skipped per closeout) |

## P1 — PR #2723

| Distinction | SHA | CI evidence |
|-------------|-----|-------------|
| Earlier certified P1 HEAD | `f5f1848adae05a2fb1a8a05f0b79d87fa27ef3df` | 22/22 SUCCESS (`41_` attestation) |
| **Final merged PR HEAD** | `ea72d90fc698c453d9ce90171473e0362069b7f5` | **22 check runs completed success** on this SHA (GitHub Actions, 2026-12-15) |
| P1 merge commit on `main` | `fa75e16cc6a834b6706aabc8d164b33d65d5df35` | Merge squashed PR; **do not** equate merge SHA with PR HEAD for exact-head CI |

### P1 final HEAD — workflow reconciliation

At Owner handoff, workflow run **49481126051** (`CI gate (Master Dashboard certification)`) was **queued** on `ea72d90fc`.

**Current state (verified 2026-12-15):** run **49481126051** — **conclusion: success** (job completed 08:15 UTC).

| Check (representative) | `ea72d90fc` |
|------------------------|-------------|
| CI gate (Master Dashboard certification) | SUCCESS (run 49481126051) |
| Full critical gate set | **22** workflows — all **success** on final PR HEAD |

**P2 planning admission:** **SATISFIED** — P1 architecture merged; final PR HEAD mandatory checks complete. No waiver. No duplicate CI runs triggered for P2 planning solely to re-wait on completed P1 jobs.

## P2 branch CI

Exact-head CI on the P2 documentation PR HEAD is required for **P2_CERTIFICATION** (see `48_`). Predecessor CI does not substitute for P2 PR HEAD checks.