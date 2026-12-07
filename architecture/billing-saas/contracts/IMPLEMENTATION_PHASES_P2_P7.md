# Implementation phases P2–P7

No critical integrity finding deferred past its phase.

## P2 — Billing integrity, atomicity, historical immutability

| | |
|--|--|
| Scope | Locking protocol; in-tx publish validation (RC-8); 409 translator; trigger v3 (RC-13); effective-date publish (RC-6 BE); `lockVersion`; concurrency PG tests |
| Depends | P1 contract merged |
| Migrations | `billing_guard_published_price_version_v3`; optional `lockVersion` column |
| Authorities | billing-saas contracts → CURRENT_STATE stub; evidence row |
| CI | extend `pricebook-publish-postgres-ci.yml` with concurrency cases |
| Exit | RC-8,9,10,11,12,13,6 BE closed; 7/7 + new cases green |
| Rollback | forward migration only |
| Risks | trigger blocks anomalous prod data — run PR assessment |

## P3 — Draft lifecycle and safe deletion

| | |
|--|--|
| Scope | DELETE endpoint; counter table; full ref checks; archive admission |
| Depends | P2 |
| Migrations | `billing_price_book_version_counters` |
| Exit | RC-7, RC-15, OWN-01, OWN-02 |
| Risks | incorrect delete if ref query incomplete |

## P4 — Subscription price assignment

| | |
|--|--|
| Scope | `assertPriceVersionAssignable`; schedule job; outbox on assign |
| Depends | P2 |
| Exit | RC-14, S-6 assignment path |
| Risks | Stripe out of sync until P5 |

## P5 — Stripe catalog parity and synchronization

| | |
|--|--|
| Scope | Tiered price create; parity validator; publish outbox worker; OWN-07 |
| Depends | P2, P4 for subscription boundary |
| Exit | S-1,5,7,8,9; OWN-03,06,07,09 |
| Risks | Stripe API changes — pin API version |

## P6 — Frontend integration, UI/UX, i18n

| | |
|--|--|
| Scope | Unified editor; Stripe tab; modals; 9 locales; Playwright gate |
| Depends | P2–P5 APIs stable |
| Exit | RC-1–7 FE; S-2–3; OWN-11,12 |
| CI | new `GATE_PLAYWRIGHT_BILLING_PRICEBOOK` |

## P7 — Integrated certification and release

| | |
|--|--|
| Scope | Production risk assessment execution; sandbox E2E; owner sign-off |
| Depends | P2–P6 |
| Exit | MANDATORY_ACCEPTANCE_MATRIX all PASS |
| Deploy | migrate + monitor metrics |