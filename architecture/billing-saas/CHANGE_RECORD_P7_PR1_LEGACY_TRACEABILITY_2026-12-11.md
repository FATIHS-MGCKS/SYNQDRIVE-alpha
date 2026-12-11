# Change record — P7-PR1 legacy removal + traceability certification gates

| Field | Value |
|-------|-------|
| PR phase | P7-PR1 |
| Branch | `cursor/billing-p7-legacy-removal-42a5` |

## Changes

- Remove legacy `PATCH admin/billing/price-versions/:versionId` and `PUT .../tiers` HTTP adapters.
- Retain composite `PUT .../draft` SaveDraft writer (OWN-11).
- Add P7 certification gate manifest + traceability registry validator (F10/G06/TRACEABILITY).
- Add release readiness checklist artifact (`CHECKLIST_PENDING` rows).
- Reconcile `PROGRESS_LEDGER` P6-PR4 → **MERGED** (#2612).

## Non-effects

- Does not declare `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` (P7-PR2).
- No deploy / production access.