# Independent security review — post-auth live certification diff

| Field | Value |
|-------|-------|
| Scope | `moi-intent-stage-live-pr.mjs`, `moi-merge-integration.yml` `pr_number` input, Owner O-08/O-09/O-06 docs |
| Verdict | **APPROVE** (no open Medium+ for this diff) |

## Findings

| ID | Severity | Topic | Disposition |
|----|----------|-------|-------------|
| PA-01 | Info | Live PR staging uses `github.token` read-only + `gh pr view` | Accept — no checkout of PR head branch |
| PA-02 | Info | Intent `writer_login` = `GITHUB_ACTOR` on dispatch | Accept — must be trusted dispatcher on `main` |
| PA-03 | Low | Live shadow still does not run integration-ref CI | Documented — not a regression |
| PA-04 | Info | Environment branch protection not agent-auditable | Owner attestation + run evidence |

## Boundaries confirmed

- No `MOI_APP_PRIVATE_KEY` on merge-integration job
- No privileged merge flags enabled
- No ruleset mutation in diff