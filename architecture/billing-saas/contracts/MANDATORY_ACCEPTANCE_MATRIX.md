# F10 / G06 — Exhaustive mandatory acceptance traceability

Every row is mandatory. `PG` means real disposable PostgreSQL, not mocks. `CI` means a
permanent executable PR/main gate. Final evidence records the exact tested commit SHA.
In the RC/S/OWN/F/G tables the first column is the individual binding authority clause;
no range or wildcard satisfies another row. The detailed table names its authority
explicitly. P7 machine evidence has one record per row:
`{caseId, authorityClause, phase, executableOrGovernanceCheck, expected, gate, result,
artifactUri, testedCommitSha}`. `result=PASS` is valid only when the executable/gate and
`testedCommitSha` are present; justified non-runtime governance checks identify their
validator and reviewed artifact instead.

## RC-1 through RC-15

| Requirement | Phase | Explicit acceptance evidence | Expected | Gate |
|---|---|---|---|---|
| RC-1 | P6 | Playwright save older draft | selected version preserved | CI |
| RC-2 | P2/P6 | SaveDraft API + dirty tier-mode Playwright | no independent destructive PATCH | CI |
| RC-3 | P6 | Playwright injected 4xx/5xx | typed error visible | CI |
| RC-4 | P6 | Playwright navigation/book/version switch | dirty state preserved or confirmed | CI |
| RC-5 | P2/P6 | DTO/API + UI metadata test | label/date validation consistent | CI |
| RC-6 | P2/P6 | PG publish + Playwright payload assertion | explicit effectiveFrom persisted | CI |
| RC-7 | P3/P6 | delete/archive API + dialog tests | distinct actions and confirmation | CI |
| RC-8 | P2 | PG publish/save both orderings | no invalid ACTIVE state | CI |
| RC-9 | P2 | exception translator integration | known DB conflict never raw 500 | CI |
| RC-10 | P2/P3 | PG concurrent allocation | unique monotonic number or typed 409 | CI |
| RC-11 | P2 | PG double publish | loser gets canonical 409 | CI |
| RC-12 | P2 | PG SaveDraft/duplicate concurrency | all draft paths share authority | CI |
| RC-13 | P2 | direct SQL update/delete published + archived | triggers reject commercial mutation | CI |
| RC-14 | P4 | assignment API/PG with DRAFT target | 409 not assignable | CI |
| RC-15 | P3 | API + direct SQL full reference matrix | deletion rejected for every reference | CI |

## S-1 through S-9

| Requirement | Phase | Explicit acceptance evidence | Expected | Gate |
|---|---|---|---|---|
| S-1 | P5 | Stripe TEST tiered object + previews | no flat entry-tier fallback | CI/sandbox |
| S-2 | P6 | Playwright TEST runtime | LIVE actions unavailable | CI |
| S-3 | P6 | Playwright DRAFT mapping | manual mapping disabled | CI |
| S-4 | P7 | IAM/MFA negative matrix | delegate denied pricebook writes | CI |
| S-5 | P5 | retrieved Price structural/hash comparison | provider object verified | CI/sandbox |
| S-6 | P4 | PG schedule/execute outbox test | no early sync; boundary enqueue atomic | CI |
| S-7 | P2/P5 | PG publish rollback + worker test | publish outbox atomic/idempotent | CI |
| S-8 | P5 | referenced mapping deactivation tests | fail closed; continuity preserved | CI |
| S-9 | P5 | unconfigured/mode/account mismatch tests | no external dispatch | CI |

## OWN-01 through OWN-12

| Requirement | Phase | Explicit acceptance evidence | Expected | Gate |
|---|---|---|---|---|
| OWN-01 | P3 | delete unused never-published draft API+SQL | row removed only when unreferenced | CI |
| OWN-02 | P3 | allocate/delete/allocate PG sequence | version number never reused | CI |
| OWN-03 | P5 | VOLUME and GRADUATED boundary previews | full supported parity | CI/sandbox |
| OWN-04 | P7 | role/grant/MFA positive+negative matrix | no IAM expansion | CI |
| OWN-05 | P2 | direct SQL ever-published mutation matrix | commercial content immutable | CI |
| OWN-06 | P5 | TEST/LIVE/account mismatch matrix | runtime-target alignment | CI |
| OWN-07 | P5 | active/scheduled/pending/provider refs | no unsafe automatic deactivation | CI/sandbox |
| OWN-08 | P5 | resolver/orchestrator contract test | local version/tiers remain authority | CI |
| OWN-09 | P2/P5 | crash/replay/idempotency test | observable durable sync | CI |
| OWN-10 | P2 | publish PG test with existing subscriptions | no implicit migration | CI |
| OWN-11 | P2/P6 | composite SaveDraft rollback + one-call UI | atomic unified editor | CI |
| OWN-12 | P6 | `i18n:check` for de,en,pl,fr,cs,nl,es,tr,it | all nine locales complete | CI |

