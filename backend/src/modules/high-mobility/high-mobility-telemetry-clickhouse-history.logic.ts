import { createHash } from 'crypto';

export type HmTelemetryClickhouseObservationRow = {
  org_id: string;
  vehicle_id: string;
  vehicle_data_source_link_id: string;
  hm_vehicle_id: string;
  vin: string;
  message_id: string;
  event_at: number;
  app_container_type: string;
  telemetry_provider: string;
  schema_version: string | null;
  capability_groups: string[];
};

export type BuildHmTelemetryObservationInput = {
  organizationId: string;
  vehicleId: string;
  vehicleDataSourceLinkId: string;
  hmVehicleId: string;
  vin: string;
  messageId: string;
  eventAt: Date;
  schemaVersion?: string | null;
  capabilityGroups: string[];
};

export function buildHmTelemetryClickhouseObservationRow(
  input: BuildHmTelemetryObservationInput,
): HmTelemetryClickhouseObservationRow {
  const eventAt = input.eventAt;
  if (Number.isNaN(eventAt.getTime())) {
    throw new Error('HM_CH_HISTORY: invalid event_at');
  }
  return {
    org_id: input.organizationId,
    vehicle_id: input.vehicleId,
    vehicle_data_source_link_id: input.vehicleDataSourceLinkId,
    hm_vehicle_id: input.hmVehicleId,
    vin: input.vin,
    message_id: input.messageId,
    event_at: eventAt.getTime(),
    app_container_type: 'HM_TELEMETRY_APP',
    telemetry_provider: 'HIGH_MOBILITY',
    schema_version: input.schemaVersion ?? null,
    capability_groups: [...input.capabilityGroups].sort(),
  };
}

export function hmTelemetryObservationDedupeKey(row: HmTelemetryClickhouseObservationRow): string {
  const payload = `${row.org_id}|${row.vehicle_data_source_link_id}|${row.message_id}`;
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}