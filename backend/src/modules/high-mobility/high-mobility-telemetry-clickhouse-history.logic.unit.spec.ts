import {
  buildHmTelemetryClickhouseObservationRow,
  hmTelemetryObservationDedupeKey,
} from './high-mobility-telemetry-clickhouse-history.logic';

describe('high-mobility-telemetry-clickhouse-history.logic', () => {
  const base = {
    organizationId: 'org-1',
    vehicleId: 'veh-1',
    vehicleDataSourceLinkId: 'link-1',
    hmVehicleId: 'hm-1',
    vin: 'WVWZZZ1JZXW000001',
    messageId: 'msg-1',
    eventAt: new Date('2026-12-17T12:00:00.000Z'),
    schemaVersion: '1.0',
    capabilityGroups: ['location', 'powertrain'],
  };

  it('builds stable CH row with sorted capability groups', () => {
    const row = buildHmTelemetryClickhouseObservationRow(base);
    expect(row.org_id).toBe('org-1');
    expect(row.event_at).toBe(base.eventAt.getTime());
    expect(row.capability_groups).toEqual(['location', 'powertrain']);
    expect(row.telemetry_provider).toBe('HIGH_MOBILITY');
  });

  it('dedupe key is stable for same org/link/message', () => {
    const row = buildHmTelemetryClickhouseObservationRow(base);
    expect(hmTelemetryObservationDedupeKey(row)).toBe(hmTelemetryObservationDedupeKey(row));
  });
});