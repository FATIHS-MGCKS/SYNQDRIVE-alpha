# Independent security review — live shadow GH_TOKEN remediation

| Field | Value |
|-------|-------|
| Scope | `.github/workflows/moi-merge-integration.yml` staging step; `moi-intent-stage-workflow-step.mjs`; `moi-gh-readonly.mjs`; `moi-intent-input.mjs` |
| Verdict | **APPROVE** (no open Medium+ for this diff) |

## Findings

| ID | Severity | Topic | Disposition |
|----|----------|-------|-------------|
| LS-01 | Info | Staging uses `github.token` read-only for `gh pr view` | Accept — matches shadow integration step credential class |
| LS-02 | Info | Removed bash `${REQUEST_ID}` path interpolation + inline `node -e` | Accept — closes injection surface on dispatch inputs |
| LS-03 | Info | PR number restricted to `^\d{1,6}$` | Accept |
| LS-04 | Info | UUID v4 enforced before `mkdir` / live API | Accept |
| LS-05 | Info | Integration-ref CI on dedicated ref still not implemented | Documented gap — not in scope |

## Boundaries confirmed

- No new secrets or workflow permissions
- No App private key on merge-integration staging
- No privileged merge / Normal Mode flags