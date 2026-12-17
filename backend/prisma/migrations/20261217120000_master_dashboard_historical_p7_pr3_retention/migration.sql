-- P7-PR3: historical retention purge run audit table (expand-only).

CREATE TABLE "platform_dashboard_historical_retention_purge_runs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT,
    "trigger" TEXT NOT NULL,
    "dry_run" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL,
    "report" JSONB NOT NULL DEFAULT '{}',
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "platform_dashboard_historical_retention_purge_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "platform_dashboard_historical_retention_purge_runs_org_started_idx" ON "platform_dashboard_historical_retention_purge_runs"(
    "organization_id",
    "started_at"
);

ALTER TABLE "platform_dashboard_historical_retention_purge_runs"
    ADD CONSTRAINT "platform_dashboard_historical_retention_purge_runs_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;