-- P2 billing pricebook integrity and atomicity.
-- Forward-only. The preflight is deliberately fail-closed; it never repairs rows.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM billing_price_versions
    WHERE published_at IS NOT NULL
      AND (
        effective_from IS NULL
        OR (effective_to IS NOT NULL AND effective_to <= effective_from)
      )
  ) THEN
    RAISE EXCEPTION 'P2 preflight: invalid published price-version window exists'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_tiers t
    JOIN billing_price_versions v ON v.id = t.price_version_id
    WHERE v.published_at IS NOT NULL
      AND (
        t.min_vehicles < 1
        OR (t.max_vehicles IS NOT NULL AND t.max_vehicles < t.min_vehicles)
      )
  ) THEN
    RAISE EXCEPTION 'P2 preflight: invalid published price tier exists'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_versions v
    WHERE v.published_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM billing_price_tiers t
        WHERE t.price_version_id = v.id
      )
  ) THEN
    RAISE EXCEPTION 'P2 preflight: published price version without tiers exists'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    WITH ordered AS (
      SELECT
        t.price_version_id,
        t.min_vehicles,
        t.max_vehicles,
        t.sort_order,
        row_number() OVER (
          PARTITION BY t.price_version_id
          ORDER BY t.min_vehicles, t.sort_order, t.id
        ) AS rn,
        lag(t.max_vehicles) OVER (
          PARTITION BY t.price_version_id
          ORDER BY t.min_vehicles, t.sort_order, t.id
        ) AS prior_max,
        count(*) OVER (
          PARTITION BY t.price_version_id, t.sort_order
        ) AS duplicate_sort_order
      FROM billing_price_tiers t
      JOIN billing_price_versions v ON v.id = t.price_version_id
      WHERE v.published_at IS NOT NULL
    )
    SELECT 1
    FROM ordered
    WHERE duplicate_sort_order > 1
       OR (rn = 1 AND min_vehicles <> 1)
       OR (
         rn > 1
         AND (
           prior_max IS NULL
           OR min_vehicles <> prior_max + 1
         )
       )
  ) THEN
    RAISE EXCEPTION 'P2 preflight: published tier ordering, overlap or gap anomaly exists'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    WITH published AS (
      SELECT id, price_book_id, effective_from, effective_to
      FROM billing_price_versions
      WHERE published_at IS NOT NULL
        AND effective_from IS NOT NULL
        AND (effective_to IS NULL OR effective_to > effective_from)
    ),
    ordered AS (
      SELECT
        price_book_id,
        effective_from,
        effective_to,
        row_number() OVER (
          PARTITION BY price_book_id
          ORDER BY effective_from, id
        ) AS rn,
        lag(effective_to) OVER (
          PARTITION BY price_book_id
          ORDER BY effective_from, id
        ) AS prior_to
      FROM published
    )
    SELECT 1
    FROM ordered
    WHERE rn > 1
      AND prior_to IS DISTINCT FROM effective_from
  ) THEN
    RAISE EXCEPTION 'P2 preflight: published effective-window overlap or gap exists'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_versions
    WHERE published_at IS NOT NULL
      AND status = 'DRAFT'
  ) THEN
    RAISE EXCEPTION 'P2 preflight: published version remains DRAFT'
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT price_book_id
    FROM billing_price_versions
    WHERE published_at IS NOT NULL
      AND status = 'ACTIVE'
      AND effective_from > transaction_timestamp()
    GROUP BY price_book_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'P2 preflight: multiple future published versions exist'
      USING ERRCODE = '23506';
  END IF;
END;
$$;

ALTER TABLE billing_price_versions
  ADD COLUMN lock_version INTEGER NOT NULL DEFAULT 0;

ALTER TABLE billing_price_versions
  ADD CONSTRAINT billing_price_versions_lock_version_nonnegative
  CHECK (lock_version >= 0);

