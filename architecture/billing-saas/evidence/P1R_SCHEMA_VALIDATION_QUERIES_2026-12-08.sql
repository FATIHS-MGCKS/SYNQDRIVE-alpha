-- P1R read-only assessment query set.
-- Validated against all repository migrations on disposable PostgreSQL 16.
-- Production execution requires separate owner authorization and a read-only role.
\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;

-- Q01: exact aggregate counts of commercial references to DRAFT versions.
WITH refs AS (
  SELECT 'billing_subscriptions.price_version_id' AS reference_path, count(*)::bigint AS exposure_count
  FROM billing_subscriptions s JOIN billing_price_versions pv ON pv.id = s.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_subscription_items.price_version_id', count(*)::bigint
  FROM billing_subscription_items si JOIN billing_price_versions pv ON pv.id = si.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_subscription_items.price_tier_id', count(*)::bigint
  FROM billing_subscription_items si
  JOIN billing_price_tiers pt ON pt.id = si.price_tier_id
  JOIN billing_price_versions pv ON pv.id = pt.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_usage_snapshots.price_version_id', count(*)::bigint
  FROM billing_usage_snapshots us JOIN billing_price_versions pv ON pv.id = us.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_usage_snapshots.price_tier_id', count(*)::bigint
  FROM billing_usage_snapshots us
  JOIN billing_price_tiers pt ON pt.id = us.price_tier_id
  JOIN billing_price_versions pv ON pv.id = pt.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_organization_price_overrides.price_version_id', count(*)::bigint
  FROM billing_organization_price_overrides o JOIN billing_price_versions pv ON pv.id = o.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'billing_stripe_catalog_mappings.price_version_id', count(*)::bigint
  FROM billing_stripe_catalog_mappings m JOIN billing_price_versions pv ON pv.id = m.price_version_id
  WHERE pv.status = 'DRAFT'
)
SELECT * FROM refs ORDER BY reference_path;

-- Q01C: exact aggregate counts of incoherent denormalized commercial parents.
WITH coherence AS (
  SELECT 'subscription_version_book_mismatch' AS issue, count(*)::bigint AS exposure_count
  FROM billing_subscriptions s
  JOIN billing_price_versions pv ON pv.id = s.price_version_id
  WHERE s.price_book_id IS DISTINCT FROM pv.price_book_id
  UNION ALL
  SELECT 'subscription_item_version_book_mismatch', count(*)::bigint
  FROM billing_subscription_items si
  JOIN billing_price_versions pv ON pv.id = si.price_version_id
  WHERE si.price_book_id IS DISTINCT FROM pv.price_book_id
  UNION ALL
  SELECT 'subscription_item_tier_version_mismatch', count(*)::bigint
  FROM billing_subscription_items si
  JOIN billing_price_tiers pt ON pt.id = si.price_tier_id
  WHERE si.price_version_id IS DISTINCT FROM pt.price_version_id
  UNION ALL
  SELECT 'subscription_item_product_mismatch', count(*)::bigint
  FROM billing_subscription_items si
  JOIN billing_price_versions pv ON pv.id = si.price_version_id
  JOIN billing_price_books pb ON pb.id = pv.price_book_id
  WHERE si.billing_product_id IS DISTINCT FROM pb.billing_product_id
  UNION ALL
  SELECT 'usage_version_book_mismatch', count(*)::bigint
  FROM billing_usage_snapshots us
  JOIN billing_price_versions pv ON pv.id = us.price_version_id
  WHERE us.price_book_id IS DISTINCT FROM pv.price_book_id
  UNION ALL
  SELECT 'usage_tier_version_mismatch', count(*)::bigint
  FROM billing_usage_snapshots us
  JOIN billing_price_tiers pt ON pt.id = us.price_tier_id
  WHERE us.price_version_id IS DISTINCT FROM pt.price_version_id
  UNION ALL
  SELECT 'override_version_book_mismatch', count(*)::bigint
  FROM billing_organization_price_overrides o
  JOIN billing_price_versions pv ON pv.id = o.price_version_id
  WHERE o.price_book_id IS DISTINCT FROM pv.price_book_id
  UNION ALL
  SELECT 'catalog_mapping_version_book_mismatch', count(*)::bigint
  FROM billing_stripe_catalog_mappings m
  JOIN billing_price_versions pv ON pv.id = m.price_version_id
  WHERE m.price_book_id IS DISTINCT FROM pv.price_book_id
  UNION ALL
  SELECT 'catalog_mapping_product_mismatch', count(*)::bigint
  FROM billing_stripe_catalog_mappings m
  JOIN billing_price_books pb ON pb.id = m.price_book_id
  WHERE m.billing_product_id IS DISTINCT FROM pb.billing_product_id
  UNION ALL
  SELECT 'price_book_product_key_mismatch', count(*)::bigint
  FROM billing_price_books pb
  JOIN billing_catalog_products bp ON bp.id = pb.billing_product_id
  WHERE pb.product_key IS DISTINCT FROM bp.key
  UNION ALL
  SELECT 'legacy_mapping_product_mismatch', count(*)::bigint
  FROM billing_stripe_price_mappings m
  JOIN billing_price_books pb ON pb.id = m.price_book_id
  WHERE m.billing_product_id IS DISTINCT FROM pb.billing_product_id
)
SELECT * FROM coherence ORDER BY issue;

