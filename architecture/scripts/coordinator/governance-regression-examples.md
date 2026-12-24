# Coordinator governance regression — realistic examples

See `governance-regression-scenarios.json` for machine fixtures. Human-readable samples:

## Valid PASS (RI-02)

```json
{
  "reviewed_head_sha": "<40-char PR head>",
  "implementer_agent_id": "bc-…",
  "reviewer_agent_id": "bc-… (distinct)",
  "reviewer_model": "cursor-grok-4.7-high",
  "verdict": "PASS",
  "blocking_findings": [],
  "independence_attestation": true
}
```

## False PASS caught (RI-01)

Same as above but `"blocking_findings": [{ "id": "F1", "severity": "BLOCKING", "status": "OPEN" }]` → **INVALID**.

## Owner waiver (RI-21)

`"status": "WAIVED"` on BLOCKING → mechanical **VALID** for PASS; Owner OD-* must exist in review prose.

## Scope tier fixtures (SC suite)

Machine fixtures: `governance-scope-regression-scenarios.json` (SC-01–SC-18). Classification logic: `scope-classification.mjs` (`classifyPath` / `classifyChangeSet`).

### T0 IN_SCOPE_PRIMARY (SC-01)

```json
{
  "changed_paths": ["architecture/scripts/coordinator/validate-coordinator-governance.mjs"],
  "admission": {
    "t0_globs": ["architecture/scripts/coordinator/**"]
  }
}
```

→ aggregate `VALID`, tier **T0** (`IN_SCOPE_PRIMARY`). Aliases: `in_scope_primary_globs`, `write_scope_globs` (§31.4 / §25).

### Empty admission — Owner repro (SC-07 / SC-13 / SC-20)

```bash
node architecture/scripts/coordinator/scope-classification.mjs --path AGENTS.md --admission '{}'
node architecture/scripts/coordinator/scope-classification.mjs --path architecture/CURSOR_PROJECTS_COORDINATOR.md --admission '{}'
node architecture/scripts/coordinator/scope-classification.mjs --path backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts --admission '{}'
```

Expect `REVIEW_REQUIRED` (governance) or `INVALID` (product test) — never unconditional T1.4/T0 **VALID**.

### Authorized governance amendment (SC-19)

```json
{
  "governance_amendment_authorized": true,
  "owner_merge_note": "CG145 Owner-merge PR #2910",
  "t0_paths": ["architecture/CURSOR_PROJECTS_COORDINATOR.md"]
}
```

### T2 foreign runtime (SC-08)

Path `backend/src/rental/foo.service.ts` without admission mapping → `INVALID` / `T2_PROTECTED_OR_FUNCTIONAL_EXPANSION`.

### REVIEW_REQUIRED (SC-11)

Uncertain architecture ownership → mechanical **REVIEW_REQUIRED** (not filename-only safe classification).

Run both suites: `node architecture/scripts/coordinator/validate-coordinator-governance.mjs --regression --report`

## Limitations

- Validator does not fetch live GitHub PR diffs; SC uses JSON admission fixtures only.
- `reviewer_model` allowlist is conservative; unknown slugs → **REVIEW_REQUIRED**, not auto-fail.