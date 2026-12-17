-- HM-P4-B: NC-06.1 provenance + tenant/link scope on latest telemetry current-state
ALTER TABLE "hm_latest_telemetry_states"
  ADD COLUMN "organization_id" TEXT,
  ADD COLUMN "vehicle_data_source_link_id" TEXT,
  ADD COLUMN "telemetry_provider" TEXT NOT NULL DEFAULT 'HIGH_MOBILITY',
  ADD COLUMN "telemetry_schema_version" TEXT,
  ADD COLUMN "last_event_at" TIMESTAMP(3);

CREATE INDEX "hm_latest_telemetry_states_organization_id_idx"
  ON "hm_latest_telemetry_states"("organization_id");

CREATE INDEX "hm_latest_telemetry_states_vehicle_data_source_link_id_idx"
  ON "hm_latest_telemetry_states"("vehicle_data_source_link_id");