## F01 through F10

| Requirement | Phase | Explicit acceptance evidence | Expected | Gate |
|---|---|---|---|---|
| F01 | P2 | PG raw-key lock + fresh-snapshot contention suite | canonical namespace and safe restart | CI |
| F02 | P2 | SaveDraft/duplicate step fault injection | no partial persistence | CI |
| F03 | P2/P4 | mutation+audit+outbox rollback tests | same-transaction durability | CI |
| F04 | P2/P3 | trigger/FK/direct SQL matrix | complete historical/reference integrity | CI |
| F05 | P5 | full capability + boundary preview matrix | supported full parity; unsupported fail closed | CI/sandbox |
| F06 | P5 | existing-subscription continuity matrix | referenced mappings remain usable | CI/sandbox |
| F07 | P2/P3 | PG window/scheduling suite + PR2543 7/7 | deterministic continuous windows | CI |
| F08 | P5 | NONE/TEST/LIVE/account replay matrix | immutable target and readiness | CI |
| F09 | P2–P6 | contract/static phase dependency validator | no contradictory alternatives | CI |
| F10 | P7 | machine traceability validator over this matrix | every row has evidence/result/SHA | CI |

## G01 through G08 and OD-SCHED-01

| Requirement | Phase | Explicit acceptance evidence | Expected | Gate |
|---|---|---|---|---|
| G01 | P2/release | PG stale-snapshot reproduction + full old-mutator outage rehearsal | fresh snapshot; no old mutator admitted | CI + release gate |
| G02 | P2/P3 | PG schedule/cancel/immediate/future matrix | no overlap or unintended gap | CI |
| G03 | P2 | fault-injected 40001/40P01/P2034 | ≤3 attempts/≤750ms then typed 409 | CI |
| G04 | P3/P4 | direct SQL FK/trigger + concurrent writer/delete | no SET NULL/CASCADE commercial loss | CI |
| G05 | P5 | account/mode/intent/capability replay matrix | no retarget or duplicate | CI/sandbox |
| G06 | P7 | traceability validator | RC/S/OWN/F/G/OD all individual | CI |
| G07 | P1R | canonical SQL on migrated disposable PG + authorized P1R | schema-valid; SAFE/EXPOSURE/UNKNOWN | pre-rollout gate |
| G08 | P2–P6/release | compatibility, full-outage and capability tests | no unsafe allocator/API/worker mix | CI + release gate |
| OD-SCHED-01 | P2 | second future publish PG test | typed 409; unlimited DRAFT remains allowed | CI |

## Mandatory detailed executable cases

