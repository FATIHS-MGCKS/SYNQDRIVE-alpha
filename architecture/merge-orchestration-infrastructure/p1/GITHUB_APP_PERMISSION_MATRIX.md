# MOI — GitHub App minimum permission matrix (P1 — not installed)

| Permission | Access | Purpose |
|------------|--------|---------|
| Contents | Read & write | Merge `main`, integration branches, state paths |
| Pull requests | Read & write | Merge, labels, comments |
| Actions | Read | Observe check runs |
| Checks | Read | Certification |
| Metadata | Read | Repo identity |
| Administration | **None** | Avoid ruleset self-modification |
| Workflows | **None** on untrusted PRs | App does not run on fork PR code |

**Token:** Short-lived installation token in controller job only — not in fork workflows.

**Rotation:** App credential in GitHub Secrets; rotation procedure in Owner Setup Register.

**Audit:** All merges logged to `state/audit.jsonl` with App id + actor.