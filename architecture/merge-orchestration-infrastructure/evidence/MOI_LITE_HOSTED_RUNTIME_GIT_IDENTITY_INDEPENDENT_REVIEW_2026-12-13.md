# Independent architecture review — hosted runtime git identity remediation

| Field | Value |
|-------|-------|
| PR | [#2675](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2675) |
| Scope | `git-identity.mjs`, `integration-candidate.mjs`, `integration-ledger-finalize.mjs`, `merge-integration-run.mjs`, `privileged-merge-execute.mjs`, `moi-merge-validate.yml` |
| HEAD | `df6390d8107b3879104b0734eef27ed4bac1d92d` |
| MOI-AMD-001 / CORRECTION-007 | **Preserved** — certified integration candidate now includes finalized ledger tree |
| Normal / Governance V1.2 activation | **Not in scope** |

## Findings

| ID | Severity | Finding | Disposition |
|----|----------|---------|-------------|
| AR-01 | Info | Process-scoped `GIT_AUTHOR_*` / `GIT_COMMITTER_*` replaces implicit repo config for `commit-tree` | **Accept** — fixes hosted empty-ident failure without mutating global git config |
| AR-02 | Info | `finalizeLedgerOnIntegrationCandidate` recommits merge parents with post-render tree | **Accept** — aligns with `MOI_LITE_HYBRID_TARGET_ARCHITECTURE` integration sequence |
| AR-03 | Info | Attestations bind `certified_integration_candidate_sha` distinct from pre-ledger merge commit | **Accept** — equivalence records `ledger_incorporated` |
| AR-04 | Info | Privileged merge gate allows ledger-incorporated certified tree | **Accept** — shadow path still fail-closed on privileged flags |
| AR-05 | Low | Integration-ref mandatory CI on certified SHA still `NOT_RUN_SHADOW` | **Documented gap** — unchanged from LITE-04 acceptance |

**Review outcome:** **APPROVE** for autonomous merge when exact-head CI green (`df6390d81`).