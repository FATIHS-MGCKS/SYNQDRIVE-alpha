-- PRS-U-P6-007 — acquisition lifecycle FSM + durable transition history

ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'INTERESTED';
ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'DEMO_SCHEDULED';
ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'DEMO_COMPLETED';
ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'OFFER_SENT';
ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'ON_HOLD';
ALTER TYPE "ProspectStatus" ADD VALUE IF NOT EXISTS 'DISQUALIFIED';

ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-lifecycle';

CREATE TABLE "prospect_lifecycle_transitions" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "from_status" "ProspectStatus",
    "to_status" "ProspectStatus" NOT NULL,
    "reason_code" TEXT,
    "non_linear_override" BOOLEAN NOT NULL DEFAULT false,
    "actor_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_lifecycle_transitions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prospect_lifecycle_transitions_prospect_id_created_at_idx" ON "prospect_lifecycle_transitions"("prospect_id", "created_at" DESC);

ALTER TABLE "prospect_lifecycle_transitions" ADD CONSTRAINT "prospect_lifecycle_transitions_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prospect_lifecycle_transitions" ADD CONSTRAINT "prospect_lifecycle_transitions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;