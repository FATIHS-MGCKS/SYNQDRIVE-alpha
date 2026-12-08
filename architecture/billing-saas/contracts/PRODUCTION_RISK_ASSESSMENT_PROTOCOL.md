# P1R — Production risk assessment (read-only; G07 rollout gate)

**Not executed during P1 integrity seal.** **Mandatory before P2 implementation rollout decisions** (not deferred to P7).

## Authorization

Separate explicit owner attestation: `BILLING_P1R_PRODUCTION_READ_ONLY_AUTHORIZED=1` in deploy/runbook ticket. Agent/cloud automation MUST NOT run P1R without owner instruction.

## Scope

| In scope | Out of scope |
|----------|--------------|
| Read-only SQL against production Postgres replica or approved session | Mutations, migrations, feature flags |
| Stripe runtime mode + account id fingerprint (env metadata only) | Secret values, live Stripe writes |
| Redacted counts + sample ids in evidence | Full PII export |

## Canonical query set and schema validation

Exact aggregate and redacted-sample SQL:
[`../evidence/P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql`](../evidence/P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql).

It was executed successfully against **PostgreSQL 16 after all 461 repository migrations**
on a disposable local database. This proves syntax/current-schema compatibility only; zero
rows in the disposable database make no production-safety claim.

Current-schema corrections:

- `BillingStripeMappingStatus` has `PENDING|SYNCED|FAILED|DRIFTED|DISABLED`; there is no
  `PARITY_VERIFIED` enum value.
- Current publish events do not have future `externalTarget` columns; references are in
  `aggregate_id`/JSON.
- `billing_commands` has `PENDING|PROCESSING|COMPLETED|FAILED`.
- `LIMIT` appears only in separately labelled samples; all verdict counts are unbounded exact aggregates.
- Window analysis uses all published intervals, not only the current window.
- Query logic excludes invalid ranges from range construction, uses running prior maxima for
  nested windows/tiers, and reports duplicate tier ordering.
- This file targets the **current pre-P2 schema only**. Every later schema migration
  (including `cancelled_at`, normalized references and account-aware mappings) must ship an
  updated versioned P1R query before its rollout; a current query may not guess future fields.

## Result classification (per query family and overall)

| Classification | Rule |
|----------------|------|
| `CONFIRMED_SAFE` | every exposure metric is zero **and** every required audit/runtime/provider evidence metric is complete |
| `EXPOSURE_FOUND` | any metric designated exposure is non-zero or a verified unsafe activation exists |
| `UNKNOWN` | query failed/was unauthorized, an evidence metric is missing, audit coverage is incomplete, account identity is unverified, or required provider state was not read |

Per-metric interpretation is binding:

| Metric kind | Non-zero | Zero |
|-------------|----------|------|
| Exposure (invalid state, disabled referenced mapping, drift/failure) | `EXPOSURE_FOUND` | may contribute to SAFE only with complete evidence |
| Evidence gap (`MISSING_*`, unverified provider object) | `UNKNOWN` | may contribute to SAFE only with complete retention/coverage attestation |
| Continuity inventory (ARCHIVED mapping with live refs, provider-linked count) | informational; verify continuity, not exposure by itself | informational |

Every named SQL output has a fixed metric kind:

| Metric kind | Named outputs |
|-------------|---------------|
| `EXPOSURE` | every Q01 DRAFT-reference count; every Q01C mismatch; every Q02/Q03/Q04 issue; Q05 `POST_PUBLISH_*`; Q06 `LEGACY_FLAT_*`, `CATALOG_FLAT_*`, `DISABLED_*`, `*_FAILED_DRIFTED`; Q07 `DANGLING_*`; Q08 `linked_without_mode`, `*_failed_drifted`, `lifecycle_event_failed_dead_letter`, `primary_sync_delivery_dead_letter` |
| `EVIDENCE_GAP` | Q05 `MISSING_PUBLISH_AUDIT`; Q06 `CATALOG_MULTI_TIER_REQUIRES_PROVIDER_VERIFICATION` until every row is retrieved/verified; Q07 `UNCLASSIFIED_COMMAND_AGGREGATE_SEMANTICS`; required immutable-history/provider/runtime attestations |
| `INVENTORY` | Q06 `ARCHIVED_*_WITH_LOCAL_REFS`, `*_PENDING`; Q07 `UNRESOLVED_*`; Q08 `provider_linked_subscriptions`, `*_pending`, `lifecycle_event_pending_processing`, `primary_sync_delivery_pending_processing`, `email_delivery_backlog` |

