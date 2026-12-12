# PRS P2 — normative plan manifest

Files included in **immutable plan digest** (sorted path order for SHA-256):

1. `architecture/prospects/MASTER_IMPLEMENTATION_PLAN.md`
2. `architecture/prospects/IMPLEMENTATION_PHASE_MATRIX.md`
3. `architecture/prospects/IMPLEMENTATION_DEPENDENCY_GRAPH.md`
4. `architecture/prospects/IMPLEMENTATION_UNIT_REGISTER.md`
5. `architecture/prospects/REQUIREMENTS_TRACEABILITY_MATRIX.md`
6. `architecture/prospects/WRITE_SCOPE_AND_COORDINATION_MATRIX.md`
7. `architecture/prospects/CERTIFICATION_MATRIX.md`
8. `architecture/prospects/MIGRATION_AND_RECOVERY_PLAN.md`
9. `architecture/prospects/PROPOSED_AUTONOMOUS_MERGE_MATRIX.md`
10. `architecture/prospects/AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md`
11. `architecture/prospects/plans/PRS_PLAN_ADMISSION_RECORD.md`

**Excluded from digest:** evidence artifacts, `OPEN_PARAMETERS_REGISTER` (updated in P2 PR but strategic params unchanged), P1 contracts (pre-existing on `main`).

**Digest computation (Owner admission):**

```bash
cd "$(git rev-parse --show-toplevel)"
printf '%s\n' \
  architecture/prospects/MASTER_IMPLEMENTATION_PLAN.md \
  architecture/prospects/IMPLEMENTATION_PHASE_MATRIX.md \
  architecture/prospects/IMPLEMENTATION_DEPENDENCY_GRAPH.md \
  architecture/prospects/IMPLEMENTATION_UNIT_REGISTER.md \
  architecture/prospects/REQUIREMENTS_TRACEABILITY_MATRIX.md \
  architecture/prospects/WRITE_SCOPE_AND_COORDINATION_MATRIX.md \
  architecture/prospects/CERTIFICATION_MATRIX.md \
  architecture/prospects/MIGRATION_AND_RECOVERY_PLAN.md \
  architecture/prospects/PROPOSED_AUTONOMOUS_MERGE_MATRIX.md \
  architecture/prospects/AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md \
  architecture/prospects/plans/PRS_PLAN_ADMISSION_RECORD.md \
| sort | xargs sha256sum | sha256sum
```

Record the **outer** SHA-256 in the admission record — **not** inside files being hashed.