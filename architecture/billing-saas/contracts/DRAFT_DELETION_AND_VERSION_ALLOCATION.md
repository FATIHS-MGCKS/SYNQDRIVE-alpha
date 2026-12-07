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

## Archive vs delete

| | Archive draft | Delete draft |
|--|---------------|--------------|
| Row retained | yes (`ARCHIVED`) | no |
| UI list clutter | remains | removed |
| Use when | operator wants audit trail visible in version list | unused mistake cleanup |

Both require identical reference admission.

## Monotonic version allocation (OWN-02)

### Mechanism (P3 migration)

Table `billing_price_book_version_counters` :

- `price_book_id` PK
- `next_version_number` (starts at 1)
- Allocation: `UPDATE ... SET next_version_number = next_version_number + 1 RETURNING next_version_number - 1 AS allocated`

**Never** compute `MAX(version_number)+1` without counter.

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