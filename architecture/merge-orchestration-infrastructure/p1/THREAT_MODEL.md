# MOI P1 — Threat model (summary)

| Threat | Mitigation target |
|--------|-------------------|
| Admin bypass merge | Ruleset bypass list empty; App-only merge; audit |
| Stolen `GITHUB_TOKEN` on PR | Token cannot merge `main` in Normal Mode |
| Malicious PR workflow | App cred not exposed to PR workflows; narrow path write |
| Double merge authority | Mode exclusivity + negative tests |
| Queue tampering | Controller-only writes; signed audit trail |
| Ruleset drift | Scheduled read of ruleset API + diff alert (Owner export baseline) |
| Self-authorized App rule change | No Administration permission on App |
| Fork PR secret exfil | No workflow permission on App; OIDC if needed later |

**P1:** design only — penetration tests in P8.