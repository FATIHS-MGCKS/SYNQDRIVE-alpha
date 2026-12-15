# POPS-P2 — Autonomous execution and merge policy

**Inactive until** Final Owner Plan Admission records approved plan SHA.

## Coordinator capabilities (post-admission)

- Delegate subphases with bounded write scopes
- Run CI/tests; fix defects within admitted scope
- Merge when `AUTONOMOUS_MERGE_ELIGIBLE: YES` and gates pass
- Continue unrelated subphases when one package blocked

## Owner intervention required

Material architecture change, new SKUs/VPS, security relaxation, cross-workstream ownership change, production deploy, scope expansion beyond admitted plan.

## Subphase eligibility template

| Flag | Default P3–P12 | POPS-RELEASE |
|------|----------------|--------------|
| AUTONOMOUS_EXECUTION_ELIGIBLE | YES (when admitted) | NO |
| AUTONOMOUS_MERGE_ELIGIBLE | YES per subphase if CI+review | NO |
| OWNER_DECISION_REQUIRED | Material changes only | YES (deploy) |
| EXTERNAL_ACCEPTANCE_REQUIRED | P11.3/P11.4 when gated | YES |
| PRODUCTION_MUTATION_REQUIRED | NO until RELEASE | YES |
| DEPLOYMENT_REQUIRED | NO until RELEASE | YES |

## Merge fail-closed

No merge on: failed/pending mandatory checks, scope creep, missing bilateral acceptance, migration safety unverified.

Uses existing Coordinator merge governance — **no** reactivated decommissioned merge bots.