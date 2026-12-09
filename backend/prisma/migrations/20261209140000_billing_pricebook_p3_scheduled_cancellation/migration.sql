-- P3-PR3: scheduled publication cancellation marker + effective-window guard extension (OD-SCHED-01).

ALTER TABLE "billing_price_versions"
  ADD COLUMN "cancelled_at" TIMESTAMP(3);

CREATE OR REPLACE FUNCTION billing_guard_cancelled_at_immutable_v1()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.cancelled_at IS NOT NULL
       AND NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at THEN
      RAISE EXCEPTION 'billing price version % cancelled_at is immutable', OLD.id
        USING ERRCODE = '23506';
    END IF;
    IF OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL THEN
      IF NEW.status IS DISTINCT FROM 'ARCHIVED' THEN
        RAISE EXCEPTION 'billing price version % may set cancelled_at only when archiving', OLD.id
          USING ERRCODE = '23506';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_guard_cancelled_at_immutable_v1 ON billing_price_versions;
CREATE TRIGGER billing_guard_cancelled_at_immutable_v1
BEFORE UPDATE ON billing_price_versions
FOR EACH ROW EXECUTE FUNCTION billing_guard_cancelled_at_immutable_v1();

CREATE OR REPLACE FUNCTION billing_guard_published_price_version_v4()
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

  IF OLD.cancelled_at IS NOT NULL
     AND NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at THEN
    RAISE EXCEPTION 'Ever-published billing price version % cancelled_at is immutable', OLD.id
      USING ERRCODE = '23506';
  END IF;

  IF OLD.status = 'ARCHIVED' THEN
    transition_allowed :=
      NEW.status = 'ARCHIVED'
      AND NEW.effective_to IS NOT DISTINCT FROM OLD.effective_to
      AND NEW.cancelled_at IS NOT DISTINCT FROM OLD.cancelled_at;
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
                AND successor.cancelled_at IS NULL
                AND successor.effective_from = NEW.effective_to
            )
          )
          OR (
            OLD.effective_to IS NOT NULL
            AND NEW.effective_to IS NULL
            AND EXISTS (
              SELECT 1
              FROM billing_price_versions cancelled_successor
              WHERE cancelled_successor.price_book_id = OLD.price_book_id
                AND cancelled_successor.id <> OLD.id
                AND cancelled_successor.published_at IS NOT NULL
                AND cancelled_successor.cancelled_at IS NOT NULL
                AND cancelled_successor.status = 'ARCHIVED'
                AND cancelled_successor.effective_from = OLD.effective_to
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
            AND successor.cancelled_at IS NULL
            AND successor.effective_from = NEW.effective_to
        )
      )
      OR
      (
        NEW.status = 'ARCHIVED'
        AND OLD.cancelled_at IS NULL
        AND NEW.cancelled_at IS NOT NULL
        AND NEW.effective_to IS NOT DISTINCT FROM OLD.effective_to
        AND OLD.effective_from IS NOT NULL
        AND OLD.effective_from > clock_timestamp()
      );
  END IF;

  IF NOT transition_allowed THEN
    RAISE EXCEPTION 'Illegal ever-published billing price version transition for %', OLD.id
      USING ERRCODE = '23506';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_guard_published_price_version_v3 ON billing_price_versions;
CREATE TRIGGER billing_guard_published_price_version_v4
BEFORE INSERT OR UPDATE OR DELETE ON billing_price_versions
FOR EACH ROW EXECUTE FUNCTION billing_guard_published_price_version_v4();

CREATE OR REPLACE FUNCTION billing_guard_effective_windows_v4()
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
      AND cancelled_at IS NULL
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
        AND cancelled_at IS NULL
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
      AND cancelled_at IS NULL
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
CREATE CONSTRAINT TRIGGER billing_guard_effective_windows_v4
AFTER INSERT OR UPDATE OR DELETE ON billing_price_versions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION billing_guard_effective_windows_v4();