-- Q01-S: bounded redacted samples; not a count.
WITH samples AS (
  SELECT 'subscription' AS reference_type, s.id AS reference_id, pv.id AS price_version_id
  FROM billing_subscriptions s JOIN billing_price_versions pv ON pv.id = s.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'subscription_item', si.id, pv.id
  FROM billing_subscription_items si JOIN billing_price_versions pv ON pv.id = si.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'usage_snapshot', us.id, pv.id
  FROM billing_usage_snapshots us JOIN billing_price_versions pv ON pv.id = us.price_version_id
  WHERE pv.status = 'DRAFT'
  UNION ALL
  SELECT 'organization_override', o.id, pv.id
  FROM billing_organization_price_overrides o JOIN billing_price_versions pv ON pv.id = o.price_version_id
  WHERE pv.status = 'DRAFT'
)
SELECT reference_type, md5(reference_id) AS reference_id_hash, md5(price_version_id) AS version_id_hash
FROM samples ORDER BY reference_type, reference_id LIMIT 100;

-- Q02: invalid published-version state, exact aggregate counts.
WITH issues AS (
  SELECT id, 'PUBLISHED_STATUS_DRAFT' AS issue
  FROM billing_price_versions WHERE published_at IS NOT NULL AND status = 'DRAFT'
  UNION ALL
  SELECT id, 'MISSING_EFFECTIVE_FROM'
  FROM billing_price_versions WHERE published_at IS NOT NULL AND effective_from IS NULL
  UNION ALL
  SELECT id, 'INVALID_EFFECTIVE_WINDOW'
  FROM billing_price_versions
  WHERE published_at IS NOT NULL AND effective_to IS NOT NULL
    AND (effective_from IS NULL OR effective_to <= effective_from)
  UNION ALL
  SELECT pv.id, 'NO_TIERS'
  FROM billing_price_versions pv
  WHERE pv.published_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM billing_price_tiers t WHERE t.price_version_id = pv.id)
)
SELECT issue, count(*)::bigint AS exposure_count FROM issues GROUP BY issue ORDER BY issue;