| Case | Authority | Phase | Explicit coverage | Expected | Mandatory gate |
|---|---|---|---|---|---|
| LOCK-STALE-SNAPSHOT | F01/G01 | P2 | old xact-lock stale snapshot + new lock-before-BEGIN | defect reproduced; fresh authoritative read | PG CI |
| LOCK-DEADLINE | G03 | P2 | held advisory lock beyond monotonic budget | ≤750 ms total then 409 `CONCURRENT_PRICE_BOOK_MUTATION` | PG CI |
| CUTOVER-503 | G01/G03 | release | gateway barrier while old mutators drain | 503 `PRICEBOOK_MUTATIONS_DRAINING` + `Retry-After`; no request reaches old writer | release rehearsal gate |
| CONC-PUBLISH-SAVE | RC-8/F01 | P2 | publish→save and save→publish | deterministic winner/409 | PG CI |
| CONC-PUBLISH-DELETE | F04/G04 | P3 | publish→delete and delete→publish | published row retained or publish sees not found; no partial state | PG CI |
| CONC-DELETE-REFERENCE | RC-15/G04 | P3/P4 | delete→reference and reference→delete | no orphan/null; deterministic rejection | PG CI |
| ROLLBACK-SAVE | F02/OWN-11 | P2 | fail metadata, tier, revision and audit step | all draft state rolls back | PG CI |
| ROLLBACK-DUPLICATE | F02/OWN-11 | P2/P3 | fail version, tier, counter and audit step | no partial clone or ambiguous allocation | PG CI |
| ROLLBACK-AUDIT-OUTBOX | F03 | P2/P4 | fail audit/outbox inserts for publish/assignment/schedule | business mutation rolls back | PG CI |
| VERSION-NON-REUSE | OWN-02/F09 | P3 | allocate/delete/allocate and concurrent allocation | counter strictly increases | PG CI |
| COUNTER-CUTOVER | G08 | P3/release | old allocator stopped; migrate MAX+1; new allocator starts | no old/new allocator overlap | PG CI + release gate |
| COUNTER-NEW-BOOK | OWN-02/G08 | P3 | create new book then first/concurrent draft allocation | counter row starts at 1 atomically; no fallback/missing row | PG CI |
| REF-SUB | G04/RC-15 | P3 | `billing_subscriptions.price_version_id` | direct SQL delete blocked | PG CI |
| REF-ITEM-V | G04/RC-15 | P3 | `billing_subscription_items.price_version_id` | blocked | PG CI |
| REF-ITEM-T | G04/RC-15 | P3 | `billing_subscription_items.price_tier_id` | tier/version cascade blocked | PG CI |
| REF-USAGE-V | G04/RC-15 | P3 | `billing_usage_snapshots.price_version_id` | blocked | PG CI |
| REF-USAGE-T | G04/RC-15 | P3 | `billing_usage_snapshots.price_tier_id` | blocked | PG CI |
| REF-OVERRIDE | G04/RC-15 | P3 | organization override version ref | blocked | PG CI |
| REF-MAPPING | G04/RC-15 | P3 | Stripe catalog mapping version ref | blocked | PG CI |
| REF-OUTBOX-PARENT | G04/F04 | P3 | parent PENDING/PROCESSING/FAILED/DEAD_LETTER normalized ref | blocked until authoritative terminal release | PG CI |
| REF-OUTBOX-DELIVERY | G04/F04 | P3 | delivery PENDING/PROCESSING/DEAD_LETTER normalized ref | blocked until non-replayable | PG CI |
| REF-COMMAND | G04/F04 | P3 | command PENDING/PROCESSING/retryable FAILED normalized ref | blocked until non-retryable terminal state | PG CI |
| HIST-VERSION | F04/OWN-05 | P2 | direct SQL update/delete ACTIVE and ARCHIVED published rows | immutable fields/delete rejected | PG CI |
| HIST-TIER | F04/OWN-05 | P2/P3 | direct SQL update/delete/insert published tiers | rejected | PG CI |
| HIST-PARENT | F04/OWN-05 | P2/P3 | direct SQL currency/interval/model/product mutation | rejected after first publish | PG CI |
| WINDOW-SINGLE-FUTURE | G02/OD-SCHED-01 | P2 | first future publish then earlier/equal/later future publish | first succeeds; every second active future gets typed 409 | PG CI |
| WINDOW-IMMEDIATE-WITH-FUTURE | G02 | P2 | immediate successor while one future exists | continuous `[now,F)`; future unchanged | PG CI |
| WINDOW-CANCEL | G02 | P3 | cancel sole future with safe/unsafe refs | predecessor restored atomically or full rollback | PG CI |
| WINDOW-CANCEL-MARKER | G02/G07 | P3 | cancelled immutable history in overlap assessment | excluded only via explicit `cancelled_at`; separately reported | PG CI |
| WINDOW-BOUNDARIES | F07/G02 | P2/P3 | equal timestamps, backdate, gaps, overlaps, expired ACTIVE | deterministic typed result; no invalid window | PG CI |
| STRIPE-CONT | F06/OWN-07 | P5 | active/scheduled/pending/unresolved/provider refs | mapping continuity; no automatic disable/migration | CI/sandbox |
| STRIPE-DIRECT-SUB-REF | F06/G04 | P5 | direct `billing_subscriptions.price_version_id` remains | mapping deactivation rejected | PG CI/sandbox |
| STRIPE-STALE-SCANNER | F06 | P5 | ARCHIVED mapping with refs and unknown provider state | remains enabled; unknown fails closed | CI/sandbox |
| STRIPE-ISO | F08/G05 | P5 | NONE/TEST/LIVE + two account ids + crash/delayed replay | poison mismatch; one account-scoped intent | CI/sandbox |
| STRIPE-BASE-PARITY | F05/OWN-03 | P5 | VOLUME/GRADUATED every boundary and zero quantity | retrieved tiers + preview lines/totals match | CI/sandbox |
| STRIPE-NULL-ZERO | F05 | P5 | null tier amount, zero amount, quantity zero | null fails closed; explicit zero and quantity-zero semantics match | CI/sandbox |
| STRIPE-RICH-PARITY | F05/G05 | P5 | present mapped addons, discounts and tax | every line, subtotal, discount, tax and total match | CI/sandbox |
| STRIPE-UNSUPPORTED | F05/G05 | P5 | override/unmapped addon/discount/tax/multi-currency | fail closed before provider mutation | CI |
| STRIPE-PROVIDER-DRIFT | F05/G07 | P5 | retrieved account/Price differs from local mapping | DRIFTED/UNKNOWN; no dispatch | CI/sandbox |
| WORKER-PROTOCOL | G08/F08 | P2/P5/release | v1 worker present, v2 event, gate/Redis/leader combinations | v1 drained; v2 consumes only after full gate | CI + release gate |
| LEGACY-REVISION | G08/F02 | P2/P6 | old/new frontend × old/new backend capability matrix | no sequential fallback or missing-revision bypass | CI + release gate |
| LEGACY-REMOVED-P7 | G08/F09 | P7 | route registration/OpenAPI probes for legacy PATCH + PUT tiers | both routes absent; composite SaveDraft remains | CI |
| IAM-MFA | S-4/OWN-04 | P7 | MASTER_ADMIN/delegate/no-grant × MFA present/absent on pricebook and catalog routes | exact allow/deny table; no expansion | CI |
| UI-A11Y | F10 | P6 | publish/archive/delete/cancel dialogs | focus trap, Escape, accessible name | Playwright CI |
| UI-VIEWPORTS | F10 | P6 | desktop Chromium, mobile Chromium, iPhone WebKit | no clipping; usable controls | Playwright CI |
| UI-DIRTY | RC-4/F10 | P6 | save/navigation/error/revision-conflict recovery | dirty state retained until commit/discard | Playwright CI |
| I18N-9 | OWN-12/F10 | P6 | de,en,pl,fr,cs,nl,es,tr,it | keys and rendered critical flow | CI |
| P1R-SCHEMA | G07 | P1R | all migrations + anomaly fixtures + canonical SQL | syntax passes and seeded anomalies detected | pre-rollout gate |
| P1R-CLASSIFICATION | G07 | P1R | exposure + missing evidence combinations | exposure retained; unknown listed; no false SAFE | pre-rollout gate |
| PR2543-7 | F07/G02 | P2+ | original seven PostgreSQL cases | 7/7 PASS unchanged | permanent CI |
| TRACEABILITY | F10/G06 | P7 | one evidence record per RC/S/OWN/F/G/OD and detailed case | no missing/wildcard/waived row | permanent CI |
| EXACT-SHA | F10/G06 | every release | evidence vs `git rev-parse HEAD` | identical SHA; all mandatory jobs green | release gate |

