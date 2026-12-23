-- SUB-P2-PR-030: persisted discount lifecycle + commercial condition history

CREATE TYPE "BillingCommercialConditionEventType" AS ENUM (
  'DISCOUNT_CREATED',
  'DISCOUNT_UPDATED',
  'DISCOUNT_EXPIRED',
  'PROJECTION_EMITTED',
  'PROJECTION_REJECTED',
  'COMMERCIAL_BLOCK_ARMED',
  'COMMERCIAL_BLOCK_CLEARED'
);

ALTER TABLE "billing_discounts"
  ADD COLUMN "expired_at" TIMESTAMPTZ(6),
  ADD COLUMN "last_projection_revision" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "commercial_block_active" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "commercial_block_reason" TEXT,
  ADD COLUMN "fail_safe_block_charges" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "billing_discounts_subscription_id_commercial_block_active_idx"
  ON "billing_discounts"("subscription_id", "commercial_block_active");

CREATE TABLE "billing_commercial_condition_history" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "billing_subscription_id" TEXT NOT NULL,
  "billing_discount_id" TEXT,
  "event_type" "BillingCommercialConditionEventType" NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}',
  "actor_user_id" TEXT,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "billing_commercial_condition_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "billing_commercial_condition_history_organization_id_occurred_a_idx"
  ON "billing_commercial_condition_history"("organization_id", "occurred_at");

CREATE INDEX "billing_commercial_condition_history_billing_discount_id_occu_idx"
  ON "billing_commercial_condition_history"("billing_discount_id", "occurred_at");

CREATE INDEX "billing_commercial_condition_history_billing_subscription_id__idx"
  ON "billing_commercial_condition_history"("billing_subscription_id", "occurred_at");

ALTER TABLE "billing_commercial_condition_history"
  ADD CONSTRAINT "billing_commercial_condition_history_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_commercial_condition_history"
  ADD CONSTRAINT "billing_commercial_condition_history_billing_subscription_id_fkey"
  FOREIGN KEY ("billing_subscription_id") REFERENCES "billing_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_commercial_condition_history"
  ADD CONSTRAINT "billing_commercial_condition_history_billing_discount_id_fkey"
  FOREIGN KEY ("billing_discount_id") REFERENCES "billing_discounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;