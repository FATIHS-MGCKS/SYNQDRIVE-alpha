# EMI — Test and acceptance matrix (P2)

Maps mandatory scenarios to **repository suites** and phase ownership. **No invented pass evidence** in P2.

## Mandatory scenarios

| Scenario | Type | Suite / command | Phase | IDs |
|----------|------|-----------------|-------|-----|
| Cross-tenant domain access denied | Negative | backend integration + e2e | P4, P8 | F-006, SEC-005 |
| Concurrent duplicate domain claims | Concurrency | integration + DB | P4 | F-006 |
| Unauthorized sender usage | Security | policy unit | P3, P4 | OD-004 |
| Invalid / missing entitlement | Negative | contract + guard | P6 | OA-06, F-003 |
| Expired subscription (add-on) | Negative | billing stub + guard | P6 | OD-005 |
| Revoked / suspended domain | Negative | lifecycle integration | P4, P5 | DOMAIN contract |
| Silent platform fallback prevention | Security | policy characterization | P4 | OA-05, SEC-003 |
| Provider capacity exhaustion (3 domains) | Negative | integration mock + V-TEST | P4, P8 | F-004 |
| Platform + IAM reserve not starved | Positive | quota concurrency | P6 | OD-006 |
| Concurrent quota reservation | Concurrency | load test / integration | P6 | SEC-010 |
| Duplicate dispatch idempotency | Positive | outbound-email unit | P3 | dispatch contract |
| Ambiguous provider acceptance | Recovery | adapter tests | P3, P5 | P3-S5 |
| Retry idempotency | Positive | worker tests | P3, P5 | — |
| Webhook replay / dedupe | Security | resend-webhook tests | P5 | SEC-007 |
| Invalid webhook signature | Negative | unit | P5 | SEC-007 |
| Out-of-order delivery events | Positive | state machine tests | P5 | — |
| Suppression enforcement | Negative | webhook + send | P5 | F-007, SEC-006 |
| Organization sending suspension | Negative | admin API | P5, P7 | OD-007 |
| IAM invite + password reset | Positive | IAM + outbound | P3, P5 | F-001, F-002 |
| Sensitive token leakage | Security | log redaction audit | P3 | SEC-009 |
| Billing double-count prevention | Positive | metering integration | P6 | OD-006 |
| Zero-price subscription lifecycle | Positive | billing e2e (scoped) | P6 | OD-005 |
| Legacy signature migration | Migration | data migration test | P7 | OA-08 |
| Conflicting signature values | Migration | deterministic resolver | P7 | UI consolidation |
| Legacy route redirect | E2E | Playwright rental | P7 | OA-03 |
| CC functional parity | E2E | parity checklist | P7 | OA-02 |
| Mobile + desktop navigation | E2E | Playwright viewports | P7 | FEUX |
| Nine-locale i18n | Structural | `cd frontend && npm run i18n:check` | P7, P8 | MA-08, F-009 |
| No API-key exposure | Security | MA-05 DOM scan | P7, P8 | OD-009 |
| No frontend credential ops | Security | API contract review | P7 | OD-009 |
| Real provider validation | Staging | Owner-authorized V-TEST | P8 | F-014, provider matrix |

## CI governance (preserve)

| Gate | Requirement |
|------|-------------|
| Repository **CI gate (all critical jobs)** | Mandatory on every implementation PR exact HEAD |
| Module registry | `bash architecture/scripts/validate-module-registry.sh` when registry facts change |
| FEUX graphs | When Master/Rental email routes change materially |
| P2B.5 / Coordinator | Liveness + mergeability reconciliation per `CURSOR_PROJECTS_COORDINATOR.md` §17–§23 |

## Phase test obligations summary

| Phase | Minimum automated evidence |
|-------|---------------------------|
| P3 | `backend` outbound-email + IAM related tests green |
| P4 | Domain lifecycle integration + negative tenancy |
| P5 | Webhook + producer contract tests |
| P6 | Entitlement + quota concurrency |
| P7 | Playwright MA + CC + i18n:check |
| P8 | Full matrix rows marked TESTED or CERTIFIED with links |