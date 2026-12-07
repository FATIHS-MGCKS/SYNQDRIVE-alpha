# F04 — Commercial reference and parent pricebook integrity

## Ever-published version rows

| Mutation | Rule |
|----------|------|
| `effectiveFrom` after publish | **immutable** |
| `publishedAt` | set once; never cleared or altered |
| Commercial tiers / `tierMode` / `versionLabel` (commercial) | immutable |
| `status` / `effectiveTo` | only transitions in DATABASE_HISTORICAL_INTEGRITY allowlist |
| Hard `DELETE` | forbidden |

## Parent `billing_price_books` (published impact)

Once **any** version of a book has `published_at` set, these book fields are **immutable**:

- `currency`
- `interval`
- `billing_model`
- `product_key` / `billing_product_id` (commercial identity)
- `billing_product_id` link that would change catalog product

`name`, `internal_label`, `is_default` (non-pricing) may remain editable with audit — P2 trigger scope lists exact columns.

## Reference paths (schema.prisma — exhaustive P1R/P3 admission)

| Table | Column | onDelete | Blocks draft delete? | Blocks silent commercial harm? |
|-------|--------|----------|----------------------|--------------------------------|
| `billing_price_tiers` | `price_version_id` | CASCADE | tiers only (owned) | N/A |
| `billing_stripe_catalog_mappings` | `price_version_id` | CASCADE | **yes** | disable CASCADE delete path — reject delete if row exists |
| `billing_stripe_price_mappings` | `price_book_id` | (book) | indirect | book guards |
| `billing_subscriptions` | `price_version_id` | SET NULL | **yes** | **forbid** delete; forbid SET NULL via app |
| `billing_subscription_items` | `price_version_id`, `price_tier_id` | SET NULL | **yes** | same |
| `billing_usage_snapshots` | `price_version_id`, `price_tier_id` | SET NULL | **yes** | same |
| `billing_organization_price_overrides` | `price_version_id` | SET NULL | **yes** | same |
| `billing_domain_event_outbox` | payload JSON | — | scan required | events referencing `priceVersionId` in aggregate/payload block delete if policy requires historical replay (P3: reject if undelivered consumer depends on version) |
| Invoice lines | `priceSnapshotJson` only | — | no FK | historical |

**Scheduled assignment:** `BillingSubscriptionItem` future rows with `price_version_id` + `validFrom > now` count as references.

## Concurrent reference creation during delete

Delete tx order: book advisory lock → version FOR UPDATE → reference counts → delete.

Any concurrent subscription assign must lock subscription then version validation → sees FOR UPDATE block or post-commit 409.

## Migration preflight (fail-closed)

Before trigger v3 deploy:

1. Versions with `published_at` ∧ `status=DRAFT` → **block migrate**
2. Overlapping billable windows per book → report
3. ARCHIVED with tiers mutated vs audit → report
4. No auto-remediation

## DeleteDraft semantics (F09)

`DeleteDraftPriceVersion` **removes** row; does **not** transition to ARCHIVED.