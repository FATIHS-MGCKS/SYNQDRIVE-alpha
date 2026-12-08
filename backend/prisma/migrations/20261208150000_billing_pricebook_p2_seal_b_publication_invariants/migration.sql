-- P2 Seal B: database-enforced first-publication invariants without a forgeable GUC marker.

CREATE OR REPLACE FUNCTION billing_guard_published_price_version_v3()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  transition_allowed BOOLEAN := FALSE;
  tier_count INTEGER;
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
    IF NEW.published_at IS NOT NULL OR NEW.status IS DISTINCT FROM OLD.status THEN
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
      SELECT count(*)::INTEGER
        INTO tier_count
        FROM billing_price_tiers
        WHERE price_version_id = OLD.id;
      IF tier_count < 1 THEN
        RAISE EXCEPTION 'Published billing price version % requires at least one tier', OLD.id
          USING ERRCODE = '23506';
      END IF;
    END IF;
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

DROP TRIGGER IF EXISTS billing_guard_published_price_version_v3 ON billing_price_versions;
CREATE TRIGGER billing_guard_published_price_version_v3
BEFORE INSERT OR UPDATE OR DELETE ON billing_price_versions
FOR EACH ROW EXECUTE FUNCTION billing_guard_published_price_version_v3();