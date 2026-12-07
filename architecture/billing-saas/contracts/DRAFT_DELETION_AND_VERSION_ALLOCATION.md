# Safe draft deletion and monotonic version allocation (OWN-01, OWN-02)

## `DeleteDraftPriceVersion`

### Admission (all MUST pass inside locked transaction)

| Check | Rule |
|-------|------|
| Status | `DRAFT` |
| Ever published | `published_at IS NULL` |
| Subscriptions | zero rows `billing_subscriptions.price_version_id` |
| Subscription items | zero rows `billing_subscription_items.price_version_id` |
| Usage snapshots | zero rows `billing_usage_snapshots.price_version_id` |
| Org price overrides | zero rows `billing_organization_price_overrides.price_version_id` |
| Stripe catalog mappings | zero rows `billing_stripe_catalog_mappings.price_version_id` |
| Audit | deletion allowed; audit row is insert-only evidence |

**`usageCount` API is insufficient** (RC-15). Implementation MUST use the full reference query (RC-15 closed).

### Race prevention

Within the same transaction as reference checks:

- Lock version `FOR UPDATE`
- Re-run reference counts
- `DELETE FROM billing_price_versions WHERE id = ?` (tiers CASCADE per schema)

Concurrent assignment commands that target this version MUST lock subscription/book first and observe version still `DRAFT` or fail.

### SET NULL / CASCADE policy (OWN-01)

- **Forbidden:** deleting a version that would `SET NULL` commercial references (subscriptions, items, snapshots, overrides).
- **Allowed:** cascade delete **child tiers** owned exclusively by the draft.
- **Forbidden:** cascade delete `billing_stripe_catalog_mappings` as side effect of version delete when mapping exists — reject delete instead (mappings only removed after explicit disconnect or never for published).

## Archive vs delete (F09)

| | `ArchiveDraftVersion` | `DeleteDraftPriceVersion` |
|--|------------------------|---------------------------|
| Persisted effect | `status → ARCHIVED` (row retained) | **row DELETE** (not ARCHIVED) |
| Use when | operator wants version visible in list | unused mistake cleanup |

Both require identical reference admission. **Delete is not an archive transition.**

## Monotonic version allocation (OWN-02)

### Mechanism (P3 migration)

Table `billing_price_book_version_counters` :

- `price_book_id` PK
- `next_version_number` initialized at P3 migration to `COALESCE(MAX(version_number),0)+1` per book from existing rows
- Allocation: `UPDATE ... SET next_version_number = next_version_number + 1 RETURNING next_version_number - 1 AS allocated`

**Never** allocate with `MAX(version_number)+1` after counter migration. **Production delete forbidden** until P3 counter + admission deployed (F09).

Deleted drafts **do not** decrement counter. Reuse of display numbers is forbidden.

### UI

Display `versionLabel` for humans; `versionNumber` is opaque monotonic integer.

## DRAFT_DELETION_REFERENCE_CONTRACT (summary)

```
DELETE draft ADMITS iff
  DRAFT ∧ ¬published_at ∧
  ¬∃ subscription(ref) ∧ ¬∃ sub_item(ref) ∧ ¬∃ usage_snapshot(ref) ∧
  ¬∃ org_override(ref) ∧ ¬∃ stripe_mapping(ref)
IN tx: book_lock → version FOR UPDATE → recheck → DELETE → audit snapshot
```