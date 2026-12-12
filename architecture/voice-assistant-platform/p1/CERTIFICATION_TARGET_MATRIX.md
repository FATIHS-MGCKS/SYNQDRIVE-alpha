# VAI P1 — Certification target matrix

Proposed **Voice certification gate** (future workflow — addresses VAI-F-P1-004):

| Layer | Suite | Mocked vs live |
|-------|-------|----------------|
| Unit | Module services, flags, entitlement | mocked |
| Security | `test:voice:security` + tenant isolation | mocked DB |
| Contract | HTTP characterization | mocked |
| Webhook | HMAC + idempotency pipeline | fixtures |
| Multi-instance | Dedupe across replicas | test harness |
| Billing | Usage + reconciliation | fixtures |
| Trial abuse | Concurrency + caps | fixtures |
| Playwright | Master Control Center + Org journeys | staging/mock |
| i18n | 9-locale voice keys | static |
| a11y | WCAG spot checks | staging |
| Provider | Twilio/EL sandbox | **live sandbox** (authorized) |
| PSTN | staging canary | **live** (DEFERRAL-04) |

**VAI-F-P1-003:** fix fixtures before claiming security regression green.  
**VAI-F-P1-008:** production SHA attestation separate from functional cert.

P1 does **not** modify test files or workflows.