-- Q03: invalid, missing, overlapping, gapped, unpriced or duplicate-order tier schedules.
WITH ordered AS (
  SELECT t.*,
         row_number() OVER (PARTITION BY t.price_version_id ORDER BY t.min_vehicles, t.sort_order, t.id) AS rn,
         lead(t.id) OVER (PARTITION BY t.price_version_id ORDER BY t.min_vehicles, t.sort_order, t.id) AS next_id,
         max(t.max_vehicles::bigint) OVER (
           PARTITION BY t.price_version_id ORDER BY t.min_vehicles, t.sort_order, t.id
           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
         ) AS previous_max,
         count(*) FILTER (WHERE t.max_vehicles IS NULL) OVER (
           PARTITION BY t.price_version_id ORDER BY t.min_vehicles, t.sort_order, t.id
           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
         ) AS previous_open_count,
         count(*) OVER (PARTITION BY t.price_version_id, t.sort_order) AS duplicate_sort_count
  FROM billing_price_tiers t
  JOIN billing_price_versions pv ON pv.id = t.price_version_id
  WHERE pv.published_at IS NOT NULL
), issues AS (
  SELECT id, price_version_id, 'MIN_NOT_POSITIVE' AS issue FROM ordered WHERE min_vehicles <= 0
  UNION ALL SELECT id, price_version_id, 'MAX_BELOW_MIN' FROM ordered
    WHERE max_vehicles IS NOT NULL AND max_vehicles < min_vehicles
  UNION ALL SELECT id, price_version_id, 'UNPRICED_TIER' FROM ordered WHERE unit_price_cents IS NULL
  UNION ALL SELECT id, price_version_id, 'NEGATIVE_PRICE' FROM ordered WHERE unit_price_cents < 0
  UNION ALL SELECT id, price_version_id, 'FIRST_TIER_NOT_ONE' FROM ordered WHERE rn = 1 AND min_vehicles <> 1
  UNION ALL SELECT id, price_version_id, 'OPEN_TIER_NOT_LAST' FROM ordered
    WHERE max_vehicles IS NULL AND next_id IS NOT NULL
  UNION ALL SELECT id, price_version_id, 'FINAL_TIER_NOT_OPEN' FROM ordered
    WHERE next_id IS NULL AND max_vehicles IS NOT NULL
  UNION ALL SELECT id, price_version_id, 'DUPLICATE_SORT_ORDER' FROM ordered
    WHERE duplicate_sort_count > 1
  UNION ALL SELECT id, price_version_id, 'TIER_OVERLAP' FROM ordered
    WHERE rn > 1 AND (previous_open_count > 0 OR
      (previous_max IS NOT NULL AND min_vehicles::bigint <= previous_max))
  UNION ALL SELECT id, price_version_id, 'TIER_GAP' FROM ordered
    WHERE rn > 1 AND previous_open_count = 0 AND previous_max IS NOT NULL
      AND min_vehicles::bigint > previous_max + 1::bigint
)
SELECT issue, count(*)::bigint AS exposure_count FROM issues GROUP BY issue ORDER BY issue;

-- Q04: all-time published-window overlap/gap plus OD-SCHED-01 violations.
WITH published AS (
  SELECT id, price_book_id, effective_from, effective_to, status
  FROM billing_price_versions
  WHERE published_at IS NOT NULL AND effective_from IS NOT NULL
    AND (effective_to IS NULL OR effective_to > effective_from)
), overlap_rows AS (
  SELECT a.price_book_id, a.id AS left_id, b.id AS right_id
  FROM published a JOIN published b
    ON a.price_book_id = b.price_book_id AND a.id < b.id
   AND tsrange(a.effective_from, COALESCE(a.effective_to, 'infinity'::timestamp), '[)')
       && tsrange(b.effective_from, COALESCE(b.effective_to, 'infinity'::timestamp), '[)')
), ordered AS (
  SELECT p.*,
  max(effective_to) OVER (
    PARTITION BY price_book_id ORDER BY effective_from, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
  ) AS previous_max_effective_to,
  count(*) FILTER (WHERE effective_to IS NULL) OVER (
    PARTITION BY price_book_id ORDER BY effective_from, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
  ) AS previous_open_count,
  row_number() OVER (PARTITION BY price_book_id ORDER BY effective_from, id) AS rn
  FROM published p
), gaps AS (
  SELECT * FROM ordered
  WHERE rn > 1 AND previous_open_count = 0
    AND previous_max_effective_to IS NOT NULL
    AND previous_max_effective_to < effective_from
), multiple_future AS (
  SELECT price_book_id
  FROM published
  WHERE status = 'ACTIVE' AND effective_from > transaction_timestamp()
  GROUP BY price_book_id HAVING count(*) > 1
)
SELECT 'WINDOW_OVERLAP' AS issue, count(*)::bigint AS exposure_count FROM overlap_rows
UNION ALL SELECT 'WINDOW_GAP', count(*)::bigint FROM gaps
UNION ALL SELECT 'MULTIPLE_FUTURE_PUBLISHED', count(*)::bigint FROM multiple_future
ORDER BY issue;