Skipped, quarantined, advisory, or manually waived mandatory rows are not PASS. P2–P6 merge
completion does not authorize production deployment.

## P2 implementation evidence index (2026-12-08)

The individually traceable P2 implementation/result matrix is maintained in
[`../evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](../evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md).
That evidence does not mark P3 deletion/counter/cancellation, P4 reference admission,
P5 Stripe parity/consumer, P6 frontend/i18n, P7 removal/traceability, or release rehearsal
rows complete. Exact-head PASS remains pending until remote CI records the final commit SHA.

## P2 Seal-A evidence index (2026-12-08)

[`../evidence/P2_INTEGRITY_SEAL_A_2026-12-08.md`](../evidence/P2_INTEGRITY_SEAL_A_2026-12-08.md) —
R01–R06 hardening (`pricebook-p2-seal-a.postgres.integration.spec.ts`,
`pricebook-p2-outbox-isolation.contract.spec.ts`, migration
`20261208140000_billing_pricebook_p2_seal_a_payload_validation`). R07 documents VO-5B as a
pre-existing `origin/main` RolesGuard ordering mismatch (out of P2 implementation scope).

## P2 Final Seal-B evidence index (2026-12-08)

[`../evidence/P2_INTEGRITY_SEAL_B_2026-12-08.md`](../evidence/P2_INTEGRITY_SEAL_B_2026-12-08.md) —
B01 exact HEAD attestation; B02–B05 explicit cases in
`pricebook-p2-seal-b.postgres.integration.spec.ts`; B06 disposable PostgreSQL gate +
`pricebook-publish-postgres-ci.yml` (94 Jest cases: 70 disposable PostgreSQL + 24 contract);
D01–D03 in migration `20261208170000` +
`pricebook-p2-targeted-closure.postgres.integration.spec.ts`; B07 VO-5B resolution via merged
PR #2567. Not inferred from Seal-A completion.