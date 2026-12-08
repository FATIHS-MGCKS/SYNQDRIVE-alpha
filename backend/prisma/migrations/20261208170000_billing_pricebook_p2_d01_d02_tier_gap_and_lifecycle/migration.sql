-- P2 D01/D02: tier schedule gaps + closed never-published lifecycle.

CREATE OR REPLACE FUNCTION billing_assert_publishable_draft_tiers(p_version_id TEXT)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  tier_count INTEGER;
  first_min INTEGER;
  unlimited_count INTEGER;
BEGIN
  SELECT count(*)::INTEGER, min(min_vehicles)::INTEGER, count(*) FILTER (WHERE max_vehicles IS NULL)::INTEGER
    INTO tier_count, first_min, unlimited_count
    FROM billing_price_tiers
    WHERE price_version_id = p_version_id;

  IF tier_count < 1 THEN
    RAISE EXCEPTION 'Published billing price version % requires at least one tier', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF first_min IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'Published billing price version % requires the first tier to start at minVehicles = 1', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_tiers
    WHERE price_version_id = p_version_id
      AND (min_vehicles <= 0 OR (max_vehicles IS NOT NULL AND max_vehicles < min_vehicles))
  ) THEN
    RAISE EXCEPTION 'Published billing price version % has invalid tier boundaries', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_tiers
    WHERE price_version_id = p_version_id
      AND unit_price_cents IS NOT NULL
      AND unit_price_cents < 0
  ) THEN
    RAISE EXCEPTION 'Published billing price version % has negative tier prices', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT sort_order
    FROM billing_price_tiers
    WHERE price_version_id = p_version_id
    GROUP BY sort_order
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Published billing price version % has duplicate tier sortOrder values', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF unlimited_count > 1 THEN
    RAISE EXCEPTION 'Published billing price version % has multiple unlimited tiers', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM billing_price_tiers a
    JOIN billing_price_tiers b
      ON a.price_version_id = b.price_version_id
     AND a.id < b.id
    WHERE a.price_version_id = p_version_id
      AND a.min_vehicles <= COALESCE(b.max_vehicles, 2147483647)
      AND b.min_vehicles <= COALESCE(a.max_vehicles, 2147483647)
  ) THEN
    RAISE EXCEPTION 'Published billing price version % has overlapping tier ranges', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF unlimited_count = 1 AND EXISTS (
    SELECT 1
    FROM billing_price_tiers
    WHERE price_version_id = p_version_id
      AND max_vehicles IS NULL
      AND sort_order < (
        SELECT max(sort_order)
        FROM billing_price_tiers
        WHERE price_version_id = p_version_id
      )
  ) THEN
    RAISE EXCEPTION 'Published billing price version % unlimited tier must be last', p_version_id
      USING ERRCODE = '23506';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM (
      SELECT min_vehicles,
             max_vehicles,
             lag(max_vehicles) OVER (ORDER BY min_vehicles, sort_order, id) AS previous_max
      FROM billing_price_tiers
      WHERE price_version_id = p_version_id
    ) schedule
    WHERE previous_max IS NOT NULL
      AND min_vehicles <> previous_max + 1
  ) THEN
    RAISE EXCEPTION 'Published billing price version % has gaps between tier ranges', p_version_id
      USING ERRCODE = '23506';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION billing_guard_published_price_version_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  transition_allowed BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.published_at IS NOT NULL OR NEW.status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Billing price versions must be created as unpublished drafts'
        USING ERRCODE = '23506';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.published_at IS NOT NULL THEN
      RAISE EXCEPTION 'Ever-published billing price version % cannot be deleted', OLD.id
        USING ERRCODE = '23506';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.published_at IS NULL THEN
    IF OLD.status = 'DRAFT' AND NEW.status = 'ARCHIVED' THEN
      IF NEW.published_at IS NOT NULL OR NEW.published_by_user_id IS NOT NULL THEN
        RAISE EXCEPTION 'Unpublished archived billing price version % cannot carry publication metadata', OLD.id
          USING ERRCODE = '23506';
      END IF;
      RETURN NEW;
    END IF;

    IF NEW.published_at IS NOT NULL OR (NEW.status = 'ACTIVE' AND OLD.status = 'DRAFT') THEN
      IF NOT (
        OLD.status = 'DRAFT'
        AND NEW.status = 'ACTIVE'
        AND NEW.published_at IS NOT NULL
      ) THEN
        RAISE EXCEPTION
          'Never-published billing price version % may only transition DRAFT to ACTIVE with publication metadata in one update',
          OLD.id
          USING ERRCODE = '23506';
      END IF;
      PERFORM billing_assert_publishable_draft_tiers(OLD.id);
      RETURN NEW;
    END IF;

    IF OLD.status = 'DRAFT' AND NEW.status = 'DRAFT' THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Illegal never-published billing price version transition for %', OLD.id
      USING ERRCODE = '23506';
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