-- Q05: audit reconciliation. Missing audit evidence is UNKNOWN, never SAFE.
WITH missing_publish_audit AS (
  SELECT pv.id
  FROM billing_price_versions pv
  WHERE pv.published_at IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM billing_audit_logs a
      WHERE a.entity_type = 'BillingPriceVersion'
        AND a.entity_id = pv.id AND a.action = 'PRICE_VERSION_PUBLISHED'
    )
), suspicious_post_publish AS (
  SELECT DISTINCT pv.id
  FROM billing_price_versions pv
  JOIN billing_audit_logs a ON a.entity_type = 'BillingPriceVersion' AND a.entity_id = pv.id
  WHERE pv.published_at IS NOT NULL AND a.created_at > pv.published_at
    AND a.action IN ('PRICE_VERSION_PATCHED', 'PRICE_TIERS_UPDATED')
), suspicious_tier_audit AS (
  SELECT DISTINCT pv.id
  FROM billing_price_versions pv
  JOIN billing_price_tiers t ON t.price_version_id = pv.id
  JOIN billing_audit_logs a ON a.entity_type = 'BillingPriceTier' AND a.entity_id = t.id
  WHERE pv.published_at IS NOT NULL AND a.created_at > pv.published_at
), suspicious_parent_audit AS (
  SELECT DISTINCT pb.id
  FROM billing_price_books pb
  JOIN billing_price_versions pv ON pv.price_book_id = pb.id
  JOIN billing_audit_logs a ON a.entity_type = 'BillingPriceBook' AND a.entity_id = pb.id
  WHERE pv.published_at IS NOT NULL AND a.created_at > pv.published_at
    AND COALESCE(a.changed_fields_json::text, '') ~*
      '"(currency|interval|billingModel|billing_model|productKey|product_key|billingProductId|billing_product_id)"'
)
SELECT 'MISSING_PUBLISH_AUDIT' AS issue, count(*)::bigint AS evidence_count FROM missing_publish_audit
UNION ALL
SELECT 'POST_PUBLISH_COMMERCIAL_MUTATION_AUDIT', count(*)::bigint FROM suspicious_post_publish
UNION ALL
SELECT 'POST_PUBLISH_TIER_MUTATION_AUDIT', count(*)::bigint FROM suspicious_tier_audit
UNION ALL
SELECT 'POST_PUBLISH_PARENT_COMMERCIAL_MUTATION_AUDIT', count(*)::bigint FROM suspicious_parent_audit
ORDER BY issue;

-- Q06: Stripe mapping and synchronization risk using current enum values only.
WITH legacy_flat_multi_tier AS (
  SELECT DISTINCT m.id
  FROM billing_stripe_price_mappings m
  JOIN billing_price_versions pv ON pv.price_book_id = m.price_book_id
  WHERE pv.published_at IS NOT NULL
    AND (SELECT count(*) FROM billing_price_tiers t WHERE t.price_version_id = pv.id) > 1
    AND m.stripe_price_id IS NOT NULL
), catalog_multi_tier AS (
  SELECT DISTINCT m.id, m.stripe_presentation
  FROM billing_stripe_catalog_mappings m
  JOIN billing_price_versions pv ON pv.id = m.price_version_id
  WHERE pv.published_at IS NOT NULL
    AND (SELECT count(*) FROM billing_price_tiers t WHERE t.price_version_id = pv.id) > 1
), catalog_flat_multi_tier AS (
  SELECT id FROM catalog_multi_tier
  WHERE lower(COALESCE(stripe_presentation, '')) NOT LIKE '%tier%'
), archived_catalog_with_refs AS (
  SELECT DISTINCT m.id
  FROM billing_stripe_catalog_mappings m
  JOIN billing_price_versions pv ON pv.id = m.price_version_id
  WHERE pv.status = 'ARCHIVED' AND (
    EXISTS (SELECT 1 FROM billing_subscriptions s WHERE s.price_version_id = pv.id)
    OR EXISTS (SELECT 1 FROM billing_subscription_items si WHERE si.price_version_id = pv.id)
  )
), disabled_catalog_with_refs AS (
  SELECT DISTINCT m.id
  FROM billing_stripe_catalog_mappings m
  WHERE m.mapping_status = 'DISABLED' AND (
    EXISTS (SELECT 1 FROM billing_subscriptions s WHERE s.price_version_id = m.price_version_id)
    OR EXISTS (SELECT 1 FROM billing_subscription_items si
               WHERE si.price_version_id = m.price_version_id)
  )
), mapping_pending AS (
  SELECT id FROM billing_stripe_catalog_mappings
  WHERE mapping_status = 'PENDING'
), mapping_failed_drifted AS (
  SELECT id FROM billing_stripe_catalog_mappings
  WHERE mapping_status IN ('FAILED', 'DRIFTED')
), subscription_sync_pending AS (
  SELECT id FROM billing_subscriptions
  WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
    AND stripe_sync_status = 'PENDING'
), subscription_sync_failed_drifted AS (
  SELECT id FROM billing_subscriptions
  WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
    AND stripe_sync_status IN ('FAILED', 'DRIFTED')
)
SELECT 'LEGACY_FLAT_MAPPING_ON_MULTI_TIER_BOOK' AS issue, count(*)::bigint AS exposure_count FROM legacy_flat_multi_tier
UNION ALL SELECT 'CATALOG_FLAT_MAPPING_ON_MULTI_TIER_VERSION', count(*)::bigint FROM catalog_flat_multi_tier
UNION ALL SELECT 'CATALOG_MULTI_TIER_REQUIRES_PROVIDER_VERIFICATION', count(*)::bigint FROM catalog_multi_tier
UNION ALL SELECT 'ARCHIVED_CATALOG_MAPPING_WITH_LOCAL_REFS', count(*)::bigint FROM archived_catalog_with_refs
UNION ALL SELECT 'DISABLED_CATALOG_MAPPING_WITH_LOCAL_REFS', count(*)::bigint FROM disabled_catalog_with_refs
UNION ALL SELECT 'CATALOG_MAPPING_PENDING', count(*)::bigint FROM mapping_pending
UNION ALL SELECT 'CATALOG_MAPPING_FAILED_DRIFTED', count(*)::bigint FROM mapping_failed_drifted
UNION ALL SELECT 'STRIPE_SUBSCRIPTION_SYNC_PENDING', count(*)::bigint FROM subscription_sync_pending
UNION ALL SELECT 'STRIPE_SUBSCRIPTION_SYNC_FAILED_DRIFTED', count(*)::bigint FROM subscription_sync_failed_drifted
ORDER BY issue;

