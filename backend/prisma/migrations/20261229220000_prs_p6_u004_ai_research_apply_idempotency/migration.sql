-- PRS-U-P6-004: durable confirm idempotency for AI research proposal apply
ALTER TABLE "prospect_ai_research_jobs"
ADD COLUMN "apply_confirm_idempotency_key" TEXT;

CREATE UNIQUE INDEX "prospect_ai_research_jobs_apply_confirm_idempotency_key_key"
ON "prospect_ai_research_jobs"("apply_confirm_idempotency_key");