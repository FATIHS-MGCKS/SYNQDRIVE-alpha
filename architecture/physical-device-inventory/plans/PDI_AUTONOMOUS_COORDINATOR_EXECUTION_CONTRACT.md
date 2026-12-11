# PDI — Autonomous Coordinator execution contract

Binding parent: [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md).

## Roles

| Role | Responsibility |
|------|----------------|
| **Coordinator** | Admission pin, phase gates, integration branch, merge only when matrix allows, ledger updates |
| **Worker** | Bounded implementation per PR write matrix |
| **Test Agent** | Run commands in cert matrix; disposable Postgres when flagged |
| **Security Reviewer** | AuthZ, omission, IDOR, MFA scenarios |
| **Independent Final Reviewer** | Distinct agent; P8 sign-off |

Every agent reads **full** `AGENTS.md` + applicable authorities before assignment.

## Delegation rules

- Non-overlapping file ownership per open PR.
- Model escalation when repeated test failure or security defect — document in execution state.
- Autonomous recovery for ordinary bugs within phase scope.
- **Escalate Owner:** new OD, scope expansion, schema change, prod auth, unresolvable CI on HEAD, governance conflict.

## Evidence

- Store CI run URLs per merge SHA.
- Never fabricate review or test execution.

## Merge / production boundaries

See [`PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md`](PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md) and [`PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md`](PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md).

## Resumable state

See [`PDI_RESUMABLE_EXECUTION_STATE_SPEC.md`](PDI_RESUMABLE_EXECUTION_STATE_SPEC.md).

## Subagent / model escalation (honest limits)

If Cursor Projects cannot spawn workers, Coordinator executes serially with same write-scope rules and records limitation in execution state. Do not claim parallel delegation without evidence.