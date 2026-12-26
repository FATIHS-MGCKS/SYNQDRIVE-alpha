# PRS — findings coverage matrix (P0 → P1 target)

**Baseline preserved:** 23 negative (5C/6H/8M/4L) + F-024 positive + F-025 hypothesis + F-026 unverified.  
**Closure rule:** Architecture documented ≠ product finding **CLOSED** (PRS-OD-019).

| ID | Class | Sev | Owner decisions | Target requirement | Phase | Closure evidence |
|----|-------|-----|-----------------|-------------------|-------|------------------|
| F-001 | NEG | CRIT | OD-001,008 | API-wired UI; platform-global | P5/P3 | Playwright list loads API data |
| F-002 | NEG | CRIT | OD-001,002,014 | Remove hardcoded CSV; real upload | P4/P5 | UI + import tests |
| F-003 | NEG | HIGH | OD-002 | Template + spec download | P4 | HTTP + file hash test |
| F-004 | NEG | HIGH | OD-004,018 | Real Mistral jobs vs stub | P6 | AI job integration tests |
| F-005 | NEG | CRIT | OD-001 | Visible data via API | P5 | E2E MA session |
| F-006 | NEG | CRIT | OD-005 | Lifecycle state machine | P6 | Unit + API tests |
| F-007 | NEG | CRIT | OD-003 | Typed fields + mapping | P3 | Schema migration tests |
| F-008 | NEG | HIGH | OD-002,014 | Server CSV parser | P4 | Round-trip DV-002 |
| F-009 | NEG | HIGH | OD-003,002 | Full field mapping | P3/P4 | Matrix conformance tests |
| F-010 | NEG | HIGH | OD-006 | Routable detail | P5 | Playwright deep link |
| F-011 | NEG | HIGH | OD-007 | Conversion saga | P7 | **Partial (P3-011):** unsafe Prisma bypass removed · `501 PRS_CONVERSION_DEFERRED_P7` on live convert route · **Remainder:** PRS-U-P7-001 saga + Organizations integration tests |
| F-012 | NEG | MED | OD-001 | KPI honesty | P5 | Dashboard test |
| F-013 | NEG | MED | OD-011,014 | Retention on delete | P7 | Retention tests |
| F-014 | NEG | MED | OD-001 | Error states | P5 | UI tests |
| F-015 | NEG | MED | OD-001 | Pagination | P5 | API contract test |
| F-016 | NEG | MED | OD-003 | Multi-contact model | P3 | DB tests |
| F-017 | NEG | MED | OD-003,016 | Structured notes | P6 | Activity API tests |
| F-018 | NEG | MED | OD-015 | Lead score | P6 | Score unit tests |
| F-019 | NEG | MED | OD-016 | Tasks | P6 | Task API tests |
| F-020 | NEG | LOW | OD-002,014 | Import idempotency | P4 | Import tests |
| F-021 | NEG | LOW | OD-001 | i18n coverage | P8 | i18n:check + 9 locales |
| F-022 | NEG | LOW | OD-001 | A11y patterns | P8 | a11y audit |
| F-023 | NEG | LOW | — | Registry updated P0 | **ADMIN CLOSED** | Keep AUDIT_IN_PROGRESS |
| F-024 | POS | — | OD-008,009 | Preserve MFA guards | P3+ | Security regression |
| F-025 | HYP | — | OD-019 | Production count reconcile | P9/DV-004 | VPS read-only |
| F-026 | UNVER | — | OD-014,019 | CSV→DB round-trip | P4/DV-002 | Disposable PG |

## Deferred verifications

| DV | Mapped phase | Tests |
|----|--------------|-------|
| DV-001 | P5/P8 | API+PG+UI integration |
| DV-002 | P4/P8 | CSV round-trip |
| DV-003 | P8 | MA Playwright auth |
| DV-004 | P9 | Production read-only |
| DV-005 | P9 | Post-deploy MFA verify |
| DV-006 | P7+ | Legal sign-off record |