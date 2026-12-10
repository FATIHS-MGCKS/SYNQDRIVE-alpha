# PDI — Proposed autonomous merge authorization matrix

**Current status:** `DENIED` — effective only after Owner signs [`PDI_PLAN_ADMISSION_RECORD.md`](PDI_PLAN_ADMISSION_RECORD.md).

| Phase / PR | Proposed autonomous merge | Prerequisites |
|------------|---------------------------|---------------|
| PDI-PR-003A-F008 | YES (if admitted) | Exact-HEAD CI 16+ success; independent review; docs if authority touched |
| PDI-PR-003B-READ-MODELS | YES (if admitted) | Postgres CI if SQL paths; no schema diff |
| PDI-PR-004A-SERIALIZER | YES (if admitted) | Security reviewer PASS; omission tests |
| PDI-PR-004B-INTEL-MFA | CONDITIONAL | **PDI-TD-IAM-MFA-001** cleared OR fail-closed shipped + documented |
| PDI-PR-004C-INSTALL-SEARCH | CONDITIONAL | **PDI-TD-VO-SEARCH-001** contract available |
| PDI-PR-005-HUB-UI | YES (if admitted) | i18n:check; FEUX validators; Playwright smoke optional |
| PDI-PR-006-DRAWER | YES (if admitted) | No listAll fallback; a11y checklist |
| PDI-PR-007-CERT | YES (if admitted) | Cert matrix scenarios executed |
| PDI-PR-008-CLOSEOUT | YES (if admitted) | Final independent review PASS |

**Every merge requires:** remote HEAD verified; mandatory CI success on that SHA; no unresolved blocking findings; branch protection; progress ledger append when platform-scoped.

**Invalidates prior verification:** rebase onto new `main`; amended scope; failed gate; new blocking finding.