-- P2 Seal-A — strict payload-v2 validation (explicit TRUE semantics, reject null/wrong types).

CREATE OR REPLACE FUNCTION billing_price_version_published_payload_v2_valid(
  p_payload_version integer,
  p_payload jsonb,
  p_idempotency_key text
) RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    p_payload_version = 2
    AND jsonb_typeof(p_payload) = 'object'
    AND (p_payload ? 'payloadVersion')
    AND jsonb_typeof(p_payload->'payloadVersion') = 'number'
    AND (p_payload->>'payloadVersion')::int = 2
    AND (p_payload ? 'priceVersionId')
    AND p_payload->'priceVersionId' IS NOT NULL
    AND jsonb_typeof(p_payload->'priceVersionId') = 'string'
    AND length(trim(p_payload->>'priceVersionId')) > 0
    AND (p_payload ? 'priceBookId')
    AND p_payload->'priceBookId' IS NOT NULL
    AND jsonb_typeof(p_payload->'priceBookId') = 'string'
    AND length(trim(p_payload->>'priceBookId')) > 0
    AND (p_payload ? 'transitionAt')
    AND p_payload->'transitionAt' IS NOT NULL
    AND jsonb_typeof(p_payload->'transitionAt') = 'string'
    AND length(trim(p_payload->>'transitionAt')) > 0
    AND (p_payload ? 'publishedAt')
    AND p_payload->'publishedAt' IS NOT NULL
    AND jsonb_typeof(p_payload->'publishedAt') = 'string'
    AND length(trim(p_payload->>'publishedAt')) > 0
    AND (p_payload ? 'idempotencyKey')
    AND p_payload->'idempotencyKey' IS NOT NULL
    AND jsonb_typeof(p_payload->'idempotencyKey') = 'string'
    AND length(trim(p_payload->>'idempotencyKey')) > 0
    AND p_idempotency_key IS NOT NULL
    AND length(trim(p_idempotency_key)) > 0
    AND p_payload->>'idempotencyKey' = p_idempotency_key
    AND (p_payload ? 'externalTarget')
    AND p_payload->'externalTarget' IS NOT NULL
    AND jsonb_typeof(p_payload->'externalTarget') = 'object'
    AND (
      (
        p_payload->'externalTarget'->>'kind' = 'NONE'
        AND jsonb_typeof(p_payload->'externalTarget'->'reason') = 'string'
        AND p_payload->'externalTarget'->>'reason' IN (
          'STRIPE_NOT_CONFIGURED',
          'STRIPE_TARGET_UNVERIFIED',
          'STRIPE_CONSUMER_DISABLED'
        )
        AND NOT (p_payload->'externalTarget' ? 'mode')
        AND NOT (p_payload->'externalTarget' ? 'accountId')
      )
      OR (
        p_payload->'externalTarget'->>'kind' = 'STRIPE'
        AND jsonb_typeof(p_payload->'externalTarget'->'mode') = 'string'
        AND p_payload->'externalTarget'->>'mode' IN ('TEST', 'LIVE')
        AND p_payload->'externalTarget' ? 'accountId'
        AND p_payload->'externalTarget'->'accountId' IS NOT NULL
        AND jsonb_typeof(p_payload->'externalTarget'->'accountId') = 'string'
        AND length(trim(p_payload->'externalTarget'->>'accountId')) > 0
        AND NOT (p_payload->'externalTarget' ? 'reason')
      )
    );
$$;

ALTER TABLE billing_domain_event_outbox
  DROP CONSTRAINT IF EXISTS billing_price_version_published_payload_v2_check;

ALTER TABLE billing_domain_event_outbox
  ADD CONSTRAINT billing_price_version_published_payload_v2_check
  CHECK (
  event_type <> 'billing.price_version.published'
  OR billing_price_version_published_payload_v2_valid(
    payload_version,
    payload,
    idempotency_key
  ) IS TRUE
);

ALTER TABLE billing_price_versions
  DROP CONSTRAINT IF EXISTS billing_price_versions_active_requires_publication;

ALTER TABLE billing_price_versions
  ADD CONSTRAINT billing_price_versions_active_requires_publication
  CHECK (status <> 'ACTIVE' OR published_at IS NOT NULL);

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
    IF TG_OP = 'UPDATE' AND NEW.published_at IS NOT NULL
       AND current_setting('synqdrive.pricebook.publish_version_id', true) IS DISTINCT FROM OLD.id::text
    THEN
      RAISE EXCEPTION 'Never-published billing price version % cannot set published_at outside authoritative publish path', OLD.id
        USING ERRCODE = '23506';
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