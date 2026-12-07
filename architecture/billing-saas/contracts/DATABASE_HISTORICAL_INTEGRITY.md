# Database historical integrity (closes RC-13, OWN-05)

## Principle

If `published_at IS NOT NULL`, the version and its tiers represent **immutable commercial history**, regardless of current `status` (`ACTIVE` or `ARCHIVED`).

## Protected fields

### `billing_price_versions`

| Field class | After first publish |
|-------------|---------------------|
| Identity | `id`, `price_book_id`, `version_number` immutable |
| Commercial | `tier_mode`, `version_label` (commercial meaning), tier rows immutable |
| Lifecycle metadata | `status`, `effective_to`, `effective_from` **only** via allowed transitions below |
| Audit | `published_at` never cleared or backdated |

**Forbidden:** `DELETE` row; `UPDATE status` to `DRAFT`; clear `published_at`.

### `billing_price_tiers`

**Forbidden:** INSERT, UPDATE, DELETE when parent `published_at IS NOT NULL`.

## Allowed lifecycle metadata transitions (post-publish)

| Transition | Condition |
|------------|-----------|
| ACTIVE → ARCHIVED | Supersede on publish of successor (PR #2543) |
| ACTIVE effectiveTo set | Scheduled or immediate supersede |
| ACTIVE remains ACTIVE | Scheduled future successor: prior keeps `effectiveTo` at transition instant without forcing ARCHIVED until immediate supersede rules apply |

Implement via replacement trigger function `billing_guard_published_price_version_v3` (P2 migration) supersedes `20260715` + `20261127` guards.

## Preflight (migration rollout)

Before applying trigger upgrade:

```sql
-- anomalies: published_at set but status DRAFT
-- anomalies: tier count mismatch audit
-- anomalies: ARCHIVED with open-ended commercial edits in audit log
```

**P1:** document queries only; run on disposable clone in P2 implementation.

## Rollback limitations

Trigger downgrade **cannot** restore mutability without owner risk acceptance. Rollback plan = forward-fix migration only.

## Invoice integrity

`InvoiceLine.priceSnapshotJson` remains legal snapshot; DB trigger ensures DB state cannot diverge from published history post-facto.