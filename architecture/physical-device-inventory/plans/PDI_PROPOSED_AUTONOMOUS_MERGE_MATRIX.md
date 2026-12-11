# PDI — Proposed autonomous merge authorization matrix

**Current status:** `DENIED` — effective only after Owner signs [`PDI_PLAN_ADMISSION_RECORD.md`](PDI_PLAN_ADMISSION_RECORD.md).

| Phase / PR | Proposed autonomous merge | Prerequisites |
|------------|---------------------------|---------------|
| PDI-PR-003A-F008 | YES (if admitted) | Mandatory CI green on exact HEAD; independent review |
| PDI-PR-003B-READ-MODELS | YES (if admitted) | **PDI-T-303** omission tests PASS; postgres CI if SQL paths; no schema diff |
| PDI-PR-004A-SERIALIZER | YES (if admitted) | Security reviewer PASS; PDI-T-401 leakage tests |
| PDI-PR-004B-INTEL-MFA | CONDITIONAL | Merge allowed with fail-closed; **intel CERTIFIED** only if PDI-T-402 + IAM mapped |
| PDI-PR-004C-INSTALL-MUTATIONS | CONDITIONAL | **PDI-T-403** always required; **picker CERTIFIED** only if PDI-T-404 + VO contract |
| PDI-PR-005-HUB-UI | YES (if admitted) | i18n:check; FEUX validators; Playwright smoke optional |
| PDI-PR-006-DRAWER | YES (if admitted) | No listAll fallback; a11y checklist |
| PDI-PR-007-CERT | YES (if admitted) | Cert matrix scenarios executed |
| PDI-PR-008-CLOSEOUT | YES (if admitted) | Final independent review PASS |

**Every merge requires:** remote HEAD verified; mandatory CI success on that SHA; no unresolved blocking findings; branch protection; progress ledger append when platform-scoped.

**Invalidates prior verification:** rebase onto new `main`; amended scope; failed gate; new blocking finding.