ALTER TABLE billing_domain_event_outbox
  ADD CONSTRAINT billing_price_version_published_payload_v2_check
  CHECK (
    event_type <> 'billing.price_version.published'
    OR (
      payload_version = 2
      AND payload @> '{"payloadVersion":2}'::jsonb
      AND NULLIF(payload->>'priceVersionId', '') IS NOT NULL
      AND NULLIF(payload->>'priceBookId', '') IS NOT NULL
      AND NULLIF(payload->>'transitionAt', '') IS NOT NULL
      AND NULLIF(payload->>'publishedAt', '') IS NOT NULL
      AND payload->>'idempotencyKey' = idempotency_key
      AND jsonb_typeof(payload->'externalTarget') = 'object'
      AND (
        (
          payload->'externalTarget'->>'kind' = 'NONE'
          AND payload->'externalTarget'->>'reason' IN (
            'STRIPE_NOT_CONFIGURED',
            'STRIPE_TARGET_UNVERIFIED',
            'STRIPE_CONSUMER_DISABLED'
          )
        )
        OR
        (
          payload->'externalTarget'->>'kind' = 'STRIPE'
          AND payload->'externalTarget'->>'mode' IN ('TEST', 'LIVE')
          AND NULLIF(payload->'externalTarget'->>'accountId', '') IS NOT NULL
        )
      )
    )
  );

CREATE OR REPLACE FUNCTION billing_guard_published_price_version_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  transition_allowed BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.published_at IS NOT NULL THEN
      RAISE EXCEPTION 'Ever-published billing price version % cannot be deleted', OLD.id
        USING ERRCODE = '23506';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.published_at IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.price_book_id IS DISTINCT FROM OLD.price_book_id
     OR NEW.version_number IS DISTINCT FROM OLD.version_number
     OR NEW.version_label IS DISTINCT FROM OLD.version_label
     OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
     OR NEW.tier_mode IS DISTINCT FROM OLD.tier_mode
     OR NEW.published_at IS DISTINCT FROM OLD.published_at
     OR NEW.published_by_user_id IS DISTINCT FROM OLD.published_by_user_id
     OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
     OR NEW.lock_version IS DISTINCT FROM OLD.lock_version
  THEN
    RAISE EXCEPTION 'Ever-published billing price version % commercial fields are immutable', OLD.id
      USING ERRCODE = '23506';
  END IF;

  IF OLD.status = 'ARCHIVED' THEN
    transition_allowed :=
      NEW.status = 'ARCHIVED'
      AND NEW.effective_to IS NOT DISTINCT FROM OLD.effective_to;
  ELSIF OLD.status = 'ACTIVE' THEN
    transition_allowed :=
      (
        NEW.status = 'ACTIVE'
        AND (
          NEW.effective_to IS NOT DISTINCT FROM OLD.effective_to
          OR (
            OLD.effective_to IS NULL
            AND NEW.effective_to IS NOT NULL
            AND NEW.effective_to > OLD.effective_from
            AND EXISTS (
              SELECT 1
              FROM billing_price_versions successor
              WHERE successor.price_book_id = OLD.price_book_id
                AND successor.id <> OLD.id
                AND successor.published_at IS NOT NULL
                AND successor.effective_from = NEW.effective_to
            )
          )
        )
      )
      OR
      (
        NEW.status = 'ARCHIVED'
        AND NEW.effective_to IS NOT NULL
        AND NEW.effective_to > OLD.effective_from
        AND (
          OLD.effective_to IS NULL
          OR NEW.effective_to <= OLD.effective_to
        )
        AND EXISTS (
          SELECT 1
          FROM billing_price_versions successor
          WHERE successor.price_book_id = OLD.price_book_id
            AND successor.id <> OLD.id
            AND successor.published_at IS NOT NULL
            AND successor.effective_from = NEW.effective_to
        )
      );
  END IF;

  IF NOT transition_allowed THEN
    RAISE EXCEPTION 'Illegal ever-published billing price version transition for %', OLD.id
      USING ERRCODE = '23506';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_price_version_immutable ON billing_price_versions;
DROP TRIGGER IF EXISTS billing_guard_published_price_version ON billing_price_versions;
DROP TRIGGER IF EXISTS billing_price_versions_immutable_guard ON billing_price_versions;
DROP TRIGGER IF EXISTS billing_guard_published_price_version_v3 ON billing_price_versions;
CREATE TRIGGER billing_guard_published_price_version_v3
BEFORE UPDATE OR DELETE ON billing_price_versions
FOR EACH ROW EXECUTE FUNCTION billing_guard_published_price_version_v3();

