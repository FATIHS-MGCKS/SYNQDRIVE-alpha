-- P7-PR5 trend API: composite index for org + fact + subject + grain + time range scans
CREATE INDEX "platform_dashboard_historical_aggregate_trend_series_idx" ON "platform_dashboard_historical_aggregate"(
    "organization_id",
    "fact_type",
    "subject_id",
    "bucket_grain",
    "bucket_start_utc"
);