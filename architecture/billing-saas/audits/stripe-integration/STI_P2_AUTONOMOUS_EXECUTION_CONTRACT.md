# STI-P2 — Autonomous execution contract (future phase)

**Status:** Planning only — `AUTONOMOUS_MERGE_AUTHORIZED=NO`, `IMPLEMENTATION_AUTHORIZED=NO`

## Coordinator responsibilities

- Admit plan SHA after Owner Plan Admission
- Delegate Workers per `STI_P2_EXECUTION_PHASE_REGISTER.json` PR boundaries
- Enforce exclusive file ownership — no Worker edits SUB-owned lifecycle modules
- Exact-head CI attestation before each merge (V1.2 §24)
- Append progress ledger rows; do not edit frozen snapshots
- Owner escalation on OPD-03 unsupported mapping, OPD-04, Test Mode, production

## Sub-agent scopes (implementation)

| Agent role | Scope |
|------------|-------|
| STI-Worker-Provider | PR-001, PR-002 |
| STI-Worker-SF1 | PR-003 |
| STI-Worker-Discount | PR-010 |
| STI-Worker-PM-Invoice | PR-012, PR-014, PR-016 |
| STI-Worker-Recon | PR-018, PR-020 |
| STI-Worker-Catalog | PR-022 (gated) |
| STI-Test-Agent | PR-024 harness |
| STI-Reviewer | Independent review per PR |

## Reviewers

Independent implementation reviewer per PR; cannot be same agent as author.

## Merge eligibility (fail-closed)

- Scope matches PR register
- CI critical jobs success on **exact PR head**
- SF1 gate respected
- No Stripe live mutations without authorization
- Architecture governance report in PR body

## Correction loops

Bounded to Coordinator-defined retry; material scope creep requires plan amendment.

## Cross-workstream

SUB Coordinator sign-off on peer-dependent PRs (003, 010, 016).