-- PRS-U-P6-002 — durable lifecycle for BullMQ `prospects.ai.research` (processor skeleton)

CREATE TYPE "ProspectAiResearchJobStatus" AS ENUM (
  'QUEUED',
  'RUNNING',
  'REVIEW_REQUIRED',
  'COMPLETED',
  'FAILED',
  'CANCELLED'
);

CREATE TABLE "prospect_ai_research_jobs" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "flow" TEXT NOT NULL,
    "input_revision" TEXT NOT NULL,
    "bull_job_id" TEXT NOT NULL,
    "status" "ProspectAiResearchJobStatus" NOT NULL DEFAULT 'QUEUED',
    "failure_code" TEXT,
    "failure_detail" TEXT,
    "reservation_token" TEXT,
    "requested_by_user_id" TEXT,
    "queued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_ai_research_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prospect_ai_research_jobs_bull_job_id_key" ON "prospect_ai_research_jobs"("bull_job_id");

CREATE UNIQUE INDEX "prospect_ai_research_jobs_dedupe_key" ON "prospect_ai_research_jobs"("prospect_id", "flow", "input_revision");

CREATE INDEX "prospect_ai_research_jobs_prospect_id_status_idx" ON "prospect_ai_research_jobs"("prospect_id", "status");

ALTER TABLE "prospect_ai_research_jobs" ADD CONSTRAINT "prospect_ai_research_jobs_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;