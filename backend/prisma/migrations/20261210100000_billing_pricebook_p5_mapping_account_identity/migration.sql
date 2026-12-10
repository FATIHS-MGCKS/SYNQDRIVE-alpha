-- P5-PR1: account-aware Stripe catalog mapping identity (F08).
-- Historic rows: stripe_account_id = UNVERIFIED (no guessed acct_*).

ALTER TABLE "billing_stripe_catalog_mappings"
  ADD COLUMN "stripe_account_id" TEXT NOT NULL DEFAULT 'UNVERIFIED';

UPDATE "billing_stripe_catalog_mappings"
SET "stripe_account_id" = 'UNVERIFIED'
WHERE "stripe_account_id" IS NULL OR btrim("stripe_account_id") = '';

ALTER TABLE "billing_stripe_catalog_mappings"
  ALTER COLUMN "stripe_account_id" DROP DEFAULT;

DROP INDEX IF EXISTS "billing_stripe_catalog_mappings_price_version_id_stripe_mode_key";
DROP INDEX IF EXISTS "billing_stripe_catalog_mappings_stripe_price_id_stripe_mode_key";

CREATE UNIQUE INDEX "billing_stripe_catalog_mappings_price_version_id_stripe_mode_stripe_account_id_key"
  ON "billing_stripe_catalog_mappings"("price_version_id", "stripe_mode", "stripe_account_id");

CREATE UNIQUE INDEX "billing_stripe_catalog_mappings_stripe_price_id_stripe_mode_stripe_account_id_key"
  ON "billing_stripe_catalog_mappings"("stripe_price_id", "stripe_mode", "stripe_account_id");

CREATE INDEX "billing_stripe_catalog_mappings_stripe_account_id_stripe_mode_idx"
  ON "billing_stripe_catalog_mappings"("stripe_account_id", "stripe_mode");