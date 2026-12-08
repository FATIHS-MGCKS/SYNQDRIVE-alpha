# F02 — SaveDraftPriceVersion and DuplicatePublishedVersion (OWN-11)

## Mandatory composite save (no alternative)

**Withdrawn:** sequential `PATCH` metadata + `PUT` tiers as one logical save.

**Binding command:** `SaveDraftPriceVersion`

| | |
|--|--|
| HTTP (P2) | `PUT /admin/billing/price-versions/:id/draft` |
| Body | `{ lockVersion, versionLabel, effectiveFrom, tierMode, tiers[] }` |
| Transaction | fresh Serializable tx after deadline-bounded session lock `pg_try_advisory_lock(hashtext(priceBookId))` |
| Persistence | version metadata + full tier replace atomically |
| Audit | single `PRICE_DRAFT_SAVED` with before/after |
| Response | full version + tiers + new `lockVersion` |

Partial persistence is **forbidden**.

## lockVersion (exact mechanism — F09)

| Rule | Detail |
|------|--------|
| Column | `billing_price_versions.lock_version INT NOT NULL DEFAULT 0` (P2 migration) |
| Client sends | current `lockVersion` on every SaveDraft |
| Success | `lock_version = lock_version + 1` |
| Mismatch | 409 `STALE_DRAFT_REVISION` + server snapshot `{ version, tiers, lockVersion }` |
| **No** `updatedAt`-only concurrency | withdrawn as binding option |

Legacy `PATCH` / `PUT tiers` endpoints (P2 through P6): MUST delegate internally to the same
service method with identical lock+revision rules until removed in P7.

Missing `lockVersion` is never treated as “last write wins”: P2 returns HTTP 428
`DRAFT_REVISION_REQUIRED`. The legacy compatibility adapter may accept only an explicit
revision supplied by the caller; it cannot fetch the current revision and silently turn a
stale request into a successful write.

## DuplicatePublishedVersion (atomic)

| | |
|--|--|
| Command | `DuplicatePublishedAsDraft` |
| Preconditions | source `published_at IS NOT NULL`; source not deleted |
| Transaction | one tx: allocate version number (P3 counter or P2 locked max+1); clone metadata+tier rows to new DRAFT |
| Audit | `PRICE_VERSION_DUPLICATED_FROM` |
| Output | new draft id + `lockVersion=0` |

Any tier clone, version insert, counter allocation or audit failure rolls back the complete
duplicate transaction. Mandatory fault-injection tests fail each step and prove no row,
tier, counter consumption ambiguity or audit residue survives (the monotonic counter may
advance only if allocation commits).

**Phase:** **P2 backend** MUST ship SaveDraft + Duplicate before **P6** frontend removes multi-call flows.

## Frontend (P6)

Single Save button → one `SaveDraftPriceVersion` call only.