-- OPD-01 grace anchor + dunning state (SUB-P2-PR-020)
-- IDs as TEXT to match organizations.id and billing_subscriptions.id (synqdrive convention).

CREATE TYPE "BillingDunningPhase" AS ENUM ('NONE', 'IN_GRACE', 'SUSPENDED', 'CLEARED');

CREATE TABLE "billing_subscription_dunning_states" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "billing_subscription_id" TEXT NOT NULL,
    "phase" "BillingDunningPhase" NOT NULL DEFAULT 'NONE',
    "grace_anchor_at" TIMESTAMPTZ(6),
    "productive_suspended_at" TIMESTAMPTZ(6),
    "cleared_at" TIMESTAMPTZ(6),
    "last_failure_observed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "billing_subscription_dunning_states_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "billing_dunning_reminder_milestones" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "billing_subscription_id" TEXT NOT NULL,
    "milestone_day" INTEGER NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "claimed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_dunning_reminder_milestones_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "billing_subscription_dunning_states_billing_subscription_id_key" ON "billing_subscription_dunning_states"("billing_subscription_id");

CREATE INDEX "billing_subscription_dunning_states_organization_id_idx" ON "billing_subscription_dunning_states"("organization_id");

CREATE INDEX "billing_subscription_dunning_states_organization_id_phase_idx" ON "billing_subscription_dunning_states"("organization_id", "phase");

CREATE UNIQUE INDEX "billing_dunning_reminder_milestones_idempotency_key_key" ON "billing_dunning_reminder_milestones"("idempotency_key");

CREATE UNIQUE INDEX "billing_dunning_reminder_milestones_billing_subscription_id_milestone_day_key" ON "billing_dunning_reminder_milestones"("billing_subscription_id", "milestone_day");

CREATE INDEX "billing_dunning_reminder_milestones_organization_id_idx" ON "billing_dunning_reminder_milestones"("organization_id");

ALTER TABLE "billing_subscription_dunning_states" ADD CONSTRAINT "billing_subscription_dunning_states_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_subscription_dunning_states" ADD CONSTRAINT "billing_subscription_dunning_states_billing_subscription_id_fkey" FOREIGN KEY ("billing_subscription_id") REFERENCES "billing_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_dunning_reminder_milestones" ADD CONSTRAINT "billing_dunning_reminder_milestones_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_dunning_reminder_milestones" ADD CONSTRAINT "billing_dunning_reminder_milestones_billing_subscription_id_fkey" FOREIGN KEY ("billing_subscription_id") REFERENCES "billing_subscription_dunning_states"("billing_subscription_id") ON DELETE CASCADE ON UPDATE CASCADE;