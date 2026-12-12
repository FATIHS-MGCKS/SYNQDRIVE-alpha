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

---

## LITE-03 evidence append (2026-12-12)

| Control | Implementation evidence |
|---------|-------------------------|
| App credential not in PR workflows | `workflow-credential-audit.mjs` |
| Privileged merge fail-closed | `mode-lib.mjs` + shadow integration |
| Ruleset tampering (autonomous) | Profiles are read-only JSON; no Admin App permission |
| Kill switch | `MOI_KILL_SWITCH` → Legacy path (Owner sets var O-09) |