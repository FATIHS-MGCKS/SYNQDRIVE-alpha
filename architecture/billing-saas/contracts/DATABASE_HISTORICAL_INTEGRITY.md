# Database historical integrity (closes RC-13, OWN-05; F04)

See also [COMMERCIAL_REFERENCE_INTEGRITY.md](COMMERCIAL_REFERENCE_INTEGRITY.md).

## Ever-published immutability

Trigger guard condition: `OLD.published_at IS NOT NULL` (any current `status`).

### Version row

| Field | After first publish |
|-------|-------------------|
| `effective_from` | **immutable** (F04) |
| `published_at` | immutable |
| `tier_mode`, tiers, commercial label | immutable |
| `status`, `effective_to` | allowlisted transitions only (supersede, scheduled close, cancel scheduled) |
| `DELETE` | forbidden |

Published status transitions are closed, not illustrative:

- first publish: `DRAFT → ACTIVE` and sets `published_at` once;
- elapsed/superseded window: `ACTIVE → ARCHIVED` only when the authoritative window has
  ended or in the same successor transaction;
- scheduled cancellation: future `ACTIVE → ARCHIVED` only with immutable `cancelled_at`
  and predecessor restoration in the same transaction;
- `ARCHIVED → *`, published `* → DRAFT`, clearing/changing `published_at`, and any other
  transition are rejected.

### Tiers

No INSERT/UPDATE/DELETE when parent `published_at` set.

### ARCHIVED formerly published

Same protection as ACTIVE published (closes RC-13).

## Parent pricebook

See COMMERCIAL_REFERENCE_INTEGRITY § parent book fields.

## Trigger migration

`billing_guard_published_price_version_v3` + tier guard v3 (P2). Preflight fail-closed — no destructive auto-fix.

## Invoice integrity

`priceSnapshotJson` remains legal artifact; DB cannot rewrite published commercial state.