-- P3-PR2: RESTRICT commercial FKs, normalized durable guard references, delete guards, release triggers.

CREATE TYPE "BillingPriceVersionGuardReferenceKind" AS ENUM (
  'COMMAND',
  'OUTBOX_PARENT',
  'OUTBOX_DELIVERY'
);

CREATE TABLE "billing_price_version_guard_references" (
  "id" TEXT NOT NULL,
  "price_version_id" TEXT NOT NULL,
  "source_kind" "BillingPriceVersionGuardReferenceKind" NOT NULL,
  "command_id" TEXT,
  "outbox_event_id" TEXT,
  "outbox_delivery_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "billing_price_version_guard_references_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_price_version_guard_references_command_id_key" UNIQUE ("command_id"),
  CONSTRAINT "billing_price_version_guard_references_outbox_event_id_key" UNIQUE ("outbox_event_id"),
  CONSTRAINT "billing_price_version_guard_references_outbox_delivery_id_key" UNIQUE ("outbox_delivery_id"),
  CONSTRAINT "billing_price_version_guard_references_source_check" CHECK (
    (
      "source_kind" = 'COMMAND'
      AND "command_id" IS NOT NULL
      AND "outbox_event_id" IS NULL
      AND "outbox_delivery_id" IS NULL
    )
    OR (
      "source_kind" = 'OUTBOX_PARENT'
      AND "outbox_event_id" IS NOT NULL
      AND "command_id" IS NULL
      AND "outbox_delivery_id" IS NULL
    )
    OR (
      "source_kind" = 'OUTBOX_DELIVERY'
      AND "outbox_delivery_id" IS NOT NULL
      AND "command_id" IS NULL
      AND "outbox_event_id" IS NULL
    )
  )
);

CREATE INDEX "billing_price_version_guard_references_price_version_id_idx"
  ON "billing_price_version_guard_references"("price_version_id");

ALTER TABLE "billing_price_version_guard_references"
  ADD CONSTRAINT "billing_price_version_guard_references_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_price_version_guard_references"
  ADD CONSTRAINT "billing_price_version_guard_references_command_id_fkey"
  FOREIGN KEY ("command_id") REFERENCES "billing_commands"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_price_version_guard_references"
  ADD CONSTRAINT "billing_price_version_guard_references_outbox_event_id_fkey"
  FOREIGN KEY ("outbox_event_id") REFERENCES "billing_domain_event_outbox"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_price_version_guard_references"
  ADD CONSTRAINT "billing_price_version_guard_references_outbox_delivery_id_fkey"
  FOREIGN KEY ("outbox_delivery_id") REFERENCES "billing_domain_event_outbox_deliveries"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- RESTRICT FK tightening (commercial reference inventory).
ALTER TABLE "billing_subscriptions" DROP CONSTRAINT IF EXISTS "billing_subscriptions_price_version_id_fkey";
ALTER TABLE "billing_subscriptions"
  ADD CONSTRAINT "billing_subscriptions_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_subscription_items" DROP CONSTRAINT IF EXISTS "billing_subscription_items_price_version_id_fkey";
ALTER TABLE "billing_subscription_items"
  ADD CONSTRAINT "billing_subscription_items_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_subscription_items" DROP CONSTRAINT IF EXISTS "billing_subscription_items_price_tier_id_fkey";
ALTER TABLE "billing_subscription_items"
  ADD CONSTRAINT "billing_subscription_items_price_tier_id_fkey"
  FOREIGN KEY ("price_tier_id") REFERENCES "billing_price_tiers"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_usage_snapshots" DROP CONSTRAINT IF EXISTS "billing_usage_snapshots_price_version_id_fkey";
ALTER TABLE "billing_usage_snapshots"
  ADD CONSTRAINT "billing_usage_snapshots_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_usage_snapshots" DROP CONSTRAINT IF EXISTS "billing_usage_snapshots_price_tier_id_fkey";
ALTER TABLE "billing_usage_snapshots"
  ADD CONSTRAINT "billing_usage_snapshots_price_tier_id_fkey"
  FOREIGN KEY ("price_tier_id") REFERENCES "billing_price_tiers"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_organization_price_overrides" DROP CONSTRAINT IF EXISTS "billing_organization_price_overrides_price_version_id_fkey";
ALTER TABLE "billing_organization_price_overrides"
  ADD CONSTRAINT "billing_organization_price_overrides_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "billing_stripe_catalog_mappings" DROP CONSTRAINT IF EXISTS "billing_stripe_catalog_mappings_price_version_id_fkey";
ALTER TABLE "billing_stripe_catalog_mappings"
  ADD CONSTRAINT "billing_stripe_catalog_mappings_price_version_id_fkey"
  FOREIGN KEY ("price_version_id") REFERENCES "billing_price_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill unresolved durable references (P1R Q07 semantics).
INSERT INTO "billing_price_version_guard_references" (
  "id", "price_version_id", "source_kind", "outbox_event_id", "created_at"
)
SELECT
  gen_random_uuid()::text,
  resolved.price_version_id,
  'OUTBOX_PARENT'::"BillingPriceVersionGuardReferenceKind",
  o.id,
  o.created_at
