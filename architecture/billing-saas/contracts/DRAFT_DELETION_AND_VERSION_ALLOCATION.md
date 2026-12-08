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
| Tier references | zero subscription-item / usage-snapshot rows through any owned `price_tier_id` |
| Durable commands/events | zero normalized retryable command, parent-outbox or consumer-delivery references, including failed/dead-letter replay states |
| Audit | deletion allowed; audit row is insert-only evidence |

**`usageCount` API is insufficient** (RC-15). Implementation MUST use the full reference query (RC-15 closed).

### Race prevention

Within the same transaction as reference checks:

- Lock version `FOR UPDATE`
- Re-run reference counts
- `DELETE FROM billing_price_versions WHERE id = ?` (tiers CASCADE per schema)

DB `ON DELETE RESTRICT` FKs and durable-reference guard rows are the authority. Concurrent assignment/command writers acquire FK key protection; either the reference wins and deletion fails, or deletion wins and reference creation fails. See [COMMERCIAL_REFERENCE_INTEGRITY.md](COMMERCIAL_REFERENCE_INTEGRITY.md).

### SET NULL / CASCADE policy (OWN-01)

- **Forbidden:** production enablement while commercial FKs still use `SET NULL`/unsafe `CASCADE`.
- **Allowed:** cascade delete **child tiers** owned exclusively by the draft only when tier-level RESTRICT references are absent.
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
- every post-migration `CreatePriceBook` inserts its counter row with
  `next_version_number=1` in the same transaction
- Allocation: `UPDATE ... SET next_version_number = next_version_number + 1 RETURNING next_version_number - 1 AS allocated`

**Never** allocate with `MAX(version_number)+1` after counter migration. **Production delete forbidden** until P3 counter + admission deployed (F09).
Missing counter state fails closed with `PRICE_VERSION_COUNTER_NOT_INITIALIZED`; allocation
never creates a guessed row on demand.

Deleted drafts **do not** decrement counter. Reuse of display numbers is forbidden.

### UI

Display `versionLabel` for humans; `versionNumber` is opaque monotonic integer.

## DRAFT_DELETION_REFERENCE_CONTRACT (summary)

```
DELETE draft ADMITS iff
  DRAFT ∧ ¬published_at ∧
  ¬∃ subscription(ref) ∧ ¬∃ sub_item(ref) ∧ ¬∃ usage_snapshot(ref) ∧
  ¬∃ org_override(ref) ∧ ¬∃ stripe_mapping(ref) ∧
  ¬∃ tier_ref(ref) ∧ ¬∃ unresolved_durable_ref(ref)
IN tx: book_lock → version FOR UPDATE → DB guards/FKs → DELETE → audit snapshot
```

Route activation requires the complete G04 DB protection migration and RC-14 writer admission. API-only reference tests are insufficient; direct SQL DELETE and concurrent INSERT/DELETE negative tests are mandatory.