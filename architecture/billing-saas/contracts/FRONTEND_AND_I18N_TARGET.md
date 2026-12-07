# Frontend target contract (closes RC-1–RC-7, RC-4; OWN-11, OWN-12)

## Unified draft editor (OWN-11)

Single surface per selected DRAFT version:

| Control | Behavior |
|---------|----------|
| Version name | bound `versionLabel` |
| Effective date | datetime with explicit **Clear** → sends null |
| Tier mode | part of dirty model; **not** independent PATCH until Save |
| Tier rows | min, max (∞), unit price; add/remove |
| Save | **mandatory** single `SaveDraftPriceVersion` (`PUT .../price-versions/:id/draft`) — see [SAVE_DRAFT_AND_DUPLICATION.md](SAVE_DRAFT_AND_DUPLICATION.md); P2 backend before P6 UI (F02); no sequential PATCH+PUT as one logical save |
| Dirty guard | `beforeunload` + in-app confirm on version/book/tab change |
| Selection | `selectedVersionId` URL param or state survives `loadDetail` refresh |

### Forbidden (RC-1, RC-2)

- `loadDetail` resetting selection to newest DRAFT
- Immediate `tierMode` PATCH without save bar

## Publish flow (RC-6)

- Modal `role="dialog"`, focus trap, Escape closes
- Display **actual** `transitionAt` to be sent
- Default `transitionAt` = stored draft `effectiveFrom` ?? immediate (show timezone-aware)
- Submit body includes `effectiveFrom` when scheduled

## Delete draft (OWN-01)

- Button visible only when usage API reports **full** deletable (new field `deletion.eligible`)
- Confirm dialog with version label + irreversible warning
- On success remove from list or reload without jumping selection to unrelated draft

## Archive

- Confirm dialog; distinguish from delete in copy (9 locales)

## Tiers mobile (RC layout)

- Horizontal scroll container with sticky first column **or** card layout below `md` breakpoint
- Touch targets ≥ 44px; `inputMode=decimal` retained

## Stripe sub-tab (S-2, S-3, OWN-06)

- Runtime mode banner primary
- Sync status chips per published version
- Retry sync for FAILED (runtime mode only)
- Manual ID mapping collapsible “Advanced”
- Separate navigation label from `BillingStripeTab` (ops/webhooks) — “Catalog sync” vs “Stripe operations”

## i18n (OWN-12)

- All strings via `frontend/src/i18n` keys under `master.billing.pricing.*`
- Nine locales mandatory before P6 exit
- `master-pricing.utils.ts` validation messages move to i18n keys with interpolation

## FEUX

- L0–L4 surfaces per `architecture/frontend-ui-ux/products/master-admin/AGENT_CONTRACT.md`
- Playwright: extend mandatory matrix (new gate in P6) covering A–G scenarios from P0 on mocked + PG-backed environments