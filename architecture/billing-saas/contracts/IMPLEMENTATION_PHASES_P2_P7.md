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
| Scope | G01 bounded session-lock-before-BEGIN protocol; full old-mutator outage contract; **SaveDraftPriceVersion** + **DuplicatePublishedVersion**; in-tx publish validation; payload-v2 publish outbox fact with immutable target union; canonical 409; trigger v3; `lock_version` |
| Depends | P1 merged; P1R complete for rollout go/no-go |
| Migrations | published version/tier/parent immutability + effective-window trigger v3; `lock_version`; event payload-version admission/validation support |
| Exit | RC-8,9,10,11,12,13,6 BE; F01,F02 partial; SaveDraft API live |
| CI | `pricebook-publish-postgres-ci.yml` + SaveDraft concurrency cases |

## P3 — Draft lifecycle and safe deletion

| | |
|--|--|
| Scope | Counter table + full-outage allocator cutover; G04 RESTRICT FKs/normalized durable references/version+tier DB guards; explicit `cancelled_at` and cancellation guard extension; disabled DELETE endpoint; atomic `CancelScheduledPriceVersion` |
| Depends | P2 fresh-snapshot authority |
| Migrations | `billing_price_book_version_counters`; all commercial version/tier FKs to RESTRICT; normalized command/outbox/delivery guard references; delete guards; scheduled-cancellation marker/guard extension |
| Exit | RC-7, RC-15, OWN-01, OWN-02; **no delete before this phase** |
| Activation | DELETE remains disabled until P4 RC-14 admission and all G04 SQL tests pass |

## P4 — Subscription price assignment

| | |
|--|--|
| Scope | `assertPriceVersionAssignable`; transactional outbox on assign; schedule execution revalidation; enable deletion only after G04 gate |
| Depends | P2 + P3 DB protection |
| Exit | RC-14, S-6, safe-delete activation evidence |

## P5 — Stripe catalog parity and synchronization

| | |
|--|--|
| Scope | full required capability charge parity; account-aware catalog mapping identity/uniqueness; protocol-v2 catalog worker; mapping continuity/deactivation |
| Depends | P2 payload-v2 publish facts, P4 boundary; legacy listeners/workers drained; worker feature gate stays off until P5 |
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

These are development/merge dependencies. No phase authorizes production deployment; see
[CONTRACT_PHASE_DEPENDENCIES.md](CONTRACT_PHASE_DEPENDENCIES.md). In particular, merging
P2 before P6 does not permit a P2-only production release: the existing frontend cannot
supply the binding revision contract, so first write admission waits for the compatible
frontend/backend bundle and full old-mutator outage.