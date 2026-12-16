# MCE V1.1 CI cycle reduction — independent security review

- No CI bypass: unknown → full heavy matrix; fast paths still run install, execution-authority, ci-gate, moi-ledger when path-triggered, moi-security when triggered.
- Skipped jobs explicitly NOT_APPLICABLE — not treated as PASS for product certification evidence.
- No GitHub settings changes; branch protection UNKNOWN from agent token.
- Ledger layer (a) on push unchanged (#2757).