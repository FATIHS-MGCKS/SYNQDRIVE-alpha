-- PRS-U-P7-001 — ProspectConversionAttempt orchestration (additive)
CREATE TYPE "prospect_conversion_attempt_status" AS ENUM (
  'INITIATED',
  'DUPLICATE_CHECKED',
  'ROUTED',
  'CREATE_IN_PROGRESS',
  'LINK_PENDING',
  'FAILED',
  'SUCCEEDED'
);

CREATE TYPE "prospect_conversion_route" AS ENUM (
  'LINK_EXISTING',
  'CREATE_NEW',
  'BLOCKED_MANUAL'
);

CREATE TABLE "prospect_conversion_attempts" (
  "id" TEXT NOT NULL,
  "prospect_id" TEXT NOT NULL,
  "idempotency_key" TEXT NOT NULL,
  "status" "prospect_conversion_attempt_status" NOT NULL DEFAULT 'INITIATED',
  "current_step" TEXT,
  "route" "prospect_conversion_route",
  "duplicate_check_id" TEXT,
  "duplicate_check_outcome" TEXT,
  "organization_id" TEXT,
  "error_code" TEXT,
  "error_detail" JSONB,
  "initiated_by_user_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "prospect_conversion_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prospect_conversion_attempts_idempotency_key_key" ON "prospect_conversion_attempts"("idempotency_key");
CREATE INDEX "prospect_conversion_attempts_prospect_id_created_at_idx" ON "prospect_conversion_attempts"("prospect_id", "created_at" DESC);
CREATE INDEX "prospect_conversion_attempts_prospect_id_status_idx" ON "prospect_conversion_attempts"("prospect_id", "status");

ALTER TABLE "prospect_conversion_attempts"
  ADD CONSTRAINT "prospect_conversion_attempts_prospect_id_fkey"
  FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;