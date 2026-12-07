# Implementation phases P1R, P2–P7

No critical integrity finding deferred past its phase.

## P1R — Production risk assessment (read-only)

| | |
|--|--|
| When | **After P1 contract merge, before P2 code rollout** |
| Scope | [PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md](PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md) queries |
| Depends | Owner authorization only |
| Exit | Evidence file + containment decision |
| Forbidden | This integrity-seal operation (no prod access) |

## P2 — Billing integrity, atomicity, historical immutability, SaveDraft

| | |
|--|--|
| Scope | F01 locking; **SaveDraftPriceVersion** + **DuplicatePublishedVersion** (F02); in-tx publish validation (RC-8); publish outbox same tx (F03 catalog side); 409 translator; trigger v3 (RC-13); `lock_version`; Serializable retries |
| Depends | P1 merged; P1R complete for rollout go/no-go |
| Migrations | trigger v3; `lock_version`; outbox insert in publish tx |
| Exit | RC-8,9,10,11,12,13,6 BE; F01,F02 partial; SaveDraft API live |
| CI | `pricebook-publish-postgres-ci.yml` + SaveDraft concurrency cases |

## P3 — Draft lifecycle and safe deletion

| | |
|--|--|
| Scope | DELETE endpoint; counter table + init from MAX; `CancelScheduledPriceVersion`; archive admission |
| Depends | P2 |
| Migrations | `billing_price_book_version_counters` |
| Exit | RC-7, RC-15, OWN-01, OWN-02; **no delete before this phase** |
| RC-14 | Full safe delete needs P4 assignable closed for subscription paths |

## P4 — Subscription price assignment

| | |
|--|--|
| Scope | `assertPriceVersionAssignable`; transactional outbox on assign (F03); schedule execution revalidation |
| Depends | P2 |
| Exit | RC-14, S-6 |

## P5 — Stripe catalog parity and synchronization

| | |
|--|--|
| Scope | F05 parity + invoice preview tests; catalog worker; F06 mapping deactivation; F08 mode payload |
| Depends | P2 publish outbox, P4 boundary |
| Exit | S-1,5,7,8,9; OWN-03,06,07,09 |

## P6 — Frontend integration, UI/UX, i18n

| | |
|--|--|
| Scope | Composite SaveDraft UI only; Stripe tab; modals; 9 locales; Playwright |
| Depends | P2 SaveDraft API + P3–P5 stable |
| Exit | RC-1–7 FE; S-2–3; OWN-11,12; F07 scheduling UX |

## P7 — Integrated certification and release

| | |
|--|--|
| Scope | [MANDATORY_ACCEPTANCE_MATRIX.md](MANDATORY_ACCEPTANCE_MATRIX.md) all PASS; sandbox Stripe |
| Depends | P2–P6 |
| Exit | Owner sign-off; deploy with P1R containment addressed |
| Note | P1R is **not** first run at P7 — re-run delta if P1R predates long gap |