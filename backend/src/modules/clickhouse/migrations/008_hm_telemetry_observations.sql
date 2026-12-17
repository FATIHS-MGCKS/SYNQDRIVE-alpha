-- ============================================================================
-- SynqDrive ClickHouse Analytics Schema — Migration 008
-- HM telemetry historical observations (P4-C)
-- ============================================================================
--
-- Best-effort mirror of accepted HM Telemetry-APP observations after PostgreSQL
-- current-state commit. PostgreSQL remains canonical; no cross-DB atomicity.
-- ============================================================================

CREATE TABLE IF NOT EXISTS synqdrive.hm_telemetry_observations (
    org_id                        String,
    vehicle_id                    String,
    vehicle_data_source_link_id   String,
    hm_vehicle_id                 String,
    vin                           String,
    message_id                    String,
    event_at                      DateTime64(3, 'UTC'),
    ingested_at                   DateTime64(3, 'UTC') DEFAULT now64(3),
    app_container_type            LowCardinality(String),
    telemetry_provider            LowCardinality(String),
    schema_version                Nullable(String),
    capability_groups             Array(String)
)
ENGINE = ReplacingMergeTree(ingested_at)
PARTITION BY toYYYYMM(event_at)
ORDER BY (org_id, vehicle_data_source_link_id, message_id)
TTL event_at + INTERVAL 180 DAY
SETTINGS index_granularity = 8192;