CREATE OR REPLACE FUNCTION billing_guard_effective_windows_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  affected_price_book_id TEXT;
BEGIN
  affected_price_book_id := CASE
    WHEN TG_OP = 'DELETE' THEN OLD.price_book_id
    ELSE NEW.price_book_id
  END;

  IF EXISTS (
    SELECT 1
    FROM billing_price_versions
    WHERE price_book_id = affected_price_book_id
      AND published_at IS NOT NULL
      AND (
        status = 'DRAFT'
        OR effective_from IS NULL
        OR (effective_to IS NOT NULL AND effective_to <= effective_from)
      )
  ) THEN
    RAISE EXCEPTION 'Published effective-window state is invalid for price book %',
      affected_price_book_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    WITH published AS (
      SELECT id, effective_from, effective_to
      FROM billing_price_versions
      WHERE price_book_id = affected_price_book_id
        AND published_at IS NOT NULL
        AND effective_from IS NOT NULL
        AND (effective_to IS NULL OR effective_to > effective_from)
    ),
    ordered AS (
      SELECT
        id,
        effective_from,
        effective_to,
        row_number() OVER (ORDER BY effective_from, id) AS rn,
        lag(effective_to) OVER (ORDER BY effective_from, id) AS prior_to
      FROM published
    )
    SELECT 1
    FROM ordered
    WHERE rn > 1
      AND prior_to IS DISTINCT FROM effective_from
  ) THEN
    RAISE EXCEPTION 'Published effective windows overlap or contain a gap for price book %',
      affected_price_book_id
      USING ERRCODE = '23506';
  END IF;

  IF (
    SELECT count(*)
    FROM billing_price_versions
    WHERE price_book_id = affected_price_book_id
      AND published_at IS NOT NULL
      AND status = 'ACTIVE'
      AND effective_from > clock_timestamp()
  ) > 1 THEN
    RAISE EXCEPTION 'Multiple future published versions exist for price book %',
      affected_price_book_id
      USING ERRCODE = '23506';
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS billing_guard_effective_windows_v3 ON billing_price_versions;
CREATE CONSTRAINT TRIGGER billing_guard_effective_windows_v3
AFTER INSERT OR UPDATE OR DELETE ON billing_price_versions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION billing_guard_effective_windows_v3();

CREATE OR REPLACE FUNCTION billing_guard_published_price_tier_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  old_published_at TIMESTAMP;
  new_published_at TIMESTAMP;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT published_at INTO old_published_at
    FROM billing_price_versions
    WHERE id = OLD.price_version_id;
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT published_at INTO new_published_at
    FROM billing_price_versions
    WHERE id = NEW.price_version_id;
  END IF;

  IF old_published_at IS NOT NULL OR new_published_at IS NOT NULL THEN
    RAISE EXCEPTION 'Tiers of an ever-published billing price version are immutable'
      USING ERRCODE = '23506';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_price_tier_immutable ON billing_price_tiers;
DROP TRIGGER IF EXISTS billing_guard_published_price_tier ON billing_price_tiers;
DROP TRIGGER IF EXISTS billing_price_tiers_immutable_guard ON billing_price_tiers;
DROP TRIGGER IF EXISTS billing_guard_published_price_tier_v3 ON billing_price_tiers;
CREATE TRIGGER billing_guard_published_price_tier_v3
BEFORE INSERT OR UPDATE OR DELETE ON billing_price_tiers
FOR EACH ROW EXECUTE FUNCTION billing_guard_published_price_tier_v3();

CREATE OR REPLACE FUNCTION billing_guard_published_price_book_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  has_published BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM billing_price_versions
    WHERE price_book_id = OLD.id
      AND published_at IS NOT NULL
  ) INTO has_published;

  IF NOT has_published THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Price book % with published history cannot be deleted', OLD.id
      USING ERRCODE = '23506';
  END IF;

  IF NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.interval IS DISTINCT FROM OLD.interval
     OR NEW.billing_model IS DISTINCT FROM OLD.billing_model
     OR NEW.product_key IS DISTINCT FROM OLD.product_key
     OR NEW.billing_product_id IS DISTINCT FROM OLD.billing_product_id
  THEN
    RAISE EXCEPTION 'Published price-book commercial identity is immutable for %', OLD.id
      USING ERRCODE = '23506';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_guard_published_price_book_v3 ON billing_price_books;
CREATE TRIGGER billing_guard_published_price_book_v3
BEFORE UPDATE OR DELETE ON billing_price_books
FOR EACH ROW EXECUTE FUNCTION billing_guard_published_price_book_v3();