-- Q07: unresolved/replayable durable JSON references (current schema has no FK).
WITH outbox_refs AS (
  SELECT DISTINCT o.id, refs.price_version_id
  FROM billing_domain_event_outbox o
  CROSS JOIN LATERAL (
    VALUES
      (CASE WHEN o.aggregate_type ILIKE '%PriceVersion%' THEN NULLIF(o.aggregate_id, '') END),
      (NULLIF(o.payload ->> 'priceVersionId', ''))
  ) refs(price_version_id)
  WHERE refs.price_version_id IS NOT NULL
), unresolved_outbox AS (
  SELECT DISTINCT r.id, r.price_version_id
  FROM outbox_refs r
  JOIN billing_domain_event_outbox o ON o.id = r.id
  WHERE o.status IN ('PENDING', 'PROCESSING', 'FAILED', 'DEAD_LETTER')
     OR EXISTS (
       SELECT 1 FROM billing_domain_event_outbox_deliveries d
       WHERE d.outbox_event_id = o.id
         AND d.status IN ('PENDING', 'PROCESSING', 'DEAD_LETTER')
     )
), command_refs AS (
  SELECT DISTINCT c.id, NULLIF(c.request_payload ->> 'priceVersionId', '') AS price_version_id
  FROM billing_commands c
  WHERE NULLIF(c.request_payload ->> 'priceVersionId', '') IS NOT NULL
), unresolved_commands AS (
  SELECT DISTINCT r.id, r.price_version_id
  FROM command_refs r
  JOIN billing_commands c ON c.id = r.id
  WHERE c.status IN ('PENDING', 'PROCESSING', 'FAILED')
), unclassified_command_aggregate AS (
  SELECT c.id
  FROM billing_commands c
  WHERE c.aggregate_id IS NOT NULL
    AND c.command_type NOT IN (
      'master_subscription.draft',
      'master_subscription.assign_rental',
      'master_subscription.assign_fleet',
      'master_subscription.select_price_version',
      'master_subscription.configure_trial',
      'master_subscription.billing_anchor',
      'master_subscription.activate',
      'master_subscription.pause',
      'master_subscription.reactivate',
      'master_subscription.schedule_cancel',
      'master_subscription.revoke_cancel',
      'master_subscription.schedule_tariff_change',
      'master_subscription.schedule_price_version_change',
      'master_subscription.add_discount',
      'master_subscription.update_discount',
      'master_subscription.end_discount'
    )
)
SELECT 'UNRESOLVED_OUTBOX_PRICE_VERSION_REFERENCE' AS issue, count(DISTINCT id)::bigint AS exposure_count FROM unresolved_outbox
UNION ALL
SELECT 'DANGLING_OUTBOX_PRICE_VERSION_REFERENCE', count(*)::bigint
FROM unresolved_outbox r
WHERE NOT EXISTS (SELECT 1 FROM billing_price_versions pv WHERE pv.id = r.price_version_id)
UNION ALL
SELECT 'UNRESOLVED_COMMAND_PRICE_VERSION_REFERENCE', count(DISTINCT id)::bigint FROM unresolved_commands
UNION ALL
SELECT 'DANGLING_COMMAND_PRICE_VERSION_REFERENCE', count(*)::bigint
FROM unresolved_commands r
WHERE NOT EXISTS (SELECT 1 FROM billing_price_versions pv WHERE pv.id = r.price_version_id)
UNION ALL
SELECT 'UNCLASSIFIED_COMMAND_AGGREGATE_SEMANTICS', count(*)::bigint
FROM unclassified_command_aggregate
ORDER BY issue;

