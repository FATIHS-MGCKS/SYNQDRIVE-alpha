-- PRS-U-P6-006 — versioned deterministic lead score (lead_score_v1.1.0)

CREATE TABLE "prospect_lead_scores" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "lead_score" INTEGER NOT NULL,
    "research_confidence_score" INTEGER NOT NULL,
    "economic" INTEGER NOT NULL,
    "digital" INTEGER NOT NULL,
    "completeness" INTEGER NOT NULL,
    "market_plausibility" INTEGER NOT NULL,
    "engagement" INTEGER NOT NULL,
    "explainability" JSONB NOT NULL,
    "trigger_source" TEXT NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_lead_scores_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prospect_lead_scores_prospect_id_calculated_at_idx" ON "prospect_lead_scores"("prospect_id", "calculated_at" DESC);

ALTER TABLE "prospect_lead_scores" ADD CONSTRAINT "prospect_lead_scores_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;