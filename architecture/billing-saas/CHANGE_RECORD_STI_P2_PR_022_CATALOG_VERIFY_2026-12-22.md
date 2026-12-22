# STI-P2-PR-022 — Catalog projection (non-prod) + account verification

**Date:** 2026-12-22  
**Phase:** PH-6-CAT  
**Predicates:** CBE-GATE-SF1 certified; OPD-04 production consumer activation **out of scope**

## Findings

| Finding | Scope |
|---------|--------|
| STI-F005 | Non-prod catalog sync path: publish manifest contract + dry-run planning; consumer flag unchanged (default off) |
| STI-F023 | Operator account verify API completing attestation flow for `STRIPE_ACCOUNT_ID` |

## Changes

| Area | Change |
|------|--------|
| `domain/stripe-catalog-publish-manifest.ts` | `cbe.catalog-publish-manifest.v1` build/validate; delivery idempotency key; runtime poison mode/account guards |
| `stripe-catalog-sync.service.ts` | `dryRunSyncPriceVersion`, `validateOutboxPublishManifest` (no Stripe writes on dry-run) |
| `billing-stripe-catalog-v2-outbox.processor.service.ts` | Manifest + runtime alignment before dispatch |
| `stripe-catalog-mapping.service.ts` | `verifyConfiguredStripeAccount` (read-only `accounts.retrieve`) |
| `stripe-catalog-mapping.controller.ts` | `POST …/stripe-sync/dry-run`, `POST …/stripe-catalog/account-verify` |

## Acceptance

- **ACC-F005-MOCK-DRYRUN** — `sti-acc-f005-f023-catalog.acceptance.spec.ts`
- **ACC-F005-CONTRACT** — `domain/stripe-catalog-publish-manifest.spec.ts` + worker gate test
- **ACC-F023-ACCOUNT-VERIFY** — mocked verify flow in acceptance spec

## Rollback

Disable consumer flag (unchanged default); revert admin dry-run/verify routes. No production catalog consumer arming in this PR.