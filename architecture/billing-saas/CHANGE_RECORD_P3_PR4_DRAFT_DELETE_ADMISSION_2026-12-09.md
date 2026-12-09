# Change record — P3-PR4 draft delete admission (service only)

## BEFORE

Draft deletion required archiving rows; no `DeleteDraftPriceVersion` authority path with full RC-15 admission.

## CHANGE

- `PricebookMutationAuthorityService.deleteDraftVersion`: full commercial reference admission, row `DELETE`, audit `PRICE_VERSION_DRAFT_DELETED`.
- `PricebookService.deleteDraftVersion` wrapper; **no** HTTP `@Delete` route; contract asserts no controller/module/worker wiring.
- Disposable PG suite `pricebook-p3-delete-admission.postgres.integration` (OWN-01).

## Expected effect

Never-published unreferenced drafts can be removed at service layer; RESTRICT FKs and P3 delete guard enforce concurrency safety.

## Non-effects

HTTP DELETE remains P4-PR3; production cutover denied.