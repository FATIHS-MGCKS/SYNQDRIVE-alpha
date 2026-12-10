import { normalizeHmWebhookPayload } from './high-mobility-webhook-payload.parser';

describe('normalizeHmWebhookPayload', () => {
  it('maps nested fleet_clearance_changed approved (HM-F-027)', () => {
    const normalized = normalizeHmWebhookPayload({
      vehicle: { vin: 'WVWZZZ1JZXW000001' },
      event: { type: 'fleet_clearance_changed', action: 'approved' },
      application: { id: 'app-1' },
    });
    expect(normalized.canonicalEvent).toBe('fleet_clearance.approved');
    expect(normalized.vin).toBe('WVWZZZ1JZXW000001');
    expect(normalized.applicationId).toBe('app-1');
  });

  it('preserves flat legacy payload', () => {
    const normalized = normalizeHmWebhookPayload({
      event: 'fleet_clearance.revoked',
      vin: 'VIN123',
      vehicleId: 'hm-vehicle-id',
    });
    expect(normalized.canonicalEvent).toBe('fleet_clearance.revoked');
    expect(normalized.vehicleId).toBe('hm-vehicle-id');
  });
});