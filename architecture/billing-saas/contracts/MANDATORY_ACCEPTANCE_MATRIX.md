# F10 — Mandatory acceptance matrix (traceable certification)

**Gate:** all rows **PASS** at P7 unless marked P1R-only. **CI:** permanent workflows on `main` + PR; evidence records **exact tested commit SHA**.

Columns: **ID** | **Phase** | **Authority** | **Expected** | **Mandatory gate**

## F01 — Lock namespace

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F01-T1 | P2 | LOCK_NAMESPACE | Publish uses `pg_advisory_xact_lock(hashtext(priceBookId))` only | PG integration |
| F01-T2 | P2 | LOCK_NAMESPACE | Global lock order: book advisory → version FOR UPDATE | PG concurrency |
| F01-T3 | P2 | LOCK_NAMESPACE | Serializable publish restarts bounded retry 3x → 503 | PG integration |
| F01-T4 | P2 | LOCK_NAMESPACE | Mixed replica: old binary cannot partial publish without lock | deploy test note |

## F02 — Atomic draft

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F02-T1 | P2 | SAVE_DRAFT | SaveDraft commits metadata+tiers+audit+lockVersion++ one tx | PG integration |
| F02-T2 | P2 | SAVE_DRAFT | Stale lockVersion → 409 + snapshot | API test |
| F02-T3 | P2 | SAVE_DRAFT | DuplicatePublished atomic single tx | PG integration |
| F02-T4 | P6 | FE+SAVE_DRAFT | No sequential PATCH+PUT on Save click | Playwright |
| F02-T5 | P2 | SAVE_DRAFT | Legacy PATCH/PUT use same lock+revision | API test |

## F03 — Outbox

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F03-T1 | P4 | SUBSCRIPTION | Assign enqueues outbox in same tx; rollback removes both | PG integration |
| F03-T2 | P4 | SUBSCRIPTION | Scheduled job at boundary revalidates assignable | PG integration |
| F03-T3 | P4 | SUBSCRIPTION | Ineligible at boundary → 409 STALE, no Stripe dispatch | API test |
| F03-T2b | P2 | STRIPE_SYNC | Publish catalog outbox row in publish tx | PG integration |

## F04 — DB integrity

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F04-T1 | P2 | DB_INTEGRITY | Mutate tier after publish → trigger exception | PR2543 + PG |
| F04-T2 | P2 | COMMERCIAL_REF | Clear publishedAt → trigger exception | PG |
| F04-T3 | P2 | COMMERCIAL_REF | Change effectiveFrom after publish → trigger exception | PG |
| F04-T4 | P3 | COMMERCIAL_REF | Delete version with subscription ref → 409 | PG integration |
| F04-T5 | P2 | COMMERCIAL_REF | Parent book currency change after publish blocked | PG |

## F05 — Stripe parity

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F05-T1 | P5 | STRIPE_PARITY | Tiered Price retrieve matches local hash | Stripe TEST |
| F05-T2 | P5 | STRIPE_PARITY | Invoice preview at each tier boundary qty | Stripe TEST |
| F05-T3 | P5 | STRIPE_PARITY | qty=0 non-billable documented behavior | Stripe TEST |
| F05-T4 | P5 | STRIPE_PARITY | Org override alone → PARITY_NOT_SUPPORTED / no fake coupon | API test |
| F05-T5 | P5 | STRIPE_PARITY | Null tier price → STRIPE_PARITY_INCOMPLETE | API test |

## F06 — Historical mappings

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F06-T1 | P5 | STRIPE_HISTORICAL | ARCHIVED version mapping stays enabled with active sub item | integration |
| F06-T2 | P5 | STRIPE_HISTORICAL | Deactivate without Stripe verify when required → fail closed | API test |
| F06-T3 | P5 | STRIPE_HISTORICAL | scan-stale does not disable referenced mapping | unit |

## F07 — Effective windows

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F07-T1 | P2 | EFFECTIVE_WINDOW | PR2543 supersede 7/7 unchanged PASS | `pricebook-publish-postgres-ci.yml` |
| F07-T2 | P2 | EFFECTIVE_WINDOW | Second future publish → 409 (OD-SCHED-01 binding) | PG test |
| F07-T3 | P3 | EFFECTIVE_WINDOW | CancelScheduled does not rewrite unrelated future | PG test |
| F07-T4 | P2 | EFFECTIVE_WINDOW | Equal transition timestamp collision → 409 | PG test |

## F08 — Mode / readiness

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F08-T1 | P5 | STRIPE_HISTORICAL | Outbox payload targetStripeMode mismatch → POISON | worker test |
| F08-T2 | P5 | STRIPE_HISTORICAL | TEST event not processed as LIVE | worker test |
| F08-T3 | P6 | FE | LIVE actions hidden runtime TEST | Playwright |
| F08-T4 | P5 | STRIPE_HISTORICAL | Orchestrator fail closed when CATALOG_SYNC_READY false | integration |

## F09 — Consistency

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| F09-T1 | P3 | DRAFT_DELETION | Delete removes row not ARCHIVED | API test |
| F09-T2 | P3 | DRAFT_DELETION | Counter init from MAX+1 | migration test |
| F09-T3 | P2 | CONTRACT_PHASE | P6 blocked without SaveDraft route | release checklist |

## P0 RC / S / OWN (representative trace)

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| RC-1 | P6 | FE | Save preserves selectedVersionId | Playwright A |
| RC-2 | P6 | FE | Tier mode dirty confirm | Playwright B |
| RC-3 | P6 | FE | API errors surfaced | Playwright C |
| RC-4 | P6 | FE+i18n | Validation i18n keys | Playwright I + i18n:check |
| RC-6 | P6 | FE | Publish sends draft effectiveFrom | Playwright G |
| RC-7 | P3 | DELETE | Delete when eligible | Playwright D + API |
| RC-8 | P2 | LOCKING | Interleaved publish never invalid ACTIVE | PG |
| RC-13 | P2 | DB | ARCHIVED published tier immutable | PG |
| RC-14 | P4 | SUBSCRIPTION | selectPriceVersion DRAFT → 409 | API |
| RC-15 | P3 | DELETE | Full ref matrix not usageCount only | API |
| S-1 | P5 | STRIPE_PARITY | No flat entry tier | Stripe TEST |
| S-6 | P4 | SUBSCRIPTION | Schedule does not Stripe-sync early | integration |
| S-4 | P7 | IAM | Delegate denied pricebook write | security matrix |
| OWN-01…12 | P2–P7 | P1_TARGET | Per owner table in contract | review checklist |

## Cross-cutting mandatory

| ID | Phase | Authority | Expected | Gate |
|----|-------|-----------|----------|------|
| X-T1 | P7 | MATRIX | All F01–F10-T* PASS | owner sign-off |
| X-T2 | P6 | Playwright | desktop-1280, mobile-375, webkit-iphone-13 | CI workflow |
| X-T3 | P6 | i18n | 9 locales `npm run i18n:check` | CI |
| X-T4 | P7 | CI | Record commit SHA in evidence | `MANDATORY_ACCEPTANCE_EVIDENCE_*.md` |
| X-T5 | P1R | PROD_RISK | P1R executed before P2 rollout | evidence file |
| X-T6 | P6 | a11y | Publish/delete dialogs focus trap | Playwright |

## Playwright project mapping (P0 audit inheritance)

| Letter | Maps to |
|--------|---------|
| A–I | RC-1…RC-7, S-2, i18n spot |
| PR2543 7 cases | F07-T1 |