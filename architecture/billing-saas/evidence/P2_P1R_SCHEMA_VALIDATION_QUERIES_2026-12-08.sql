-- P2-versioned P1R read-only assessment query set.
-- Run from this directory with psql so \ir resolves the canonical P1 baseline.
-- The baseline remains authoritative for Q01-Q09-S; Q10 adds P2 schema/protocol checks.
\set ON_ERROR_STOP on
\ir P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;

-- Q10A: exact P2 schema/trigger inventory. Missing rows are EVIDENCE_GAP, not zero exposure.
SELECT 'P2_LOCK_VERSION_COLUMN' AS evidence,
       count(*)::bigint AS evidence_count
FROM information_schema.columns
WHERE table_schema = current_schema()
  AND table_name = 'billing_price_versions'
  AND column_name = 'lock_version'
  AND is_nullable = 'NO'
UNION ALL
SELECT 'P2_VERSION_IMMUTABILITY_TRIGGER', count(DISTINCT trigger_name)::bigint
FROM information_schema.triggers
WHERE event_object_schema = current_schema()
  AND event_object_table = 'billing_price_versions'
  AND trigger_name = 'billing_guard_published_price_version_v3'
UNION ALL
SELECT 'P2_EFFECTIVE_WINDOW_TRIGGER', count(DISTINCT trigger_name)::bigint
FROM information_schema.triggers
WHERE event_object_schema = current_schema()
  AND event_object_table = 'billing_price_versions'
  AND trigger_name = 'billing_guard_effective_windows_v3'
UNION ALL
SELECT 'P2_TIER_IMMUTABILITY_TRIGGER', count(DISTINCT trigger_name)::bigint
FROM information_schema.triggers
WHERE event_object_schema = current_schema()
  AND event_object_table = 'billing_price_tiers'
  AND trigger_name = 'billing_guard_published_price_tier_v3'
UNION ALL
SELECT 'P2_PARENT_IMMUTABILITY_TRIGGER', count(DISTINCT trigger_name)::bigint
FROM information_schema.triggers
WHERE event_object_schema = current_schema()
  AND event_object_table = 'billing_price_books'
  AND trigger_name = 'billing_guard_published_price_book_v3'
UNION ALL
SELECT 'P2_PUBLISHABLE_TIER_ASSERT_FN', count(*)::bigint
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = current_schema()
  AND p.proname = 'billing_assert_publishable_draft_tiers'
ORDER BY evidence;

-- Q10B: lock revision and payload-v2 protocol exposures.
SELECT 'NEGATIVE_DRAFT_LOCK_VERSION' AS issue, count(*)::bigint AS exposure_count
FROM billing_price_versions
WHERE published_at IS NULL AND lock_version < 0
UNION ALL
SELECT 'PUBLISH_FACT_V2_INVALID_TARGET_UNION', count(*)::bigint
FROM billing_domain_event_outbox
WHERE event_type = 'billing.price_version.published'
  AND payload_version = 2
  AND (
    payload ->> 'payloadVersion' IS DISTINCT FROM '2'
    OR payload -> 'externalTarget' IS NULL
    OR payload -> 'externalTarget' ->> 'kind' NOT IN ('STRIPE', 'NONE')
    OR (
      payload -> 'externalTarget' ->> 'kind' = 'STRIPE'
      AND (
        payload -> 'externalTarget' ->> 'mode' NOT IN ('TEST', 'LIVE')
        OR NULLIF(payload -> 'externalTarget' ->> 'accountId', '') IS NULL
      )
    )
    OR (
      payload -> 'externalTarget' ->> 'kind' = 'NONE'
      AND payload -> 'externalTarget' ->> 'reason' NOT IN (
        'STRIPE_NOT_CONFIGURED',
        'STRIPE_TARGET_UNVERIFIED',
        'STRIPE_CONSUMER_DISABLED'
      )
    )
  )
UNION ALL
SELECT 'P2_V2_EVENT_ADMITTED_TO_LEGACY_CONSUMER', count(*)::bigint
FROM billing_domain_event_outbox o
JOIN billing_domain_event_outbox_deliveries d ON d.outbox_event_id = o.id
WHERE o.event_type = 'billing.price_version.published'
  AND o.payload_version = 2
  AND d.consumer_id IN ('billing.primary', 'billing.email')
ORDER BY issue;

-- Q10-S: bounded, redacted samples only. Aggregate counts above remain authoritative.
SELECT 'publish_v2' AS source,
       md5(o.id) AS outbox_id_hash,
       md5(o.aggregate_id) AS aggregate_id_hash,
       o.payload -> 'externalTarget' ->> 'kind' AS target_kind
FROM billing_domain_event_outbox o
WHERE o.event_type = 'billing.price_version.published'
  AND o.payload_version = 2
ORDER BY o.created_at, o.id
LIMIT 100;

ROLLBACK;
