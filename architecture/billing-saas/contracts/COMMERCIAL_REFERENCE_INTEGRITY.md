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

## Reference paths (current schema — exhaustive P1R/P3 admission)

| Table | Column | onDelete | Blocks draft delete? | Blocks silent commercial harm? |
|-------|--------|----------|----------------------|--------------------------------|
| `billing_price_tiers` | `price_version_id` | CASCADE | owned draft tiers only | tier refs below MUST prevent cascade |
| `billing_stripe_catalog_mappings` | `price_version_id` | CASCADE | **yes** | P3 changes to RESTRICT |
| `billing_stripe_price_mappings` | `price_book_id` | (book) | indirect | book guards |
| `billing_subscriptions` | `price_version_id` | SET NULL | **yes** | **forbid** delete; forbid SET NULL via app |
| `billing_subscription_items` | `price_version_id`, `price_tier_id` | SET NULL | **yes** | same |
| `billing_usage_snapshots` | `price_version_id`, `price_tier_id` | SET NULL | **yes** | same |
| `billing_organization_price_overrides` | `price_version_id` | SET NULL | **yes** | same |
| `billing_domain_event_outbox` + deliveries | `aggregate_id`, payload JSON | — | yes while parent/delivery is replayable or unresolved | normalized guard reference required |
| `billing_commands` | current subscription commands: `request_payload.priceVersionId`; `aggregate_id` is subscription id. Any new price-version aggregate command requires an explicit command-type allowlist + normalized ref | — | yes when PENDING/PROCESSING/FAILED-retryable | normalized guard reference required |
| Invoice lines | `priceSnapshotJson` only | — | no FK | historical |

**Scheduled assignment:** `BillingSubscriptionItem` future rows with `price_version_id` + `validFrom > now` count as references.

## DB-enforced deletion protection (G04)

Application counts are diagnostics, not the integrity boundary. P3 migration MUST:

1. Change every commercial version FK from `ON DELETE SET NULL`/`CASCADE` to `ON DELETE RESTRICT`:
   `billing_subscriptions.price_version_id`,
   `billing_subscription_items.price_version_id`,
   `billing_usage_snapshots.price_version_id`,
   `billing_organization_price_overrides.price_version_id`,
   `billing_stripe_catalog_mappings.price_version_id`.
2. Change tier references to `ON DELETE RESTRICT`:
   `billing_subscription_items.price_tier_id` and
   `billing_usage_snapshots.price_tier_id`.
3. Keep only `billing_price_tiers.price_version_id ON DELETE CASCADE`, because tiers are owned by a never-published draft. A referenced tier blocks that cascade through the RESTRICT FKs.
4. Add a `BEFORE DELETE` version guard that permits only `DRAFT AND published_at IS NULL`, checks all direct references, and checks normalized unresolved durable references.
5. Add a `BEFORE DELETE` tier guard allowing only tiers of an unreferenced never-published draft and rejecting standalone deletion that would orphan commercial evidence.

Because JSON is not a foreign key, P3 MUST add normalized durable reference rows (or
equivalent DB-enforced columns) for each unresolved `billing_commands` and
`billing_domain_event_outbox` intent containing a price-version target. Those references
use `ON DELETE RESTRICT`; inserting the command/event and normalized reference is one
transaction. The guard remains while a command is PENDING, PROCESSING or retryable FAILED;
while a parent outbox event is PENDING, PROCESSING, FAILED or DEAD_LETTER; or while any
consumer delivery is PENDING, PROCESSING or DEAD_LETTER. Only the authoritative terminal
resolution transaction may release it after proving no replay path remains. JSON scanning
alone is not sufficient for safe deletion.

## Concurrent reference creation versus delete

- FK-backed writers insert/update the reference in the same transaction. PostgreSQL FK key locks serialize against parent DELETE; one side commits and the other deterministically fails/revalidates.
- Command/outbox writers create the normalized RESTRICT reference in their transaction before publishing the durable intent.
- Application reference writers follow subscription row `FOR UPDATE` → version
  `FOR KEY SHARE` and do not acquire the advisory book lock.
- Delete follows pricebook lock → version `FOR UPDATE` → reference admission → DELETE.
- Both orderings are mandatory tests: reference first blocks delete; delete first causes subsequent reference creation to fail `PRICE_VERSION_NOT_FOUND/NOT_ASSIGNABLE`. No writer may rely only on a preflight count.

## Migration preflight (fail-closed)

Before trigger v3 deploy:

1. Versions with `published_at` ∧ `status=DRAFT` → **block migrate**
2. Overlapping billable windows per book → report
3. ARCHIVED with tiers mutated vs audit → report
4. No auto-remediation

## Production enablement barrier

The DELETE route/worker remains hard-disabled until all RESTRICT FKs, durable-reference normalization, delete/tier guards, RC-14 writer admission, and direct-SQL negative tests are deployed and proven on every mutation replica. No partial production deletion capability.

## DeleteDraft semantics (F09)

`DeleteDraftPriceVersion` **removes** row; does **not** transition to ARCHIVED.