FROM "billing_domain_event_outbox" o
CROSS JOIN LATERAL (
  SELECT COALESCE(
    CASE WHEN o.aggregate_type ILIKE '%PriceVersion%' THEN NULLIF(o.aggregate_id, '') END,
    NULLIF(o.payload ->> 'priceVersionId', '')
  ) AS price_version_id
) resolved
WHERE resolved.price_version_id IS NOT NULL
  AND o.status IN ('PENDING', 'PROCESSING', 'FAILED', 'DEAD_LETTER')
  AND EXISTS (
    SELECT 1 FROM "billing_price_versions" pv WHERE pv.id = resolved.price_version_id
  )
ON CONFLICT ("outbox_event_id") DO NOTHING;

INSERT INTO "billing_price_version_guard_references" (
  "id", "price_version_id", "source_kind", "outbox_delivery_id", "created_at"
)
SELECT
  gen_random_uuid()::text,
  resolved.price_version_id,
  'OUTBOX_DELIVERY'::"BillingPriceVersionGuardReferenceKind",
  d.id,
  d.created_at
FROM "billing_domain_event_outbox_deliveries" d
JOIN "billing_domain_event_outbox" o ON o.id = d.outbox_event_id
CROSS JOIN LATERAL (
  SELECT COALESCE(
    CASE WHEN o.aggregate_type ILIKE '%PriceVersion%' THEN NULLIF(o.aggregate_id, '') END,
    NULLIF(o.payload ->> 'priceVersionId', '')
  ) AS price_version_id
) resolved
WHERE resolved.price_version_id IS NOT NULL
  AND d.status IN ('PENDING', 'PROCESSING', 'DEAD_LETTER')
  AND EXISTS (
    SELECT 1 FROM "billing_price_versions" pv WHERE pv.id = resolved.price_version_id
  )
ON CONFLICT ("outbox_delivery_id") DO NOTHING;

INSERT INTO "billing_price_version_guard_references" (
  "id", "price_version_id", "source_kind", "command_id", "created_at"
)
SELECT
  gen_random_uuid()::text,
  resolved.price_version_id,
  'COMMAND'::"BillingPriceVersionGuardReferenceKind",
  c.id,
  c.created_at
FROM "billing_commands" c
CROSS JOIN LATERAL (
  SELECT COALESCE(
    NULLIF(c.request_payload ->> 'priceVersionId', ''),
    NULLIF(c.request_payload ->> 'priceVersionID', '')
  ) AS price_version_id
) resolved
WHERE resolved.price_version_id IS NOT NULL
  AND c.status IN ('PENDING', 'PROCESSING', 'FAILED')
  AND EXISTS (
    SELECT 1 FROM "billing_price_versions" pv WHERE pv.id = resolved.price_version_id
  )
ON CONFLICT ("command_id") DO NOTHING;

-- Release normalized references when durable parents reach authoritative terminal states.
CREATE OR REPLACE FUNCTION billing_release_price_version_guard_on_outbox_v1()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status = 'PUBLISHED'
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    DELETE FROM billing_price_version_guard_references
    WHERE outbox_event_id = NEW.id
      AND source_kind = 'OUTBOX_PARENT';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_release_guard_on_outbox_v1 ON billing_domain_event_outbox;
CREATE TRIGGER billing_release_guard_on_outbox_v1
AFTER UPDATE OF status ON billing_domain_event_outbox
FOR EACH ROW EXECUTE FUNCTION billing_release_price_version_guard_on_outbox_v1();

CREATE OR REPLACE FUNCTION billing_release_price_version_guard_on_delivery_v1()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status = 'DELIVERED'
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    DELETE FROM billing_price_version_guard_references
    WHERE outbox_delivery_id = NEW.id
      AND source_kind = 'OUTBOX_DELIVERY';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_release_guard_on_delivery_v1 ON billing_domain_event_outbox_deliveries;
CREATE TRIGGER billing_release_guard_on_delivery_v1
AFTER UPDATE OF status ON billing_domain_event_outbox_deliveries
FOR EACH ROW EXECUTE FUNCTION billing_release_price_version_guard_on_delivery_v1();

CREATE OR REPLACE FUNCTION billing_release_price_version_guard_on_command_v1()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status = 'COMPLETED'
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    DELETE FROM billing_price_version_guard_references
    WHERE command_id = NEW.id
      AND source_kind = 'COMMAND';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS billing_release_guard_on_command_v1 ON billing_commands;
CREATE TRIGGER billing_release_guard_on_command_v1
AFTER UPDATE OF status ON billing_commands
FOR EACH ROW EXECUTE FUNCTION billing_release_price_version_guard_on_command_v1();

-- Draft delete guard (RESTRICT FKs + guard rows enforce commercial/durable references).
CREATE OR REPLACE FUNCTION billing_guard_draft_price_version_delete_v1()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.published_at IS NOT NULL THEN
      RETURN OLD;
    END IF;
    IF OLD.status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Only DRAFT unpublished billing price versions may be deleted'
        USING ERRCODE = '23506';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS billing_guard_draft_price_version_delete_v1 ON billing_price_versions;
CREATE TRIGGER billing_guard_draft_price_version_delete_v1
BEFORE DELETE ON billing_price_versions
FOR EACH ROW EXECUTE FUNCTION billing_guard_draft_price_version_delete_v1();