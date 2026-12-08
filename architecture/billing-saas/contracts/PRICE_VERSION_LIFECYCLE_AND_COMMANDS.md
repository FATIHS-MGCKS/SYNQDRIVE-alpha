# Price version lifecycle and command admission

## Actors

| Actor | Identifier |
|-------|------------|
| Master platform admin | `MASTER_ADMIN` role |
| Master billing delegate | `master-billing` platform grant (Stripe + subscription ops only) |

## Commands (canonical names)

| Command | HTTP (target) | Primary actor |
|---------|---------------|---------------|
| `ListPriceBooks` | `GET .../pricebooks` | MASTER_ADMIN |
| `GetPriceBook` | `GET .../pricebooks/:id` | MASTER_ADMIN |
| `CreatePriceBook` | `POST .../pricebooks` | MASTER_ADMIN |
| `CreateDraftVersion` | `POST .../pricebooks/:id/versions` | MASTER_ADMIN |
| `SaveDraftPriceVersion` | `PUT .../price-versions/:id/draft` (**binding**) | MASTER_ADMIN |
| `DuplicatePublishedVersion` | `POST .../price-versions/:id/duplicate` (atomic P2) | MASTER_ADMIN |
| `PatchDraftVersion` | `PATCH .../price-versions/:id` (legacy adapter → SaveDraft internals P2–P6; removed P7) | MASTER_ADMIN |
| `ReplaceDraftTiers` | `PUT .../price-versions/:id/tiers` (legacy adapter → SaveDraft internals P2–P6; removed P7) | MASTER_ADMIN |
| `PublishPriceVersion` | `POST .../price-versions/:id/publish` | MASTER_ADMIN |
| `ArchiveDraftVersion` | `POST .../price-versions/:id/archive` | MASTER_ADMIN |
| `DeleteDraftPriceVersion` | `DELETE .../price-versions/:id` (**new**) | MASTER_ADMIN |
| `SimulatePriceVersion` | `POST .../price-versions/:id/simulate` | MASTER_ADMIN |
| `GetVersionUsage` | `GET .../price-versions/:id/usage` | MASTER_ADMIN |
| `ConnectStripeCatalogMapping` | POST stripe-mappings/connect | MASTER_ADMIN or delegate |
| `SyncStripeCatalog` | POST stripe-sync | MASTER_ADMIN or delegate |
| `AssignSubscriptionPriceVersion` | PATCH subscription price-version | MASTER_ADMIN or delegate |
| `ScheduleSubscriptionPriceVersionChange` | POST schedule-price-version-change | MASTER_ADMIN or delegate |

## COMMAND_ADMISSION_MATRIX

Columns: **Allowed** | **Forbidden** | **Preconditions** | **Post state** | **Audit** | **Subscription eligible** | **Stripe eligible**

### `CreateDraftVersion`

| | |
|--|--|
| Allowed from | any price book with `ACTIVE` catalog product |
| Forbidden | — |
| Preconditions | price book exists; allocate `version_number` under lock (OWN-02) |
| Post | new `DRAFT`, empty or default tiers per API |
| Audit | `PRICE_VERSION_DRAFT_CREATED` |
| Subscription | no |
| Stripe | no |

### `PatchDraftVersion` (metadata: label, effectiveFrom, tierMode)

| | |
|--|--|
| Allowed | `status = DRAFT` AND `published_at IS NULL` |
| Forbidden | ACTIVE, ARCHIVED, any `published_at` set |
| Preconditions | explicit optimistic revision `lockVersion` match; missing → 428, stale → 409 |
| Validation | `versionLabel` non-empty trimmed max 120; `effectiveFrom` nullable ISO-8601; `tierMode` enum |
| Audit | `PRICE_VERSION_PATCHED` |
| Subscription | no |
| Stripe | no |

### `ReplaceDraftTiers`

| | |
|--|--|
| Allowed | same as PatchDraft |
| Forbidden | overlap, empty tier set, `minVehicles < 1`, invalid max |
| Preconditions | full tier set validated **inside** transaction after re-read |
| Audit | `PRICE_TIERS_UPDATED` |
| Subscription | no |
| Stripe | no |

### `PublishPriceVersion`

| | |
|--|--|
| Allowed | `DRAFT`, tiers present, validation passes **inside** tx |
| Forbidden | missing tiers; overlap; unpriced tiers unless `allowUnpriced=true` (explicit) |
| Preconditions | lock price book; re-read version + tiers; compute `transitionAt` per effective-date contract |
| Post | `ACTIVE`, `published_at` set; prior ACTIVE supersede per PR #2543; outbox `PRICE_VERSION_PUBLISHED` same tx |
| Audit | `PRICE_VERSION_PUBLISHED` in-tx |
| Subscription | version becomes **eligible** when `transitionAt <= now` (not auto-assigned OWN-10) |
| Stripe | catalog sync **queued** (not blocking publish response); readiness separate |

### `ArchiveDraftVersion`

| | |
|--|--|
| Allowed | `DRAFT`, `published_at IS NULL`, zero commercial references (full matrix, not usageCount alone) |
| Forbidden | ACTIVE; ARCHIVED idempotent return; any reference |
| Post | `ARCHIVED`, `effectiveTo = now()` |
| Audit | `PRICE_VERSION_ARCHIVED` |
| Subscription | no |
| Stripe | no |

### `DeleteDraftPriceVersion` (OWN-01)

| | |
|--|--|
| Allowed | same admission as archive + stronger confirmation in UI |
| Forbidden | ever published; any FK reference (see deletion contract) |
| Post | row removed; tiers cascade; audit retains snapshot |
| Audit | `PRICE_VERSION_DRAFT_DELETED` with before snapshot |
| Subscription | no |
| Stripe | no |

### Read-only on ACTIVE / ARCHIVED (ever published)

| Command | Allowed |
|---------|---------|
| Get, List, Simulate, GetVersionUsage | yes |
| Patch, ReplaceTiers, Publish, Archive, Delete | **no** (409 `PRICE_VERSION_IMMUTABLE`) |
| DuplicatePublished | creates **new** DRAFT only |

### Subscription eligibility (read model)

A version is **subscription-assignable** iff:

1. `status = ACTIVE`
2. `published_at IS NOT NULL`
3. `effectiveFrom <= assignAt` (default `now()` unless scheduling)
4. `effectiveTo IS NULL OR effectiveTo > assignAt`
5. tiers satisfy pricing validation (priced unless org override policy)
6. same `priceBookId` / product key as subscription item context

**DRAFT and ARCHIVED are never assignable.**