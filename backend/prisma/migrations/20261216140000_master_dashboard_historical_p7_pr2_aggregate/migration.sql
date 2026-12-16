-- P7-PR2: historical aggregate tables + aggregation checkpoint (expand-only).

CREATE TYPE "PlatformDashboardHistoricalBucketGrain" AS ENUM ('DAILY', 'MONTHLY');

CREATE TABLE "platform_dashboard_historical_aggregate" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "fact_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "bucket_grain" "PlatformDashboardHistoricalBucketGrain" NOT NULL,
    "bucket_start_utc" TIMESTAMPTZ(6) NOT NULL,
    "bucket_end_utc" TIMESTAMPTZ(6) NOT NULL,
    "reporting_time_zone" TEXT NOT NULL DEFAULT 'Europe/Berlin',
    "fact_count" INTEGER NOT NULL,
    "value_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_dashboard_historical_aggregate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "platform_dashboard_historical_aggregate_natural_key" ON "platform_dashboard_historical_aggregate"(
    "organization_id",
    "fact_type",
    "subject_id",
    "bucket_grain",
    "bucket_start_utc"
);

CREATE INDEX "platform_dashboard_historical_aggregate_org_grain_start_idx" ON "platform_dashboard_historical_aggregate"(
    "organization_id",
    "bucket_grain",
    "bucket_start_utc"
);

ALTER TABLE "platform_dashboard_historical_aggregate" ADD CONSTRAINT "platform_dashboard_historical_aggregate_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "platform_dashboard_historical_agg_checkpoint" (
    "job_key" TEXT NOT NULL,
    "last_bucket_start_utc" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_dashboard_historical_agg_checkpoint_pkey" PRIMARY KEY ("job_key")
);