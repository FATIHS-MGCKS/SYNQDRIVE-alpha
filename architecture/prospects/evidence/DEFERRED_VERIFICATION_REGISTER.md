# PRS — deferred verification register (P0)

Items **not executed** during P0. Status is **DEFERRED** or **BLOCKED** — never reported as PASS.

| ID | Verification | Blocking reason | Future phase | Environment | Acceptance criteria | Release-blocking for P0 docs? |
|----|--------------|-----------------|--------------|-------------|---------------------|-------------------------------|
| PRS-DV-001 | Disposable Postgres — create prospect via API, open detail drawer wired to API | No `DATABASE_URL` / disposable PG on P0 agent; UI not API-wired (PRS-F-001) | P1 | CI disposable PG + integrated frontend | Synthetic row round-trip; detail fields match DB | **No** (P0 repo audit complete) |
| PRS-DV-002 | CSV → parse → API → DB round-trip | **IN_PROGRESS (PRS-U-P4-008)** — disposable PG round-trip spec added; engineering CLOSE after opt-in CI pass + review gate | P4 | Disposable PG + import/export services | v1.1 fixture imports → export → re-import without undocumented loss on asserted keys | **No** |
| PRS-DV-003 | Authenticated Master Admin browser session (Acquisition Center) | **IN_PROGRESS (PRS-U-P5-009)** — MA auth fixture + mocked API in `master-prospects-smoke.spec.ts`; engineering subset (list, deep link, import dialog + template); full file preview path optional later | P5 / MA Playwright | CI `GATE_PLAYWRIGHT_PROSPECTS_SMOKE` | List loads; import dialog + template download; deep-link fail-closed | **No** (engineering CLOSE path via P5-009) |
| PRS-DV-004 | Production prospect inventory count & config | Production read-only **NOT_EXECUTED** by design for P0 seal | P0+ attestation or P1 pre-deploy | VPS read-only SQL / health | Count reconciled with UI after P1 wire-up | **No** for P0 docs seal |
| PRS-DV-005 | Production MFA / route config for `/admin/prospects` | Same as PRS-DV-004 | Post-P1 deploy verification | Production read-only | Matches repository guard expectations (extends PRS-F-024) | **No** |
| PRS-DV-006 | Legal / GDPR / marketing-contact eligibility sign-off | Requires Owner/legal — not an engineering test | Pre-outreach P1+ | Legal review record | PRS-OD-009, PRS-OD-010, PRS-OD-011 approved | **Yes** for production outreach features only; **No** for P0 audit merge |

## Related finding / traceability

| Deferred ID | Finding |
|-------------|---------|
| PRS-DV-001, PRS-DV-003 | PRS-F-001, PRS-F-005, PRS-F-010 |
| PRS-DV-002 | PRS-F-026 |
| PRS-DV-004, PRS-DV-005 | PRS-F-025 |
| PRS-DV-006 | SECURITY_COMPLIANCE_AUDIT.md; PRS-OD-009–011 |

## P0 evidence executed (not deferred)

| Check | Result |
|-------|--------|
| Repository code inspection | **DONE** |
| `npm test -- --testPathPatterns=prospects` | **4/4 PASS** (HTTP audit harness only — not full stack) |
| `validate-module-registry.sh` | **PASS** (registry portion) |