Inventory is still reviewed against age/SLA and rollout dependencies; it is not silently
converted to SAFE. Pending is deliberately separate from FAILED/DRIFTED.

Overall precedence is `EXPOSURE_FOUND` when any confirmed exposure exists, while every
simultaneous unknown is still listed; otherwise any missing evidence yields `UNKNOWN`.
`CONFIRMED_SAFE` requires neither exposure nor unknown. Samples support investigation only
and never replace aggregate counts.

## Runtime Stripe/orchestrator attestation (no credentials)

| Check | Source |
|-------|--------|
| Check | Exact rule |
|-------|------------|
| configured | Boolean `STRIPE_SECRET_KEY` presence; never print value |
| mode | classify key prefix as TEST/LIVE and compare `STRIPE_ENVIRONMENT` |
| catalog publish producer | deployed SHA must prove whether publish emits payload-v2 catalog facts; current pre-P2 code does not |
| catalog consumer | listener/worker registration, protocol version and feature gate attested separately |
| subscription lifecycle listener | `BILLING_STRIPE_SYNC_ON_LIFECYCLE_ENABLED` plus module registration |
| outbox execution | worker process enabled, Redis/queue dependency healthy, and scheduler-leader ownership |
| scheduled transition execution | scheduler registration, leadership and bounded last-run/error evidence |
| manual sync | route reachability + IAM/MFA gate; reachability is not automatic execution |
| account identity | read-only Stripe Account retrieval or operator-verified account-id fingerprint; absent/unverified ⇒ UNKNOWN |
| worker/listener/delivery errors | bounded read-only logs/metrics and exact pending/processing/dead-letter delivery counts |

Document **locally prevented** operations (validators, IAM) vs **provider-autonomous** invoicing on existing active Stripe subscriptions.

The attestation command/tool must emit only booleans, mode, hashed account identifier,
activation flag and error counts. It must not emit keys, webhook secrets, customer ids or
full log payloads. A provider-linked local subscription can continue autonomous Stripe
invoicing regardless of local listener/readiness flags.

## Assessment query families

| ID | Exact aggregate scope |
|----|-----------------------|
| Q01 | all direct version and indirect tier references to DRAFT versions |
| Q01C | incoherent book/version/tier/product parent references |
| Q02–Q03 | published-state, missing/invalid/unpriced/gapped/overlapping/duplicate-order tier anomalies |
| Q04 | all-time window overlap/gap and multiple-future OD-SCHED-01 violations |
| Q05 | missing publish audit; suspicious version/tier/parent commercial audit actions |
| Q06 | legacy/catalog flat mapping on multi-tier books, referenced disabled mappings, continuity inventory, pending/failed/drifted sync |
| Q07 | unresolved/replayable command, outbox and consumer-delivery JSON references, including dangling ids |
| Q08 | provider-linked/unlinked active subscription sync risk and subscription-event delivery backlog visible in DB |
| Q01-S/Q09-S | bounded redacted samples only |

Historical safety requires Q05 plus documented audit retention/coverage and immutable
snapshot/DB-mutation evidence for versions, tiers and parent commercial fields. Current row
state and application audit alone cannot reveal unlogged direct SQL mutation; absent that
evidence the historical-safety family remains `UNKNOWN` even when Q05 counts are zero.

Provider read-only verification is mandatory for catalog mappings when stored local fields
cannot prove `billing_scheme`, `tiers_mode`, expanded tiers and account identity. If it is
not authorized or unavailable, mapping parity is `UNKNOWN`, never SAFE.

## Containment recommendations (document only)

| Finding | Recommendation |
|---------|----------------|
| Q01 count > 0 | Prioritize P4 assignable validator; block deletion/assignment rollout |
| Q02/Q03 count > 0 | Freeze new publishes until non-destructive corrective-version plan |
| Q04 count > 0 | Data review before P2 scheduling rollout |
| Q05 missing evidence | classify UNKNOWN; obtain audit retention/reconciliation evidence |
| Q06 archived mapping with refs | continuity inventory: do not disable; P5 F06 policy |
| Q06 disabled mapping with refs | exposure; hold sync/deactivation rollout and investigate |
| Stripe LIVE + flat mappings on multi-tier books | Hold orchestrator until P5 parity |

## Evidence artifact

`architecture/billing-saas/evidence/P1R_PRODUCTION_RISK_YYYY-MM-DD.md` records exact counts,
separate samples, per-family classification, runtime/account attestation, containment text,
exact deployed SHA and operator sign-off. No automatic remediation is permitted.