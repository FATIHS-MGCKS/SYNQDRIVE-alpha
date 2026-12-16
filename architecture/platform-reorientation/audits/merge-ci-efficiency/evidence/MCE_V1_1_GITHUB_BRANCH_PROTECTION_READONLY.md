# GitHub branch protection — read-only probe (MCE-9)

**Date:** 2026-12-16 (Europe/Berlin)  
**Method:** `gh api repos/FATIHS-MGCKS/SYNQDRIVE-alpha/branches/main/protection`  
**Result:** `403 Resource not accessible by integration` — **GITHUB_BRANCH_PROTECTION_STATUS: UNKNOWN** from this agent token.

**No settings mutated.**

Owner/operators with admin: re-run locally and attach JSON to close UNKNOWN:

```bash
gh api repos/FATIHS-MGCKS/SYNQDRIVE-alpha/branches/main/protection
gh api repos/FATIHS-MGCKS/SYNQDRIVE-alpha/rulesets
```

Record manually: required checks strict up-to-date, merge queue enabled/disabled, auto-merge allowed.