-- Q08: DB-visible orchestration state. Runtime activation/account still require attestation.
WITH subscription_counts AS (
  SELECT
    count(*) FILTER (WHERE stripe_subscription_id IS NOT NULL)::bigint AS provider_linked_subscriptions,
    count(*) FILTER (WHERE stripe_subscription_id IS NOT NULL AND stripe_mode IS NULL)::bigint AS linked_without_mode,
    count(*) FILTER (
      WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
        AND stripe_subscription_id IS NOT NULL
        AND stripe_sync_status = 'PENDING'
    )::bigint AS active_provider_sync_pending,
    count(*) FILTER (
      WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
        AND stripe_subscription_id IS NOT NULL
        AND stripe_sync_status IN ('FAILED', 'DRIFTED')
    )::bigint AS active_provider_sync_failed_drifted,
    count(*) FILTER (
      WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
        AND stripe_subscription_id IS NULL
        AND stripe_sync_status = 'PENDING'
    )::bigint AS active_unlinked_sync_pending,
    count(*) FILTER (
      WHERE status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
        AND stripe_subscription_id IS NULL
        AND stripe_sync_status IN ('FAILED', 'DRIFTED')
    )::bigint AS active_unlinked_sync_failed_drifted
  FROM billing_subscriptions
), event_counts AS (
  SELECT
    count(DISTINCT o.id) FILTER (
      WHERE o.status IN ('PENDING', 'PROCESSING')
    )::bigint AS lifecycle_event_pending_processing,
    count(DISTINCT o.id) FILTER (
      WHERE o.status IN ('FAILED', 'DEAD_LETTER')
    )::bigint AS lifecycle_event_failed_dead_letter,
    count(DISTINCT d.id) FILTER (
      WHERE d.consumer_id = 'billing.primary'
        AND d.status IN ('PENDING', 'PROCESSING')
    )::bigint AS primary_sync_delivery_pending_processing,
    count(DISTINCT d.id) FILTER (
      WHERE d.consumer_id = 'billing.primary'
        AND d.status = 'DEAD_LETTER'
    )::bigint AS primary_sync_delivery_dead_letter,
    count(DISTINCT d.id) FILTER (
      WHERE d.consumer_id = 'billing.email'
        AND d.status IN ('PENDING', 'PROCESSING', 'DEAD_LETTER')
    )::bigint AS email_delivery_backlog
  FROM billing_domain_event_outbox o
  LEFT JOIN billing_domain_event_outbox_deliveries d ON d.outbox_event_id = o.id
  WHERE o.event_type IN (
    'billing.subscription.activated',
    'billing.subscription.changed',
    'billing.subscription.cancel_scheduled',
    'billing.subscription.cancelled'
  )
)
SELECT * FROM subscription_counts CROSS JOIN event_counts;

-- Q09-S: bounded redacted anomaly samples; aggregate counts above remain authoritative.
WITH anomaly_samples AS (
  SELECT 'published_version' AS source, id, price_book_id AS parent_id
  FROM billing_price_versions
  WHERE published_at IS NOT NULL
    AND (status = 'DRAFT' OR effective_from IS NULL OR
         (effective_to IS NOT NULL AND effective_to <= effective_from))
  UNION ALL
  SELECT 'catalog_mapping', m.id, m.price_book_id
  FROM billing_stripe_catalog_mappings m
  WHERE m.mapping_status IN ('PENDING', 'FAILED', 'DRIFTED')
  UNION ALL
  SELECT 'subscription_sync', s.id, s.organization_id
  FROM billing_subscriptions s
  WHERE s.stripe_subscription_id IS NOT NULL
    AND s.stripe_sync_status IN ('PENDING', 'FAILED', 'DRIFTED')
)
SELECT source, md5(id) AS id_hash, md5(parent_id) AS parent_hash
FROM anomaly_samples ORDER BY source, id LIMIT 100;

ROLLBACK;
