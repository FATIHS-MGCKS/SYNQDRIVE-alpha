# PRS — autonomous Coordinator execution contract (post–plan admission)

**Binding when:** Owner sets `ADMISSION_RECORD_STATUS=ADMITTED` on [`plans/PRS_PLAN_ADMISSION_RECORD.md`](plans/PRS_PLAN_ADMISSION_RECORD.md).

**Accountable role:** Cursor Projects Coordinator per [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) V1.1 §17–§23.

## Coordinator duties

1. Read immutable plan SHA + full `AGENTS.md` before each phase wave.
2. Maintain resumable inventory: open PRs, remote HEAD SHAs, blocker class, next authorized unit.
3. Delegate bounded units to sub-agents with explicit **write scopes** from [`WRITE_SCOPE_AND_COORDINATION_MATRIX.md`](WRITE_SCOPE_AND_COORDINATION_MATRIX.md).
4. Escalate model tier on repeated CI failures or architectural ambiguity (§5.6).
5. Recover ordinary merge conflicts with `main` semantically; preserve concurrent ledger/registry rows.
6. Schedule **independent** reviewers who did not author the PR diff.
7. Verify exact-head mandatory CI + branch protection before any admitted autonomous merge.
8. Continue to next authorized unit without Owner ping for each green merge **unless** blocker classes §17.3 apply.
9. Append module authority + platform ledger in same PR as substantive implementation.
10. **Never** enable production deploy, legal live processing, or CAPABILITY-C scope.

## Proposed sub-agent capabilities (not headcount)

| Capability | Typical units |
|------------|---------------|
| Backend / persistence | P3, parts of P4/P6 |
| Migrations / PG tests | P3–P4 |
| CSV / entity resolution | P4 |
| Master Admin frontend | P5 |
| Geographic integration | P5 |
| Mistral / budget / AI security | P6 |
| Lifecycle / tasks | P6 |
| Conversion / compliance | P7 |
| Test / regression engineering | P8 |
| Independent architecture + security review | Each phase gate |

## MOI

Use MOI Lite Hybrid **policies** as documentation only — **no** automated merge queue runtime until separately admitted and implemented.

## Owner escalation triggers

- PRS-AF-004 unresolved without waiver.
- Legal gates OP-009–011 required for scoped feature.
- Scope change to Owner decisions or new AI provider.
- AUTHORITY_ACTIVE promotion request.
- Production or paid-provider boundary expansion.