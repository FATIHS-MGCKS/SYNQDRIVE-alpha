-- Master Dashboard P7-PR1 expand: authoritative historical fact store (append-only).
-- Backfill and aggregation writers remain disabled until P7-PR2+.

CREATE TABLE "platform_dashboard_historical_fact" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "fact_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "observed_at_utc" TIMESTAMPTZ(6) NOT NULL,
    "reporting_time_zone" TEXT NOT NULL DEFAULT 'Europe/Berlin',
    "value_json" JSONB NOT NULL,
    "source_revision" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_dashboard_historical_fact_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "platform_dashboard_historical_fact_organization_id_fact_type_obs_idx" ON "platform_dashboard_historical_fact"("organization_id", "fact_type", "observed_at_utc");

CREATE INDEX "platform_dashboard_historical_fact_fact_type_subject_id_observed_idx" ON "platform_dashboard_historical_fact"("fact_type", "subject_id", "observed_at_utc");

ALTER TABLE "platform_dashboard_historical_fact" ADD CONSTRAINT "platform_dashboard_historical_fact_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;